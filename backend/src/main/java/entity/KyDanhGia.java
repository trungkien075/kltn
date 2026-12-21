package entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ky_danh_gia")
@Getter @Setter @NoArgsConstructor
public class KyDanhGia {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_ky")
    private Integer maKy;
    @Column(name = "ten_ky", nullable = false, length = 100)
    private String tenKy;
    @Enumerated(EnumType.STRING)
    @Column(name = "loai_ky", nullable = false, length = 10)
    private LoaiKy loaiKy = LoaiKy.QUY;
    @Column(name = "ngay_bat_dau", nullable = false)
    private LocalDate ngayBatDau;
    @Column(name = "ngay_ket_thuc", nullable = false)
    private LocalDate ngayKetThuc;
    @Column(name = "han_cap_nhat", nullable = false)
    private LocalDate hanCapNhat;
    @Column(name = "han_danh_gia", nullable = false)
    private LocalDate hanDanhGia;
    @Column(name = "ty_trong_nhom_nhan_su", nullable = false, precision = 5, scale = 2)
    private BigDecimal tyTrongNhomNhanSu;
    @Column(name = "so_ngay_nhac_truoc", nullable = false)
    private int soNgayNhacTruoc = 3;
    @Enumerated(EnumType.STRING)
    @Column(name = "trang_thai", nullable = false, length = 20)
    private TrangThaiKy trangThai = TrangThaiKy.CHUAN_BI;
    @OneToMany(mappedBy = "ky", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("diemTu DESC")
    private List<MucXepLoai> mucXepLoais = new ArrayList<>();
}
