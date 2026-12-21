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
@Table(name = "muc_danh_gia_duoc_giao")
@Getter @Setter @NoArgsConstructor
public class MucDanhGiaDuocGiao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_muc")
    private Integer maMuc;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_chi_tieu_giao")
    private ChiTieuDuocGiao chiTieu;
    @Column(name = "gia_tri_tu", precision = 12, scale = 2)
    private BigDecimal giaTriTu;
    @Column(name = "gia_tri_den", precision = 12, scale = 2)
    private BigDecimal giaTriDen;
    @Column(name = "diem", nullable = false)
    private Integer diem;
}
