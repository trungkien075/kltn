package entity;

public enum LoaiThongBao {
    GIAO_KPI("GIAO_KPI", "Giao KPI"),
    NHAC_CAP_NHAT("NHAC_CAP_NHAT", "Nhắc cập nhật"),
    NHAC_DANH_GIA("NHAC_DANH_GIA", "Nhắc đánh giá"),
    CO_KET_QUA("CO_KET_QUA", "Có kết quả");

    private final String code;
    private final String label;

    LoaiThongBao(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static LoaiThongBao fromCode(String c) {
        for (LoaiThongBao v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
