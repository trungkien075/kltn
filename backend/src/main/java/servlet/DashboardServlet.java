package servlet;

import service.DashboardService;

/** GET /api/dashboard */
public class DashboardServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        if (c.n() == 0 && c.method().equals("GET")) return new DashboardService(c.em).get(c.user);
        throw c.notFound();
    }
}
