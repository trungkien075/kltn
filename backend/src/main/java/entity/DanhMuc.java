package entity;

/** Giao diện chung cho PhongBan và ViTri (danh mục có mã, tên, mô tả, trạng thái). */
public interface DanhMuc {
    Integer getId();
    String getMa();
    void setMa(String ma);
    String getTen();
    void setTen(String ten);
    String getMoTa();
    void setMoTa(String moTa);
    boolean isHoatDong();
    void setHoatDong(boolean hoatDong);
}
