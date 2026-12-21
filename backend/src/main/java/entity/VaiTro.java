package entity;

public enum VaiTro {
    NHAN_VIEN("NV", "Nhân viên"),
    NGUOI_QUAN_LY("QL", "Người quản lý"),
    BO_PHAN_NHAN_SU("NS", "Bộ phận nhân sự"),
    BAN_LANH_DAO("LD", "Ban lãnh đạo");

    private final String code;
    private final String label;

    VaiTro(String code, String label) { this.code = code; this.label = label; }

    public String getCode() { return code; }
    public String getLabel() { return label; }

    public static VaiTro fromCode(String c) {
        for (VaiTro v : values()) if (v.code.equals(c)) return v;
        return null;
    }
}
