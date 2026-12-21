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

/** Lớp trừu tượng: tập chỉ tiêu có trọng số, là lớp cha của MauKpi và BoKpi (kế thừa JOINED). */
@Entity
@Table(name = "bo_chi_tieu")
@Inheritance(strategy = InheritanceType.JOINED)
@Getter @Setter @NoArgsConstructor
public abstract class BoChiTieu {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_bo")
    private Integer maBo;
    @OneToMany(mappedBy = "bo", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("maChiTieu ASC")
    private List<ChiTieuKpi> chiTieus = new ArrayList<>();
}
