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
@Table(name = "chi_tieu_duoc_giao")
@Getter @Setter @NoArgsConstructor
public class ChiTieuDuocGiao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_chi_tieu_giao")
    private Integer maChiTieuGiao;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_ban_ghi")
    private BanGhiGiaoKpi banGhi;
    @Column(name = "ten", nullable = false, length = 200)
    private String ten;
    @Column(name = "mo_ta", length = 500)
    private String moTa;
    @Column(name = "don_vi_do", nullable = false, length = 30)
    private String donViDo;
    @Enumerated(EnumType.STRING)
    @Column(name = "nhom", nullable = false, length = 20)
    private NhomKpi nhom;
    @Column(name = "trong_so", nullable = false, precision = 5, scale = 2)
    private BigDecimal trongSo;
    @Column(name = "muc_tieu", nullable = false, precision = 12, scale = 2)
    private BigDecimal mucTieu;
    @Enumerated(EnumType.STRING)
    @Column(name = "huong_danh_gia", nullable = false, length = 20)
    private HuongDanhGia huongDanhGia;
    @OneToMany(mappedBy = "chiTieu", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("diem ASC")
    private List<MucDanhGiaDuocGiao> mucs = new ArrayList<>();
    @OneToMany(mappedBy = "chiTieu", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("maCapNhat ASC")
    private List<BanGhiCapNhat> capNhats = new ArrayList<>();
    @OneToOne(mappedBy = "chiTieu", cascade = CascadeType.ALL, orphanRemoval = true)
    private DanhGiaChiTieu danhGia;
}
