package DAO;

import entity.NhanVien;
import jakarta.persistence.EntityManager;

import java.util.List;

public class NhanVienDao extends GenericDao<NhanVien> {
    public NhanVienDao(EntityManager em) { super(em, NhanVien.class); }

    public List<NhanVien> findAllOrdered() {
        return em.createQuery("select e from NhanVien e order by e.ma", NhanVien.class).getResultList();
    }

    /** Nhân viên có người quản lý trực tiếp (mọi người ngoại trừ Ban lãnh đạo). */
    public List<NhanVien> findWithManager() {
        return em.createQuery("select e from NhanVien e where e.quanLyTrucTiep is not null order by e.ma", NhanVien.class)
                .getResultList();
    }

    public List<NhanVien> findSubordinates(Integer managerId) {
        return em.createQuery("select e from NhanVien e where e.quanLyTrucTiep.maNhanVien = :id order by e.ma", NhanVien.class)
                .setParameter("id", managerId).getResultList();
    }

    public NhanVien findByMa(String ma) {
        return first(em.createQuery("select e from NhanVien e where e.ma = :v", NhanVien.class)
                .setParameter("v", ma).getResultList());
    }

    public NhanVien findByEmail(String email) {
        return first(em.createQuery("select e from NhanVien e where lower(e.email) = :v", NhanVien.class)
                .setParameter("v", email.toLowerCase()).getResultList());
    }

    public long countByPhongBan(Integer id) {
        return em.createQuery("select count(e) from NhanVien e where e.phongBan.maPhongBan = :id", Long.class)
                .setParameter("id", id).getSingleResult();
    }

    public long countByViTri(Integer id) {
        return em.createQuery("select count(e) from NhanVien e where e.viTri.maViTri = :id", Long.class)
                .setParameter("id", id).getSingleResult();
    }

    public long countByQuanLy(Integer id) {
        return em.createQuery("select count(e) from NhanVien e where e.quanLyTrucTiep.maNhanVien = :id", Long.class)
                .setParameter("id", id).getSingleResult();
    }

    public long countActiveSubordinates(Integer id) {
        return em.createQuery("select count(e) from NhanVien e where e.quanLyTrucTiep.maNhanVien = :id and e.trangThai = entity.TrangThaiNhanVien.HOAT_DONG", Long.class)
                .setParameter("id", id).getSingleResult();
    }
}
