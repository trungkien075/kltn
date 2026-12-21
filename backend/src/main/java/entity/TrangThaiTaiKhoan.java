package entity;

public enum TrangThaiTaiKhoan {
    HOAT_DONG("active", "Hoạt động"),
    BI_KHOA("locked", "Bị khóa");

    private final String code;
    private final String label;

    TrangThaiTaiKhoan(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static TrangThaiTaiKhoan fromCode(String c) {
        for (TrangThaiTaiKhoan v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
