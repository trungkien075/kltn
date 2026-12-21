package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.AppConfig;
import config.Json;
import exception.ApiException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

/** JWT HS256 tự cài đặt (header.payload.signature, base64url). */
public final class JwtService {
    private static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DEC = Base64.getUrlDecoder();

    private JwtService() {}

    public static String issue(Integer accountId, String roleCode) {
        try {
            long now = Instant.now().getEpochSecond();
            String header = ENC.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
            String payload = ENC.encodeToString(Json.MAPPER.writeValueAsBytes(Json.obj(
                    "sub", String.valueOf(accountId), "role", roleCode,
                    "iat", now, "exp", now + AppConfig.JWT_TTL_HOURS * 3600L)));
            String data = header + "." + payload;
            return data + "." + ENC.encodeToString(hmac(data));
        } catch (Exception e) {
            throw new IllegalStateException("Không tạo được token", e);
        }
    }

    /** Trả về accountId nếu token hợp lệ và chưa hết hạn. */
    public static Integer verify(String token) {
        try {
            String[] p = token.split("\\.");
            if (p.length != 3) throw new IllegalArgumentException();
            byte[] expected = hmac(p[0] + "." + p[1]);
            if (!MessageDigest.isEqual(expected, DEC.decode(p[2]))) throw new IllegalArgumentException();
            JsonNode body = Json.MAPPER.readTree(DEC.decode(p[1]));
            if (body.get("exp").asLong() < Instant.now().getEpochSecond()) throw new IllegalArgumentException();
            return Integer.valueOf(body.get("sub").asText());
        } catch (Exception e) {
            throw ApiException.unauthorized("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
        }
    }

    private static byte[] hmac(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(AppConfig.JWT_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }
}
