package config;

import java.time.ZoneId;

/** Cấu hình đọc từ biến môi trường (có giá trị mặc định cho môi trường dev). */
public final class AppConfig {
    private AppConfig() {}

    public static final int PORT = intEnv("PORT", 8080);
    public static final String DB_URL = env("DB_URL",
            "jdbc:mysql://localhost:3306/kltn?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8");
    public static final String DB_USER = env("DB_USER", "root");
    public static final String DB_PASSWORD = env("DB_PASSWORD", "root");
    public static final String JWT_SECRET = env("JWT_SECRET", "kpi-cmc-ts-dev-secret-please-change-in-production-0123456789");
    public static final int JWT_TTL_HOURS = intEnv("JWT_TTL_HOURS", 8);
    public static final String CORS_ORIGIN = env("CORS_ORIGIN", "*");
    /** none | validate | update | create. Mặc định none vì schema do schema.sql tạo. */
    public static final String DDL_AUTO = env("DDL_AUTO", "none");
    public static final boolean SEED = !"false".equalsIgnoreCase(env("SEED", "true"));
    public static final boolean SHOW_SQL = "true".equalsIgnoreCase(env("SHOW_SQL", "false"));
    public static final String DEFAULT_PASSWORD = env("DEFAULT_PASSWORD", "kpi12345");
    public static final int MAX_LOGIN_FAILURES = intEnv("MAX_LOGIN_FAILURES", 5);
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private static String env(String k, String def) {
        String v = System.getenv(k);
        return v == null || v.isBlank() ? def : v;
    }

    private static int intEnv(String k, int def) {
        try { return Integer.parseInt(env(k, String.valueOf(def))); } catch (NumberFormatException e) { return def; }
    }
}
