package DAO;

import entity.KyDanhGia;
import jakarta.persistence.EntityManager;

import java.util.List;

public class KyDanhGiaDao extends GenericDao<KyDanhGia> {
    public KyDanhGiaDao(EntityManager em) { super(em, KyDanhGia.class); }

    public List<KyDanhGia> findAllDesc() {
        return em.createQuery("select k from KyDanhGia k order by k.ngayBatDau desc", KyDanhGia.class).getResultList();
    }

    public KyDanhGia findByTen(String ten) {
        return first(em.createQuery("select k from KyDanhGia k where lower(k.tenKy) = :t", KyDanhGia.class)
                .setParameter("t", ten.toLowerCase()).getResultList());
    }
}
