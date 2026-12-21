package servlet;

import service.MyKpiService;

/** GET /api/my-results (UC10) */
public class MyResultServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        if (c.n() == 0 && c.method().equals("GET")) return new MyKpiService(c.em).myResults(c.user, c.q("periodId"));
        throw c.notFound();
    }
}
