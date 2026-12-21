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
@Table(name = "ban_ghi_cap_nhat")
@Getter @Setter @NoArgsConstructor
public class BanGhiCapNhat {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_cap_nhat")
    private Integer maCapNhat;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_chi_tieu_giao")
    private ChiTieuDuocGiao chiTieu;
    @Column(name = "gia_tri", nullable = false, precision = 12, scale = 2)
    private BigDecimal giaTri;
    @Column(name = "ghi_chu", length = 500)
    private String ghiChu;
    @Column(name = "lien_ket_minh_chung", length = 255)
    private String lienKetMinhChung;
    @Column(name = "ngay_cap_nhat", nullable = false)
    private LocalDate ngayCapNhat;
    @Column(name = "thoi_diem_cap_nhat", nullable = false)
    private LocalDateTime thoiDiemCapNhat;
}
