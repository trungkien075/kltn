package DAO;

import entity.BanGhiGiaoKpi;
import jakarta.persistence.EntityManager;

import java.util.List;

public class BanGhiGiaoKpiDao extends GenericDao<BanGhiGiaoKpi> {
    public BanGhiGiaoKpiDao(EntityManager em) { super(em, BanGhiGiaoKpi.class); }

    public BanGhiGiaoKpi findByKyAndNhanVien(Integer kyId, Integer nvId) {
        return first(em.createQuery("select r from BanGhiGiaoKpi r where r.ky.maKy = :k and r.nhanVien.maNhanVien = :n", BanGhiGiaoKpi.class)
                .setParameter("k", kyId).setParameter("n", nvId).getResultList());
    }

    public List<BanGhiGiaoKpi> findByKy(Integer kyId) {
        return em.createQuery("select r from BanGhiGiaoKpi r where r.ky.maKy = :k order by r.maBanGhi", BanGhiGiaoKpi.class)
                .setParameter("k", kyId).getResultList();
    }

    public boolean existsByNhanVien(Integer nvId) {
        Long n = em.createQuery("select count(r) from BanGhiGiaoKpi r where r.nhanVien.maNhanVien = :n", Long.class)
                .setParameter("n", nvId).getSingleResult();
        return n > 0;
    }
}
