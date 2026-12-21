package entity;

public enum TrangThaiKy {
    CHUAN_BI("prep", "Chuẩn bị"),
    DANG_THUC_HIEN("running", "Đang thực hiện"),
    DANG_DANH_GIA("evaluating", "Đang đánh giá"),
    DA_DONG("closed", "Đã đóng");

    private final String code;
    private final String label;

    TrangThaiKy(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static TrangThaiKy fromCode(String c) {
        for (TrangThaiKy v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
