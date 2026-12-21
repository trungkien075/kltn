package service;

import config.AppConfig;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;
import org.mindrot.jbcrypt.BCrypt;

import java.util.Map;
import java.util.regex.Pattern;

/** UC01 – Đăng nhập, đăng xuất, đổi mật khẩu; khóa tài khoản khi sai liên tiếp. */
public class AuthService extends BaseService {
    public static final Pattern PASSWORD_POLICY = Pattern.compile("^(?=.*[A-Za-z])(?=.*\\d).{8,}$");
    private static final String LOGIN_FAILED = "Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản bị khóa.";

    public AuthService(EntityManager em) { super(em); }

    public static String hash(String raw) { return BCrypt.hashpw(raw, BCrypt.gensalt(10)); }

    public static AuthUser toUser(TaiKhoan a) {
        NhanVien e = a.getNhanVien();
        return new AuthUser(a.getMaTaiKhoan(), e.getMaNhanVien(), a.getTenDangNhap(), e.getHoTen(), a.getVaiTro());
    }

    private Map<String, Object> userView(TaiKhoan a) {
        NhanVien e = a.getNhanVien();
        return Json.obj("accountId", Views.id(a.getMaTaiKhoan()), "username", a.getTenDangNhap(),
                "employeeId", Views.id(e.getMaNhanVien()), "name", e.getHoTen(),
                "role", a.getVaiTro().getCode(), "roleLabel", a.getVaiTro().getLabel(),
                "mustChangePassword", a.isPhaiDoiMatKhau());
    }

    public Map<String, Object> login(String username, String password) {
        TaiKhoan a = username == null || username.isBlank() ? null : taiKhoanDao.findByUsername(username.trim());
        if (a == null || password == null) throw ApiException.unauthorized(LOGIN_FAILED).withCode("LOGIN_FAILED");
        if (a.getTrangThai() != TrangThaiTaiKhoan.HOAT_DONG || !a.getNhanVien().dangHoatDong()) {
            throw ApiException.unauthorized(LOGIN_FAILED).withCode("LOGIN_FAILED");
        }
        boolean ok;
        try { ok = BCrypt.checkpw(password, a.getMatKhauMaHoa()); } catch (IllegalArgumentException e) { ok = false; }
        if (!ok) {
            a.setSoLanSaiLienTiep(a.getSoLanSaiLienTiep() + 1);
            if (a.getSoLanSaiLienTiep() >= AppConfig.MAX_LOGIN_FAILURES) a.setTrangThai(TrangThaiTaiKhoan.BI_KHOA);
            throw ApiException.unauthorized(LOGIN_FAILED).withCode("LOGIN_FAILED").keepChanges();
        }
        a.setSoLanSaiLienTiep(0);
        return Json.obj("token", JwtService.issue(a.getMaTaiKhoan(), a.getVaiTro().getCode()), "user", userView(a));
    }

    public Map<String, Object> me(AuthUser u) {
        return userView(taiKhoanDao.find(u.accountId()));
    }

    public void changePassword(AuthUser u, String oldPw, String newPw) {
        TaiKhoan a = taiKhoanDao.find(u.accountId());
        if (oldPw == null || !BCrypt.checkpw(oldPw, a.getMatKhauMaHoa())) throw ApiException.badRequest("Mật khẩu hiện tại không đúng.");
        if (newPw == null || !PASSWORD_POLICY.matcher(newPw).matches()) throw ApiException.badRequest("Mật khẩu mới tối thiểu 8 ký tự, gồm chữ và số.");
        if (newPw.equals(oldPw)) throw ApiException.badRequest("Mật khẩu mới phải khác mật khẩu hiện tại.");
        a.setMatKhauMaHoa(hash(newPw));
        a.setPhaiDoiMatKhau(false);
    }
}
