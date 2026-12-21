package entity;

public enum HuongDanhGia {
    TOI_DA_HOA("up", "Càng cao càng tốt"),
    TOI_THIEU_HOA("down", "Càng thấp càng tốt"),
    DAT_KHONG_DAT("up", "Đạt / không đạt");

    private final String code;
    private final String label;

    HuongDanhGia(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static HuongDanhGia fromCode(String c) {
        for (HuongDanhGia v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
