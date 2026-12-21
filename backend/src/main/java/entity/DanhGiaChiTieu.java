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
@Table(name = "danh_gia_chi_tieu")
@Getter @Setter @NoArgsConstructor
public class DanhGiaChiTieu {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_danh_gia")
    private Integer maDanhGia;
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_chi_tieu_giao", unique = true)
    private ChiTieuDuocGiao chiTieu;
    @Column(name = "gia_tri_xac_nhan", precision = 12, scale = 2)
    private BigDecimal giaTriXacNhan;
    @Column(name = "da_dieu_chinh", nullable = false)
    private boolean daDieuChinh;
    @Column(name = "nhan_xet", length = 500)
    private String nhanXet;
    @Column(name = "diem")
    private Integer diem;
    @Column(name = "diem_co_trong_so", precision = 6, scale = 3)
    private BigDecimal diemCoTrongSo;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_nguoi_danh_gia")
    private NhanVien nguoiDanhGia;
    @Column(name = "thoi_diem_danh_gia", nullable = false)
    private LocalDateTime thoiDiemDanhGia;
    @Column(name = "da_hoan_tat", nullable = false)
    private boolean daHoanTat;
}
