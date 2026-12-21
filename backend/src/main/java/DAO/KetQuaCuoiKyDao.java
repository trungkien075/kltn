package DAO;

import entity.KetQuaCuoiKy;
import entity.TrangThaiKetQua;
import jakarta.persistence.EntityManager;

import java.util.List;

public class KetQuaCuoiKyDao extends GenericDao<KetQuaCuoiKy> {
    public KetQuaCuoiKyDao(EntityManager em) { super(em, KetQuaCuoiKy.class); }

    public KetQuaCuoiKy findByBanGhi(Integer banGhiId) {
        return first(em.createQuery("select k from KetQuaCuoiKy k where k.banGhi.maBanGhi = :b", KetQuaCuoiKy.class)
                .setParameter("b", banGhiId).getResultList());
    }

    public List<KetQuaCuoiKy> findByKy(Integer kyId, TrangThaiKetQua st) {
        return em.createQuery("select k from KetQuaCuoiKy k where k.banGhi.ky.maKy = :ky and k.trangThai = :st", KetQuaCuoiKy.class)
                .setParameter("ky", kyId).setParameter("st", st).getResultList();
    }
}
