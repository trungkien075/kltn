package servlet;

import config.Json;
import exception.ApiException;
import service.AuthService;

/** /api/auth/login | logout | me | change-password */
public class AuthServlet extends BaseServlet {
    @Override
    protected Object route(Ctx c) {
        AuthService s = new AuthService(c.em);
        String m = c.method();
        if (c.n() == 1) {
            switch (c.seg(0)) {
                case "login":
                    if (m.equals("POST")) return s.login(Json.text(c.body(), "username"), Json.text(c.body(), "password"));
                    break;
                case "logout":
                    if (m.equals("POST")) return Json.obj("ok", true);   // JWT phi trạng thái: client xóa token
                    break;
                case "me":
                    if (m.equals("GET")) { need(c); return s.me(c.user); }
                    break;
                case "change-password":
                    if (m.equals("POST")) {
                        need(c);
                        s.changePassword(c.user, Json.text(c.body(), "oldPassword"), Json.text(c.body(), "newPassword"));
                        return Json.obj("ok", true);
                    }
                    break;
                default:
            }
        }
        throw c.notFound();
    }

    private static void need(Ctx c) {
        if (c.user == null) throw ApiException.unauthorized("Chưa đăng nhập.");
    }
}
