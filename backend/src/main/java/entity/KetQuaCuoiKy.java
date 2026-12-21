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
@Table(name = "ket_qua_cuoi_ky")
@Getter @Setter @NoArgsConstructor
public class KetQuaCuoiKy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_ket_qua")
    private Integer maKetQua;
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_ban_ghi", unique = true)
    private BanGhiGiaoKpi banGhi;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ma_muc_xep_loai")
    private MucXepLoai mucXepLoai;
    @Column(name = "tong_diem", precision = 5, scale = 2)
    private BigDecimal tongDiem;
    @Column(name = "thoi_diem_tinh", nullable = false)
    private LocalDateTime thoiDiemTinh;
    @Enumerated(EnumType.STRING)
    @Column(name = "trang_thai", nullable = false, length = 20)
    private TrangThaiKetQua trangThai;
}
