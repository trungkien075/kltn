package servlet;

import config.Json;

/** GET /api/health – kiểm tra server và kết nối DB. */
public class HealthServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        c.em.createNativeQuery("select 1").getSingleResult();
        return Json.obj("status", "UP", "db", "UP");
    }
}
