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
@Table(name = "bo_kpi")
@PrimaryKeyJoinColumn(name = "ma_bo")
@Getter @Setter @NoArgsConstructor
public class BoKpi extends BoChiTieu {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_ky")
    private KyDanhGia ky;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_nhan_vien")
    private NhanVien nhanVien;
    @Enumerated(EnumType.STRING)
    @Column(name = "trang_thai", nullable = false, length = 20)
    private TrangThaiBoKpi trangThai = TrangThaiBoKpi.NHAP;
}
