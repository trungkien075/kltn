package config;

import entity.*;
import filter.AuthFilter;
import filter.CorsFilter;
import jakarta.persistence.EntityManager;
import jakarta.servlet.Filter;
import jakarta.servlet.Servlet;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.apache.tomcat.util.descriptor.web.FilterDef;
import org.apache.tomcat.util.descriptor.web.FilterMap;
import service.NotificationService;
import servlet.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;

/** Điểm khởi động: kết nối DB, nạp dữ liệu mẫu (nếu trống), chạy Tomcat nhúng, đăng ký filter + servlet. */
public final class ServerLauncher {
    private static final Logger LOG = Logger.getLogger(ServerLauncher.class.getName());

    private ServerLauncher() {}

    public static void main(String[] args) throws Exception {
        JpaUtil.init();
        if (AppConfig.SEED) DataSeeder.seedIfEmpty();

        Path base = Files.createTempDirectory("kpi-tomcat");
        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(base.toString());
        tomcat.setPort(AppConfig.PORT);
        tomcat.getConnector();
        Context ctx = tomcat.addContext("", Files.createDirectories(base.resolve("webapp")).toString());

        // Filter: CORS chạy trước, rồi đến xác thực JWT
        addFilter(ctx, "cors", new CorsFilter());
        addFilter(ctx, "auth", new AuthFilter());

        addServlet(ctx, "health", new HealthServlet(), "/api/health");
        addServlet(ctx, "auth", new AuthServlet(), "/api/auth/*");
        addServlet(ctx, "notifications", new NotificationServlet(), "/api/notifications/*");
        addServlet(ctx, "dashboard", new DashboardServlet(), "/api/dashboard");
        addServlet(ctx, "periods", new PeriodServlet(), "/api/periods/*");
        addServlet(ctx, "my-kpis", new MyKpiServlet(), "/api/my-kpis/*");
        addServlet(ctx, "my-results", new MyResultServlet(), "/api/my-results");
        addServlet(ctx, "kpi-sets", new KpiSetServlet(), "/api/kpi-sets/*");
        addServlet(ctx, "assignments", new AssignmentServlet(), "/api/assignments");
        addServlet(ctx, "progress", new ProgressServlet(), "/api/progress/*");
        addServlet(ctx, "evaluations", new EvaluationServlet(), "/api/evaluations/*");
        addServlet(ctx, "reports", new ReportServlet(), "/api/reports");
        addServlet(ctx, "catalog", new CatalogServlet(),
                "/api/departments/*", "/api/positions/*", "/api/employees/*", "/api/accounts/*");

        ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleAtFixedRate(ServerLauncher::runReminders, 1, 60, TimeUnit.MINUTES);

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            try { scheduler.shutdownNow(); tomcat.stop(); } catch (Exception ignore) { /* tắt máy */ }
            JpaUtil.shutdown();
        }));

        tomcat.start();
        LOG.info("KPI backend chạy tại http://localhost:" + AppConfig.PORT + "/api  (thử: /api/health)");
        tomcat.getServer().await();
    }

    private static void addServlet(Context ctx, String name, Servlet s, String... patterns) {
        Tomcat.addServlet(ctx, name, s);
        for (String p : patterns) ctx.addServletMappingDecoded(p, name);
    }

    private static void addFilter(Context ctx, String name, Filter f) {
        FilterDef def = new FilterDef();
        def.setFilterName(name);
        def.setFilter(f);
        ctx.addFilterDef(def);
        FilterMap map = new FilterMap();
        map.setFilterName(name);
        map.addURLPattern("/api/*");
        ctx.addFilterMap(map);
    }

    /** Nhắc việc trước hạn cập nhật / đánh giá (BR12), chạy mỗi giờ, mỗi người tối đa 1 lần/ngày. */
    private static void runReminders() {
        EntityManager em = JpaUtil.createEntityManager();
        try {
            em.getTransaction().begin();
            int n = new NotificationService(em).nhacViecTruocHan();
            em.getTransaction().commit();
            if (n > 0) LOG.info("Đã gửi " + n + " thông báo nhắc việc.");
        } catch (RuntimeException e) {
            if (em.getTransaction().isActive()) em.getTransaction().rollback();
            LOG.log(Level.WARNING, "Lỗi tác vụ nhắc việc", e);
        } finally {
            em.close();
        }
    }
}
