package servlet;

import service.AssignmentService;

/** GET/POST /api/assignments (UC04) */
public class AssignmentServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        AssignmentService s = new AssignmentService(c.em);
        if (c.n() == 0 && c.method().equals("GET")) return s.list(c.user, c.q("periodId"));
        if (c.n() == 0 && c.method().equals("POST")) return s.assign(c.user, c.body());
        throw c.notFound();
    }
}
