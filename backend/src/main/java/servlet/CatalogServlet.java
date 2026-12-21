package servlet;

import config.Json;
import service.CatalogService;

/**
 * Một servlet phục vụ 4 tài nguyên (UC02): /api/departments, /api/positions, /api/employees, /api/accounts.
 * Tài nguyên được lấy từ servletPath.
 */
public class CatalogServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        String sp = c.req.getServletPath();
        String res = sp.substring(sp.lastIndexOf('/') + 1);
        CatalogService s = new CatalogService(c.em);
        String m = c.method();
        if (c.n() == 0) {
            if (m.equals("GET")) return s.list(c.user, res, c.params());
            if (m.equals("POST")) return s.create(c.user, res, c.body());
        } else if (c.n() == 1) {
            if (m.equals("PUT")) return s.update(c.user, res, c.seg(0), c.body());
            if (m.equals("DELETE")) { s.remove(c.user, res, c.seg(0)); return Json.obj("ok", true); }
        } else if (c.n() == 2) {
            if (m.equals("PATCH") && c.seg(1).equals("status")) return s.setStatus(c.user, res, c.seg(0), Json.text(c.body(), "status"));
            if (m.equals("POST") && c.seg(1).equals("reset-password") && res.equals("accounts")) return s.resetPassword(c.user, c.seg(0));
        }
        throw c.notFound();
    }
}
