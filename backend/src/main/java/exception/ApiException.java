package exception;

/** Lỗi nghiệp vụ/HTTP: servlet chuyển thành JSON { message, code } với mã HTTP tương ứng. */
public class ApiException extends RuntimeException {
    private final int status;
    private String code;
    private Object data;
    private boolean keepChanges;

    public ApiException(int status, String message) {
        super(message);
        this.status = status;
    }

    public static ApiException badRequest(String m) { return new ApiException(400, m).withCode("BAD_REQUEST"); }
    public static ApiException unauthorized(String m) { return new ApiException(401, m).withCode("UNAUTHORIZED"); }
    public static ApiException forbidden(String m) { return new ApiException(403, m).withCode("FORBIDDEN"); }
    public static ApiException notFound(String m) { return new ApiException(404, m).withCode("NOT_FOUND"); }
    public static ApiException conflict(String m) { return new ApiException(409, m).withCode("CONFLICT"); }

    public ApiException withCode(String c) { this.code = c; return this; }
    public ApiException withData(Object d) { this.data = d; return this; }
    /** Vẫn commit giao dịch dù lỗi (VD: tăng bộ đếm đăng nhập sai). */
    public ApiException keepChanges() { this.keepChanges = true; return this; }

    public int getStatus() { return status; }
    public String getCode() { return code; }
    public Object getData() { return data; }
    public boolean isKeepChanges() { return keepChanges; }
}
