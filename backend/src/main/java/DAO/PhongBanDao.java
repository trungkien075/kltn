package DAO;

import entity.PhongBan;
import jakarta.persistence.EntityManager;

import java.util.List;

public class PhongBanDao extends GenericDao<PhongBan> {
    public PhongBanDao(EntityManager em) { super(em, PhongBan.class); }

    public List<PhongBan> findAllOrdered() {
        return em.createQuery("select d from PhongBan d order by d.maPhongBan", PhongBan.class).getResultList();
    }

    public PhongBan findByMa(String ma) {
        return first(em.createQuery("select d from PhongBan d where d.ma = :ma", PhongBan.class)
                .setParameter("ma", ma).getResultList());
    }
}
