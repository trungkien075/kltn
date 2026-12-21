package DAO;

import entity.ViTri;
import jakarta.persistence.EntityManager;

import java.util.List;

public class ViTriDao extends GenericDao<ViTri> {
    public ViTriDao(EntityManager em) { super(em, ViTri.class); }

    public List<ViTri> findAllOrdered() {
        return em.createQuery("select v from ViTri v order by v.maViTri", ViTri.class).getResultList();
    }

    public ViTri findByMa(String ma) {
        return first(em.createQuery("select v from ViTri v where v.ma = :ma", ViTri.class)
                .setParameter("ma", ma).getResultList());
    }
}
