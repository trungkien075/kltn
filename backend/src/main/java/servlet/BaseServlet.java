package servlet;

import config.Json;
import config.JpaUtil;
import exception.ApiException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceException;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Lớp cơ sở: mỗi request = 1 EntityManager + 1 giao dịch. route() trả về đối tượng JSON;
 * ApiException -> rollback (trừ khi keepChanges) và trả { message, code }.
 */
public abstract class BaseServlet extends HttpServlet {
    private static final Logger LOG = Logger.getLogger(BaseServlet.class.getName());

    protected abstract Object route(Ctx c) throws Exception;

    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        EntityManager em = JpaUtil.createEntityManager();
        try {
            em.getTransaction().begin();
            Object result = route(new Ctx(req, em));
            em.getTransaction().commit();
            Json.write(resp, 200, result == null ? Json.obj("ok", true) : result);
        } catch (ApiException e) {
            finish(em, e.isKeepChanges());
            Map<String, Object> body = Json.obj("message", e.getMessage(), "code", e.getCode());
            if (e.getData() instanceof Map<?, ?> extra) {
                extra.forEach((k, v) -> body.put(String.valueOf(k), v));
            }
            Json.write(resp, e.getStatus(), body);
        } catch (PersistenceException e) {
            finish(em, false);
            LOG.log(Level.WARNING, "Vi phạm ràng buộc dữ liệu", e);
            Json.write(resp, 409, Json.obj("message", "Dữ liệu vi phạm ràng buộc (trùng lặp hoặc đang được tham chiếu).", "code", "CONSTRAINT"));
        } catch (Exception e) {
            finish(em, false);
            LOG.log(Level.SEVERE, "Lỗi xử lý " + req.getMethod() + " " + req.getRequestURI(), e);
            Json.write(resp, 500, Json.obj("message", "Lỗi máy chủ. Vui lòng thử lại.", "code", "SERVER_ERROR"));
        } finally {
            if (em.isOpen()) em.close();
        }
    }

    private static void finish(EntityManager em, boolean commit) {
        try {
            if (em.getTransaction().isActive()) {
                if (commit) em.getTransaction().commit(); else em.getTransaction().rollback();
            }
        } catch (RuntimeException ignore) {
            // giao dịch đã hỏng: bỏ qua, EntityManager sẽ được đóng
        }
    }
}
