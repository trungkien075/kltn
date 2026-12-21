package entity;

public enum TrangThaiKetQua {
    CHO_NHOM_CON_LAI("waiting", "Chờ nhóm còn lại"),
    HOAN_TAT("done", "Hoàn tất"),
    KHONG_DANH_GIA("none", "Không đánh giá");

    private final String code;
    private final String label;

    TrangThaiKetQua(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static TrangThaiKetQua fromCode(String c) {
        for (TrangThaiKetQua v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
