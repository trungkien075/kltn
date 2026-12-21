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
@Table(name = "thong_bao")
@Getter @Setter @NoArgsConstructor
public class ThongBao {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_thong_bao")
    private Integer maThongBao;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_nhan_vien")
    private NhanVien nhanVien;
    @Enumerated(EnumType.STRING)
    @Column(name = "loai", nullable = false, length = 20)
    private LoaiThongBao loai;
    @Column(name = "noi_dung", nullable = false, length = 500)
    private String noiDung;
    @Column(name = "thoi_diem_tao", nullable = false)
    private LocalDateTime thoiDiemTao;
    @Column(name = "da_doc", nullable = false)
    private boolean daDoc;
}
