package DAO;

import entity.MauKpi;
import jakarta.persistence.EntityManager;

public class MauKpiDao extends GenericDao<MauKpi> {
    public MauKpiDao(EntityManager em) { super(em, MauKpi.class); }

    public MauKpi findByViTri(Integer viTriId) {
        return first(em.createQuery("select m from MauKpi m where m.viTri.maViTri = :v order by m.maBo", MauKpi.class)
                .setParameter("v", viTriId).setMaxResults(1).getResultList());
    }
}
