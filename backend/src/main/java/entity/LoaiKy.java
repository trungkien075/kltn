package entity;

public enum LoaiKy {
    THANG("THANG", "Tháng"),
    QUY("QUY", "Quý"),
    NUA_NAM("NUA_NAM", "6 tháng"),
    NAM("NAM", "Năm");

    private final String code;
    private final String label;

    LoaiKy(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static LoaiKy fromCode(String c) {
        for (LoaiKy v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
