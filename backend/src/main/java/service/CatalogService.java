package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.AppConfig;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** UC02 – Quản lý danh mục (phòng ban, vị trí, nhân viên) và tài khoản/vai trò. */
public class CatalogService extends BaseService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final Pattern USERNAME = Pattern.compile("^[a-z0-9._]{3,30}$");

    public CatalogService(EntityManager em) { super(em); }

    private static boolean dept(String res) { return "departments".equals(res); }

    private static String statusOf(boolean active) { return active ? "active" : "inactive"; }

    /* =========================== LIST =========================== */
    public Map<String, Object> list(AuthUser u, String res, Map<String, String> q) {
        switch (res) {
            case "departments", "positions": return listSimple(res, q);
            case "employees": return listEmployees(q);
            case "accounts":
                requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
                return listAccounts(u, q);
            default: throw ApiException.notFound("Không tìm thấy tài nguyên.");
        }
    }

    private Map<String, Object> listSimple(String res, Map<String, String> q) {
        List<? extends DanhMuc> all = dept(res) ? phongBanDao.findAllOrdered() : viTriDao.findAllOrdered();
        String term = lower(q.get("q")).trim();
        String st = q.get("status");
        List<Map<String, Object>> items = new ArrayList<>();
        for (DanhMuc d : all) {
            if (!term.isEmpty() && !lower(d.getTen()).contains(term) && !lower(d.getMa()).contains(term)) continue;
            if (st != null && !st.isBlank() && !st.equals(statusOf(d.isHoatDong()))) continue;
            long cnt = dept(res) ? nhanVienDao.countByPhongBan(d.getId()) : nhanVienDao.countByViTri(d.getId());
            items.add(Json.obj("id", Views.id(d.getId()), "code", d.getMa(), "name", d.getTen(),
                    "desc", d.getMoTa() == null ? "" : d.getMoTa(), "status", statusOf(d.isHoatDong()), "employeeCount", cnt));
        }
        return Json.obj("items", items);
    }

    private Map<String, Object> listEmployees(Map<String, String> q) {
        String term = lower(q.get("q")).trim();
        String dept = q.get("deptId"), st = q.get("status");
        boolean noAcc = q.get("withoutAccount") != null && !q.get("withoutAccount").isBlank() && !"0".equals(q.get("withoutAccount")) && !"false".equals(q.get("withoutAccount"));
        List<Map<String, Object>> items = new ArrayList<>();
        for (NhanVien e : nhanVienDao.findAllOrdered()) {
            if (!term.isEmpty() && !lower(e.getHoTen()).contains(term) && !lower(e.getMa()).contains(term)) continue;
            if (dept != null && !dept.isBlank() && !dept.equals(Views.id(e.getPhongBan().getMaPhongBan()))) continue;
            if (st != null && !st.isBlank() && !st.equals(e.getTrangThai().getCode())) continue;
            boolean hasAcc = taiKhoanDao.findByNhanVien(e.getMaNhanVien()) != null;
            if (noAcc && hasAcc) continue;
            Map<String, Object> m = Views.empInfo(e);
            m.put("hasKpi", hasKpi(e));
            m.put("hasAccount", hasAcc);
            items.add(m);
        }
        return Json.obj("items", items);
    }

    private boolean hasKpi(NhanVien e) {
        return boKpiDao.existsByNhanVien(e.getMaNhanVien()) || giaoDao.existsByNhanVien(e.getMaNhanVien());
    }

    private Map<String, Object> listAccounts(AuthUser u, Map<String, String> q) {
        String term = lower(q.get("q")).trim(), st = q.get("status"), role = q.get("role");
        List<Map<String, Object>> items = new ArrayList<>();
        for (TaiKhoan a : taiKhoanDao.findAllOrdered()) {
            if (!term.isEmpty() && !lower(a.getTenDangNhap()).contains(term) && !lower(a.getNhanVien().getHoTen()).contains(term)) continue;
            if (st != null && !st.isBlank() && !st.equals(a.getTrangThai().getCode())) continue;
            if (role != null && !role.isBlank() && !role.equals(a.getVaiTro().getCode())) continue;
            items.add(Views.account(a));
        }
        return Json.obj("items", items, "currentAccountId", Views.id(u.accountId()));
    }

    /* =========================== CREATE =========================== */
    public Object create(AuthUser u, String res, JsonNode b) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        switch (res) {
            case "departments", "positions": return saveSimple(res, null, b);
            case "employees": return Views.empInfo(saveEmployee(null, b));
            case "accounts": return createAccount(b);
            default: throw ApiException.notFound("Không tìm thấy tài nguyên.");
        }
    }

    /* =========================== UPDATE =========================== */
    public Object update(AuthUser u, String res, String id, JsonNode b) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        Integer pid = parseId(id);
        switch (res) {
            case "departments", "positions": return saveSimple(res, pid, b);
            case "employees": {
                NhanVien e = employee(pid);
                Integer oldMgr = e.getQuanLyTrucTiep() == null ? null : e.getQuanLyTrucTiep().getMaNhanVien();
                saveEmployee(e, b);
                Integer newMgr = parseIdOrNull(Json.text(b, "managerId"));
                String msg = "Đã lưu thay đổi.";
                if (!java.util.Objects.equals(newMgr, oldMgr)) {
                    e.setQuanLyKeTiep(newMgr == null ? null : employee(newMgr));
                    msg = "Đã lưu. Thay đổi quản lý trực tiếp có hiệu lực từ kỳ kế tiếp.";
                } else {
                    e.setQuanLyKeTiep(null);
                }
                return Json.obj("employee", Views.empInfo(e), "message", msg);
            }
            case "accounts": return updateAccount(u, pid, b);
            default: throw ApiException.notFound("Không tìm thấy tài nguyên.");
        }
    }

    /* =========================== STATUS / DELETE =========================== */
    public Object setStatus(AuthUser u, String res, String id, String status) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        Integer pid = parseId(id);
        switch (res) {
            case "departments", "positions": {
                DanhMuc d = findSimple(res, pid);
                d.setHoatDong(!"inactive".equals(status));
                return simpleView(res, d);
            }
            case "employees": {
                NhanVien e = employee(pid);
                TrangThaiNhanVien st = "inactive".equals(status) ? TrangThaiNhanVien.NGUNG_HOAT_DONG : TrangThaiNhanVien.HOAT_DONG;
                checkDeactivate(e, st);
                e.setTrangThai(st);
                return Views.empInfo(e);
            }
            case "accounts": {
                TaiKhoan a = account(pid);
                if (a.getMaTaiKhoan().equals(u.accountId())) throw ApiException.conflict("Không tự khóa tài khoản đang đăng nhập.");
                setAccountStatus(a, "locked".equals(status) ? TrangThaiTaiKhoan.BI_KHOA : TrangThaiTaiKhoan.HOAT_DONG);
                return Views.account(a);
            }
            default: throw ApiException.notFound("Không tìm thấy tài nguyên.");
        }
    }

    public void remove(AuthUser u, String res, String id) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        Integer pid = parseId(id);
        switch (res) {
            case "departments", "positions": {
                DanhMuc d = findSimple(res, pid);
                long used = dept(res) ? nhanVienDao.countByPhongBan(pid) : nhanVienDao.countByViTri(pid);
                if (used > 0) {
                    throw ApiException.conflict("Không thể xóa: " + (dept(res) ? "phòng ban" : "vị trí") + " đang được sử dụng. Hãy chuyển sang Ngừng hoạt động.").withCode("IN_USE");
                }
                em.remove(d);
                return;
            }
            case "employees": {
                NhanVien e = employee(pid);
                if (hasKpi(e)) throw ApiException.conflict("Nhân viên đã có dữ liệu KPI, không thể xóa. Hãy chuyển trạng thái sang Ngừng hoạt động để bảo toàn lịch sử.").withCode("HAS_KPI");
                if (taiKhoanDao.findByNhanVien(pid) != null) throw ApiException.conflict("Nhân viên đang có tài khoản đăng nhập. Hãy khóa tài khoản và chuyển sang Ngừng hoạt động.");
                if (nhanVienDao.countByQuanLy(pid) > 0) throw ApiException.conflict("Nhân viên đang là quản lý trực tiếp của người khác.");
                em.remove(e);
                return;
            }
            default: throw ApiException.notFound("Không tìm thấy tài nguyên.");
        }
    }

    public Map<String, Object> resetPassword(AuthUser u, String id) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        TaiKhoan a = account(parseId(id));
        a.setMatKhauMaHoa(AuthService.hash(AppConfig.DEFAULT_PASSWORD));
        a.setPhaiDoiMatKhau(true);
        a.setSoLanSaiLienTiep(0);
        return Json.obj("ok", true, "message", "Đã đặt lại mật khẩu cho " + a.getTenDangNhap()
                + ". Người dùng bắt buộc đổi mật khẩu ở lần đăng nhập kế tiếp.");
    }

    /* =========================== helpers: simple catalogs =========================== */
    private DanhMuc findSimple(String res, Integer id) {
        DanhMuc d = dept(res) ? phongBanDao.find(id) : viTriDao.find(id);
        if (d == null) throw ApiException.notFound("Không tìm thấy bản ghi.");
        return d;
    }

    private Map<String, Object> simpleView(String res, DanhMuc d) {
        long cnt = dept(res) ? nhanVienDao.countByPhongBan(d.getId()) : nhanVienDao.countByViTri(d.getId());
        return Json.obj("id", Views.id(d.getId()), "code", d.getMa(), "name", d.getTen(),
                "desc", d.getMoTa() == null ? "" : d.getMoTa(), "status", statusOf(d.isHoatDong()), "employeeCount", cnt);
    }

    private Map<String, Object> saveSimple(String res, Integer selfId, JsonNode b) {
        String word = dept(res) ? "phòng ban" : "vị trí";
        String code = Json.text(b, "code") == null ? "" : Json.text(b, "code").toUpperCase();
        String name = Json.text(b, "name");
        if (code.isEmpty()) throw ApiException.badRequest("Vui lòng nhập mã " + word + ".");
        if (name == null || name.isEmpty()) throw ApiException.badRequest("Vui lòng nhập tên " + word + ".");
        DanhMuc dup = dept(res) ? phongBanDao.findByMa(code) : viTriDao.findByMa(code);
        if (dup != null && !dup.getId().equals(selfId)) throw ApiException.conflict("Mã " + word + " đã tồn tại.");
        DanhMuc d;
        if (selfId == null) {
            d = dept(res) ? new PhongBan() : new ViTri();
        } else {
            d = findSimple(res, selfId);
        }
        d.setMa(code);
        d.setTen(name);
        d.setMoTa(Json.text(b, "desc"));
        d.setHoatDong(!"inactive".equals(Json.text(b, "status")));
        if (selfId == null) { if (dept(res)) phongBanDao.persist((PhongBan) d); else viTriDao.persist((ViTri) d); }
        em.flush();
        return simpleView(res, d);
    }

    /* =========================== helpers: employees =========================== */
    private void checkDeactivate(NhanVien e, TrangThaiNhanVien st) {
        if (st == TrangThaiNhanVien.NGUNG_HOAT_DONG && e.getMaNhanVien() != null && nhanVienDao.countActiveSubordinates(e.getMaNhanVien()) > 0) {
            throw ApiException.conflict("Người quản lý còn nhân viên trực tiếp dưới quyền. Hãy chuyển nhân viên sang quản lý khác trước.");
        }
    }

    private boolean isLeadership(NhanVien m) {
        TaiKhoan a = m == null ? null : taiKhoanDao.findByNhanVien(m.getMaNhanVien());
        return a != null && a.getVaiTro() == VaiTro.BAN_LANH_DAO;
    }

    /** Tạo mới (e == null) hoặc cập nhật nhân viên. Khi cập nhật, mã và quản lý hiện tại giữ nguyên (đổi quản lý có hiệu lực kỳ sau). */
    private NhanVien saveEmployee(NhanVien e, JsonNode b) {
        boolean isNew = e == null;
        String code = isNew ? (Json.text(b, "code") == null ? "" : Json.text(b, "code").toUpperCase()) : e.getMa();
        String name = Json.text(b, "name");
        String email = Json.text(b, "email") == null ? "" : Json.text(b, "email").toLowerCase();
        if (code.isEmpty()) throw ApiException.badRequest("Vui lòng nhập mã nhân viên.");
        NhanVien dupCode = nhanVienDao.findByMa(code);
        if (dupCode != null && (isNew || !dupCode.getMaNhanVien().equals(e.getMaNhanVien()))) throw ApiException.conflict("Mã nhân viên đã tồn tại.");
        if (name == null || name.isEmpty()) throw ApiException.badRequest("Vui lòng nhập họ và tên.");
        if (!EMAIL.matcher(email).matches()) throw ApiException.badRequest("Email công việc không hợp lệ.");
        NhanVien dupMail = nhanVienDao.findByEmail(email);
        if (dupMail != null && (isNew || !dupMail.getMaNhanVien().equals(e.getMaNhanVien()))) throw ApiException.conflict("Email đã được sử dụng trong hệ thống.");
        PhongBan d = phongBanDao.find(parseIdOrNull(Json.text(b, "deptId")));
        if (d == null || !d.isHoatDong()) throw ApiException.badRequest("Phòng ban không hợp lệ hoặc đã ngừng hoạt động.");
        ViTri v = viTriDao.find(parseIdOrNull(Json.text(b, "posId")));
        if (v == null || !v.isHoatDong()) throw ApiException.badRequest("Vị trí không hợp lệ hoặc đã ngừng hoạt động.");
        Integer mid = parseIdOrNull(Json.text(b, "managerId"));
        NhanVien mgr = null;
        if (mid != null) {
            mgr = nhanVienDao.find(mid);
            if (mgr == null || (!isNew && mid.equals(e.getMaNhanVien()))) throw ApiException.badRequest("Quản lý trực tiếp không hợp lệ.");
        }
        TrangThaiNhanVien st = "inactive".equals(Json.text(b, "status")) ? TrangThaiNhanVien.NGUNG_HOAT_DONG : TrangThaiNhanVien.HOAT_DONG;
        if (!isNew) checkDeactivate(e, st);
        if (isNew) { e = new NhanVien(); e.setMa(code); e.setQuanLyTrucTiep(mgr); e.setQuanLyLaBanLanhDao(isLeadership(mgr)); }
        e.setHoTen(name);
        e.setEmail(email);
        e.setPhongBan(d);
        e.setViTri(v);
        e.setTrangThai(st);
        if (isNew) { nhanVienDao.persist(e); em.flush(); }
        return e;
    }

    /* =========================== helpers: accounts =========================== */
    private TaiKhoan account(Integer id) {
        TaiKhoan a = taiKhoanDao.find(id);
        if (a == null) throw ApiException.notFound("Không tìm thấy tài khoản.");
        return a;
    }

    private void setAccountStatus(TaiKhoan a, TrangThaiTaiKhoan st) {
        a.setTrangThai(st);
        if (st == TrangThaiTaiKhoan.HOAT_DONG) a.setSoLanSaiLienTiep(0);
    }

    private Map<String, Object> createAccount(JsonNode b) {
        String username = Json.text(b, "username") == null ? "" : Json.text(b, "username").toLowerCase();
        if (!USERNAME.matcher(username).matches()) throw ApiException.badRequest("Tên đăng nhập 3–30 ký tự, gồm chữ thường, số, dấu chấm hoặc gạch dưới.");
        if (taiKhoanDao.findByUsername(username) != null) throw ApiException.conflict("Tên đăng nhập đã tồn tại.");
        NhanVien e = nhanVienDao.find(parseIdOrNull(Json.text(b, "employeeId")));
        if (e == null) throw ApiException.badRequest("Vui lòng chọn nhân viên.");
        if (taiKhoanDao.findByNhanVien(e.getMaNhanVien()) != null) throw ApiException.conflict("Nhân viên đã có tài khoản đăng nhập.");
        String pw = Json.text(b, "password");
        if (pw == null || !AuthService.PASSWORD_POLICY.matcher(pw).matches()) throw ApiException.badRequest("Mật khẩu tối thiểu 8 ký tự, gồm chữ và số.");
        VaiTro role = VaiTro.fromCode(Json.text(b, "role"));
        if (role == null) throw ApiException.badRequest("Vai trò không hợp lệ.");
        TaiKhoan a = new TaiKhoan();
        a.setNhanVien(e);
        a.setTenDangNhap(username);
        a.setMatKhauMaHoa(AuthService.hash(pw));
        a.setVaiTro(role);
        a.setTrangThai("locked".equals(Json.text(b, "status")) ? TrangThaiTaiKhoan.BI_KHOA : TrangThaiTaiKhoan.HOAT_DONG);
        a.setPhaiDoiMatKhau(true);
        taiKhoanDao.persist(a);
        em.flush();
        return Views.account(a);
    }

    private Map<String, Object> updateAccount(AuthUser u, Integer id, JsonNode b) {
        TaiKhoan a = account(id);
        VaiTro role = VaiTro.fromCode(Json.text(b, "role"));
        if (role == null) throw ApiException.badRequest("Vai trò không hợp lệ.");
        TrangThaiTaiKhoan st = "locked".equals(Json.text(b, "status")) ? TrangThaiTaiKhoan.BI_KHOA : TrangThaiTaiKhoan.HOAT_DONG;
        if (a.getMaTaiKhoan().equals(u.accountId()) && (role != a.getVaiTro() || st != a.getTrangThai())) {
            throw ApiException.conflict("Không tự khóa hoặc đổi vai trò tài khoản đang đăng nhập.");
        }
        a.setVaiTro(role);
        setAccountStatus(a, st);
        return Views.account(a);
    }
}
