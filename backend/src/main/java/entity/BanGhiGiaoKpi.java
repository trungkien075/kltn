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
@Table(name = "ban_ghi_giao_kpi")
@Getter @Setter @NoArgsConstructor
public class BanGhiGiaoKpi {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_ban_ghi")
    private Integer maBanGhi;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_ky")
    private KyDanhGia ky;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_nhan_vien")
    private NhanVien nhanVien;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_nguoi_giao")
    private NhanVien nguoiGiao;
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_bo_kpi", unique = true)
    private BoKpi boKpi;
    @Column(name = "thoi_diem_giao", nullable = false)
    private LocalDateTime thoiDiemGiao;
    @Column(name = "thoi_diem_nop")
    private LocalDateTime thoiDiemNop;
    @OneToMany(mappedBy = "banGhi", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("maChiTieuGiao ASC")
    private List<ChiTieuDuocGiao> chiTieus = new ArrayList<>();
}