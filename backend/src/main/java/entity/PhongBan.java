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
@Table(name = "phong_ban")
@Getter @Setter @NoArgsConstructor
public class PhongBan implements DanhMuc {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ma_phong_ban")
    private Integer maPhongBan;
    @Column(name = "ma", nullable = false, unique = true, length = 20)
    private String ma;
    @Column(name = "ten", nullable = false, length = 100)
    private String ten;
    @Column(name = "mo_ta", length = 500)
    private String moTa;
    @Column(name = "hoat_dong", nullable = false)
    private boolean hoatDong = true;

    @Override public Integer getId() { return maPhongBan; }
}
