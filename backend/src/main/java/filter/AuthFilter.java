package filter;

import config.Json;
import config.JpaUtil;
import entity.TaiKhoan;
import entity.TrangThaiTaiKhoan;
import exception.ApiException;
import jakarta.persistence.EntityManager;
import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import service.AuthService;
import service.AuthUser;
import service.JwtService;

import java.io.IOException;

/** Xác thực JWT cho mọi /api/* (trừ đăng nhập, health). Vai trò luôn đọc lại từ DB, không tin token. */
public class AuthFilter implements Filter {
    public static final String ATTR_USER = "authUser";

    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest r = (HttpServletRequest) req;
        HttpServletResponse p = (HttpServletResponse) res;
        String path = r.getRequestURI();
        if (("POST".equals(r.getMethod()) && path.equals("/api/auth/login")) || path.equals("/api/health")) {
            chain.doFilter(req, res);
            return;
        }
        String h = r.getHeader("Authorization");
        if (h == null || !h.startsWith("Bearer ")) { reject(p, "Chưa đăng nhập."); return; }
        AuthUser user;
        try {
            Integer accountId = JwtService.verify(h.substring(7));
            EntityManager em = JpaUtil.createEntityManager();
            try {
                TaiKhoan a = em.find(TaiKhoan.class, accountId);
                if (a == null || a.getTrangThai() != TrangThaiTaiKhoan.HOAT_DONG || !a.getNhanVien().dangHoatDong()) {
                    throw ApiException.unauthorized("Tài khoản không còn hiệu lực.");
                }
                user = AuthService.toUser(a);
            } finally {
                em.close();
            }
        } catch (ApiException e) {
            reject(p, e.getMessage());
            return;
        }
        r.setAttribute(ATTR_USER, user);
        chain.doFilter(req, res);
    }

    private static void reject(HttpServletResponse p, String msg) throws IOException {
        Json.write(p, 401, Json.obj("message", msg, "code", "UNAUTHORIZED"));
    }
}
