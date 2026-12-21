package servlet;

import service.MyKpiService;

/** GET /api/my-kpis, POST /api/my-kpis/submit, POST /api/my-kpis/unsubmit, POST /api/my-kpis/{indicatorId}/results (UC08, UC09) */
public class MyKpiServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        MyKpiService s = new MyKpiService(c.em);
        if (c.n() == 0 && c.method().equals("GET")) return s.myKpis(c.user, c.q("periodId"));
        if (c.n() == 1 && c.method().equals("POST") && c.seg(0).equals("submit")) return s.submit(c.user, c.body());
        if (c.n() == 1 && c.method().equals("POST") && c.seg(0).equals("unsubmit")) return s.unsubmit(c.user, c.body());
        if (c.n() == 2 && c.method().equals("POST") && c.seg(1).equals("results")) return s.updateResult(c.user, c.seg(0), c.body());
        throw c.notFound();
    }
}