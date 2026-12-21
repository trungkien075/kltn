package DAO;

import entity.BoKpi;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;

public class BoKpiDao extends GenericDao<BoKpi> {
    public BoKpiDao(EntityManager em) { super(em, BoKpi.class); }

    public BoKpi findByKyAndNhanVien(Integer kyId, Integer nvId) {
        return first(em.createQuery("select b from BoKpi b where b.ky.maKy = :k and b.nhanVien.maNhanVien = :n", BoKpi.class)
                .setParameter("k", kyId).setParameter("n", nvId).getResultList());
    }

    public boolean existsByNhanVien(Integer nvId) {
        Long n = em.createQuery("select count(b) from BoKpi b where b.nhanVien.maNhanVien = :n", Long.class)
                .setParameter("n", nvId).getSingleResult();
        return n > 0;
    }

    /** Bộ KPI đã giao gần nhất của nhân viên ở kỳ bắt đầu trước ngày `before`. */
    public BoKpi findLatestAssignedBefore(Integer nvId, LocalDate before) {
        return first(em.createQuery("select b from BoKpi b where b.nhanVien.maNhanVien = :n and b.trangThai = entity.TrangThaiBoKpi.DA_GIAO and b.ky.ngayBatDau < :d order by b.ky.ngayBatDau desc", BoKpi.class)
                .setParameter("n", nvId).setParameter("d", before).setMaxResults(1).getResultList());
    }
}
