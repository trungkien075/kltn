package servlet;

import service.ProgressService;

/** GET /api/progress, GET /api/progress/{employeeId} (UC05) */
public class ProgressServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        ProgressService s = new ProgressService(c.em);
        if (c.method().equals("GET")) {
            if (c.n() == 0) return s.list(c.user, c.q("periodId"), c.q("q"), c.q("deptId"), c.q("status"), c.q("submitted"));
            if (c.n() == 1) return s.detail(c.user, c.seg(0), c.q("periodId"));
        }
        throw c.notFound();
    }
}