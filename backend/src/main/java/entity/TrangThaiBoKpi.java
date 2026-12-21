package entity;

public enum TrangThaiBoKpi {
    NHAP("draft", "Nháp"),
    HOAN_CHINH("complete", "Hoàn chỉnh"),
    DA_GIAO("assigned", "Đã giao");

    private final String code;
    private final String label;

    TrangThaiBoKpi(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static TrangThaiBoKpi fromCode(String c) {
        for (TrangThaiBoKpi v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
