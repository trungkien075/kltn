package servlet;

import config.Json;
import service.NotificationService;

/** GET /api/notifications, POST /api/notifications/read-all */
public class NotificationServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        NotificationService s = new NotificationService(c.em);
        if (c.n() == 0 && c.method().equals("GET")) return s.list(c.user);
        if (c.n() == 1 && c.seg(0).equals("read-all") && c.method().equals("POST")) { s.readAll(c.user); return Json.obj("ok", true); }
        throw c.notFound();
    }
}
