package config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import exception.ApiException;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;

/** Tiện ích JSON: ghi response, đọc trường từ body, dựng Map có thứ tự. */
public final class Json {
    public static final ObjectMapper MAPPER = new ObjectMapper();

    private Json() {}

    public static void write(HttpServletResponse resp, int status, Object body) throws IOException {
        resp.setStatus(status);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        MAPPER.writeValue(resp.getOutputStream(), body);
    }

    /** obj("k1", v1, "k2", v2, ...) -> LinkedHashMap giữ thứ tự khóa. */
    public static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    /** Số nguyên -> Long, số thập phân -> Double (để JSON hiển thị 30 thay vì 30.00). */
    public static Number num(BigDecimal v) {
        if (v == null) return null;
        BigDecimal s = v.stripTrailingZeros();
        return s.scale() <= 0 ? (Number) s.longValue() : (Number) s.doubleValue();
    }

    public static String text(JsonNode n, String k) {
        JsonNode v = n == null ? null : n.get(k);
        if (v == null || v.isNull()) return null;
        return v.asText().trim();
    }

    public static BigDecimal decimal(JsonNode n, String k) {
        JsonNode v = n == null ? null : n.get(k);
        if (v == null || v.isNull()) return null;
        if (v.isNumber()) return v.decimalValue();
        String s = v.asText().trim();
        if (s.isEmpty()) return null;
        try { return new BigDecimal(s); }
        catch (NumberFormatException e) { throw ApiException.badRequest("Giá trị số không hợp lệ: " + k); }
    }

    public static Integer integer(JsonNode n, String k) {
        BigDecimal d = decimal(n, k);
        return d == null ? null : d.intValue();
    }

    public static boolean bool(JsonNode n, String k) {
        JsonNode v = n == null ? null : n.get(k);
        return v != null && !v.isNull() && v.asBoolean(false);
    }

    public static LocalDate date(JsonNode n, String k) {
        String s = text(n, k);
        if (s == null || s.isEmpty()) return null;
        try { return LocalDate.parse(s.length() > 10 ? s.substring(0, 10) : s); }
        catch (DateTimeParseException e) { throw ApiException.badRequest("Ngày không hợp lệ: " + k); }
    }
}
