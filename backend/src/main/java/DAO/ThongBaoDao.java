package DAO;

import entity.LoaiThongBao;
import entity.ThongBao;
import jakarta.persistence.EntityManager;

import java.time.LocalDateTime;
import java.util.List;

public class ThongBaoDao extends GenericDao<ThongBao> {
    public ThongBaoDao(EntityManager em) { super(em, ThongBao.class); }

    public List<ThongBao> findByNhanVien(Integer id, int max) {
        return em.createQuery("select t from ThongBao t where t.nhanVien.maNhanVien = :id order by t.thoiDiemTao desc, t.maThongBao desc", ThongBao.class)
                .setParameter("id", id).setMaxResults(max).getResultList();
    }

    public long countUnread(Integer id) {
        return em.createQuery("select count(t) from ThongBao t where t.nhanVien.maNhanVien = :id and t.daDoc = false", Long.class)
                .setParameter("id", id).getSingleResult();
    }

    public void markAllRead(Integer id) {
        em.createQuery("update ThongBao t set t.daDoc = true where t.nhanVien.maNhanVien = :id and t.daDoc = false")
                .setParameter("id", id).executeUpdate();
    }

    public boolean existsSince(Integer id, LoaiThongBao loai, LocalDateTime since) {
        Long n = em.createQuery("select count(t) from ThongBao t where t.nhanVien.maNhanVien = :id and t.loai = :l and t.thoiDiemTao >= :s", Long.class)
                .setParameter("id", id).setParameter("l", loai).setParameter("s", since).getSingleResult();
        return n > 0;
    }
}
