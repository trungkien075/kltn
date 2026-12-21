package servlet;

import com.fasterxml.jackson.databind.JsonNode;
import config.Json;
import exception.ApiException;
import filter.AuthFilter;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.HttpServletRequest;
import service.AuthUser;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Ngữ cảnh của một request: phần đường dẫn sau pattern servlet, query, body JSON, người dùng, EntityManager. */
public class Ctx {
    public final HttpServletRequest req;
    public final EntityManager em;
    public final AuthUser user;
    private final String[] segs;
    private JsonNode body;

    Ctx(HttpServletRequest req, EntityManager em) {
        this.req = req;
        this.em = em;
        this.user = (AuthUser) req.getAttribute(AuthFilter.ATTR_USER);
        String p = req.getPathInfo();
        this.segs = p == null || p.equals("/") ? new String[0] : p.substring(1).split("/");
    }

    public String method() { return req.getMethod().toUpperCase(); }
    public int n() { return segs.length; }
    public String seg(int i) { return segs[i]; }
    public String q(String name) { return req.getParameter(name); }

    public Map<String, String> params() {
        Map<String, String> m = new HashMap<>();
        req.getParameterMap().forEach((k, v) -> { if (v.length > 0) m.put(k, v[0]); });
        return m;
    }

    public JsonNode body() {
        if (body == null) {
            try {
                byte[] raw = req.getInputStream().readAllBytes();
                body = raw.length == 0 ? Json.MAPPER.createObjectNode() : Json.MAPPER.readTree(raw);
            } catch (IOException e) {
                throw ApiException.badRequest("Nội dung JSON không hợp lệ.");
            }
        }
        return body;
    }

    public ApiException notFound() {
        return ApiException.notFound("Không tìm thấy API: " + method() + " " + req.getRequestURI());
    }
}
