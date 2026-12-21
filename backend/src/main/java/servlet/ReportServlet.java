package servlet;

import service.ReportService;

/** GET /api/reports (UC07) */
public class ReportServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        if (c.n() == 0 && c.method().equals("GET")) {
            return new ReportService(c.em).report(c.user, c.q("periodId"), c.q("type"), c.q("deptId"), c.q("grade"));
        }
        throw c.notFound();
    }
}
