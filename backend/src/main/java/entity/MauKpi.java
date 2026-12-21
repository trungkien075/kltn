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
@Table(name = "mau_kpi")
@PrimaryKeyJoinColumn(name = "ma_bo")
@Getter @Setter @NoArgsConstructor
public class MauKpi extends BoChiTieu {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ma_vi_tri")
    private ViTri viTri;
    @Column(name = "ten_mau", nullable = false, length = 100)
    private String tenMau;
}
