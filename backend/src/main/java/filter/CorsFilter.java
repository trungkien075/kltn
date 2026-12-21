package filter;

import config.AppConfig;
import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;

/** Cho phép giao diện (file://, localhost:3000, ...) gọi API khác origin. */
public class CorsFilter implements Filter {
    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest r = (HttpServletRequest) req;
        HttpServletResponse p = (HttpServletResponse) res;
        p.setHeader("Access-Control-Allow-Origin", AppConfig.CORS_ORIGIN);
        p.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        p.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");
        p.setHeader("Access-Control-Max-Age", "3600");
        p.setHeader("Vary", "Origin");
        if ("OPTIONS".equalsIgnoreCase(r.getMethod())) {
            p.setStatus(HttpServletResponse.SC_NO_CONTENT);
            return;
        }
        chain.doFilter(req, res);
    }
}
