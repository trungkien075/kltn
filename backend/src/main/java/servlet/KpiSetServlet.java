package servlet;

import config.Json;
import service.KpiSetService;

/** /api/kpi-sets ... (UC03) */
public class KpiSetServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        KpiSetService s = new KpiSetService(c.em);
        String m = c.method();
        if (c.n() == 0 && m.equals("GET")) return s.get(c.user, c.q("periodId"), c.q("employeeId"));
        if (c.n() >= 2) {
            String id = c.seg(0), sub = c.seg(1);
            if (c.n() == 2 && sub.equals("indicators") && m.equals("POST")) return s.addIndicator(c.user, id, c.body());
            if (c.n() == 2 && sub.equals("save") && m.equals("POST")) return s.save(c.user, id, Json.text(c.body(), "mode"));
            if (c.n() == 2 && sub.equals("init") && m.equals("POST")) return s.init(c.user, id, Json.text(c.body(), "source"));
            if (c.n() == 3 && sub.equals("indicators")) {
                if (m.equals("PUT")) return s.updateIndicator(c.user, id, c.seg(2), c.body());
                if (m.equals("DELETE")) { s.deleteIndicator(c.user, id, c.seg(2)); return Json.obj("ok", true); }
            }
        }
        throw c.notFound();
    }
}
