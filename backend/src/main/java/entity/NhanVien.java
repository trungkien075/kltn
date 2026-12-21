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
@Table(name = "nhan_vien")
@Getter @Setter @NoArgsConstructor
public class NhanVien {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_nhan_vien")
    private Integer maNhanVien;
    @Column(name = "ma", nullable = false, unique = true, length = 20)
    private String ma;
    @Column(name = "ho_ten", nullable = false, length = 100)
    private String hoTen;
    @Column(name = "email", nullable = false, unique = true, length = 100)
    private String email;
    @Enumerated(EnumType.STRING)
    @Column(name = "trang_thai", nullable = false, length = 20)
    private TrangThaiNhanVien trangThai = TrangThaiNhanVien.HOAT_DONG;
    @Column(name = "quan_ly_la_ban_lanh_dao", nullable = false)
    private boolean quanLyLaBanLanhDao;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_phong_ban")
    private PhongBan phongBan;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_vi_tri")
    private ViTri viTri;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ma_quan_ly_truc_tiep")
    private NhanVien quanLyTrucTiep;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ma_quan_ly_ke_tiep")
    private NhanVien quanLyKeTiep;

    public boolean dangHoatDong() { return trangThai == TrangThaiNhanVien.HOAT_DONG; }
}
