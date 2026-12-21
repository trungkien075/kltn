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
@Table(name = "muc_xep_loai")
@Getter @Setter @NoArgsConstructor
public class MucXepLoai {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_muc")
    private Integer maMuc;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_ky")
    private KyDanhGia ky;
    @Column(name = "ma_loai", nullable = false, length = 5)
    private String maLoai;
    @Column(name = "ten_loai", nullable = false, length = 20)
    private String tenLoai;
    @Column(name = "diem_tu", nullable = false, precision = 5, scale = 2)
    private BigDecimal diemTu;
    @Column(name = "diem_den", nullable = false, precision = 5, scale = 2)
    private BigDecimal diemDen;
}
