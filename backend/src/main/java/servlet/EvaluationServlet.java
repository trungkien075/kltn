package servlet;

import service.EvaluationService;

/** /api/evaluations ... (UC06) */
public class EvaluationServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        EvaluationService s = new EvaluationService(c.em);
        String m = c.method();
        if (c.n() == 0 && m.equals("GET")) return s.list(c.user, c.q("periodId"));
        if (c.n() == 1 && m.equals("GET")) return s.detail(c.user, c.seg(0), c.q("periodId"));
        if (c.n() == 1 && m.equals("PUT")) return s.save(c.user, c.seg(0), c.body());
        throw c.notFound();
    }
}
