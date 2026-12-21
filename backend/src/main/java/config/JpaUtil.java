package config;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.Persistence;

import java.util.HashMap;
import java.util.Map;

/** Khởi tạo EntityManagerFactory (Hibernate + HikariCP + MySQL) và cấp EntityManager cho mỗi request. */
public final class JpaUtil {
    private static volatile EntityManagerFactory emf;

    private JpaUtil() {}

    public static synchronized void init() {
        if (emf != null) return;
        Map<String, Object> p = new HashMap<>();
        p.put("jakarta.persistence.jdbc.driver", "com.mysql.cj.jdbc.Driver");
        p.put("jakarta.persistence.jdbc.url", AppConfig.DB_URL);
        p.put("jakarta.persistence.jdbc.user", AppConfig.DB_USER);
        p.put("jakarta.persistence.jdbc.password", AppConfig.DB_PASSWORD);
        p.put("hibernate.connection.provider_class", "org.hibernate.hikaricp.internal.HikariCPConnectionProvider");
        p.put("hibernate.hikari.maximumPoolSize", "10");
        p.put("hibernate.hikari.minimumIdle", "2");
        p.put("hibernate.hikari.poolName", "kpi-pool");
        p.put("hibernate.hbm2ddl.auto", AppConfig.DDL_AUTO);
        p.put("hibernate.show_sql", String.valueOf(AppConfig.SHOW_SQL));
        emf = Persistence.createEntityManagerFactory("kpiPU", p);
    }

    public static EntityManager createEntityManager() {
        if (emf == null) init();
        return emf.createEntityManager();
    }

    public static synchronized void shutdown() {
        if (emf != null && emf.isOpen()) emf.close();
        emf = null;
    }
}
