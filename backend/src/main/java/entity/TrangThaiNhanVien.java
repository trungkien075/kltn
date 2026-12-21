package entity;

public enum TrangThaiNhanVien {
    HOAT_DONG("active", "Hoạt động"),
    NGUNG_HOAT_DONG("inactive", "Ngừng hoạt động");

    private final String code;
    private final String label;

    TrangThaiNhanVien(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static TrangThaiNhanVien fromCode(String c) {
        for (TrangThaiNhanVien v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
