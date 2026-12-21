package entity;

public enum NhomKpi {
    CHUYEN_MON("CM", "Chuyên môn"),
    NHAN_SU("NS", "Nhân sự");

    private final String code;
    private final String label;

    NhomKpi(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static NhomKpi fromCode(String c) {
        for (NhomKpi v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
