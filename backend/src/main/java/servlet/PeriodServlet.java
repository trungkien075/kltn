package servlet;

import config.Json;
import service.PeriodService;

/** /api/periods ... (UC11) */
public class PeriodServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        PeriodService s = new PeriodService(c.em);
        String m = c.method();
        if (c.n() == 0) {
            if (m.equals("GET")) return s.list(c.user);
            if (m.equals("POST")) return s.create(c.user, c.body());
        } else if (c.n() == 2) {
            String id = c.seg(0), act = c.seg(1);
            if (m.equals("PUT") && act.equals("deadlines")) return s.updateDeadlines(c.user, id, c.body());
            if (m.equals("GET") && act.equals("start-preview")) return s.startPreview(c.user, id);
            if (m.equals("POST") && act.equals("transition")) return s.transition(c.user, id, Json.text(c.body(), "to"));
            if (m.equals("GET") && act.equals("eval-preview")) return s.evalPreview(c.user, id);
            if (m.equals("GET") && act.equals("close-preview")) return s.closePreview(c.user, id);
            if (m.equals("POST") && act.equals("close")) return s.close(c.user, id, Json.bool(c.body(), "confirm"));

        }
        throw c.notFound();
    }
}
