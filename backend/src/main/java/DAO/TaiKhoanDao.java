package DAO;

import entity.TaiKhoan;
import jakarta.persistence.EntityManager;

import java.util.List;

public class TaiKhoanDao extends GenericDao<TaiKhoan> {
    public TaiKhoanDao(EntityManager em) { super(em, TaiKhoan.class); }

    public TaiKhoan findByUsername(String u) {
        return first(em.createQuery("select a from TaiKhoan a where a.tenDangNhap = :u", TaiKhoan.class)
                .setParameter("u", u).getResultList());
    }

    public TaiKhoan findByNhanVien(Integer id) {
        return first(em.createQuery("select a from TaiKhoan a where a.nhanVien.maNhanVien = :id", TaiKhoan.class)
                .setParameter("id", id).getResultList());
    }

    public List<TaiKhoan> findAllOrdered() {
        return em.createQuery("select a from TaiKhoan a order by a.maTaiKhoan", TaiKhoan.class).getResultList();
    }

    public long countLocked() {
        return em.createQuery("select count(a) from TaiKhoan a where a.trangThai = entity.TrangThaiTaiKhoan.BI_KHOA", Long.class)
                .getSingleResult();
    }

    public List<TaiKhoan> findByRole(entity.VaiTro role) {
        return em.createQuery("select a from TaiKhoan a where a.vaiTro = :r", TaiKhoan.class)
                .setParameter("r", role).getResultList();
    }
}
