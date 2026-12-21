package service;

import DAO.*;
import config.AppConfig;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Lớp cơ sở của mọi service: giữ EntityManager của request (giao dịch do BaseServlet quản lý) và các DAO. */
public abstract class BaseService {
    protected final EntityManager em;
    protected final PhongBanDao phongBanDao;
    protected final ViTriDao viTriDao;
    protected final NhanVienDao nhanVienDao;
    protected final TaiKhoanDao taiKhoanDao;
    protected final ThongBaoDao thongBaoDao;
    protected final KyDanhGiaDao kyDao;
    protected final BoKpiDao boKpiDao;
    protected final MauKpiDao mauKpiDao;
    protected final BanGhiGiaoKpiDao giaoDao;
    protected final KetQuaCuoiKyDao ketQuaDao;
    protected final GenericDao<ChiTieuKpi> chiTieuDao;
    protected final GenericDao<ChiTieuDuocGiao> chiTieuGiaoDao;

    protected BaseService(EntityManager em) {
        this.em = em;
        this.phongBanDao = new PhongBanDao(em);
        this.viTriDao = new ViTriDao(em);
        this.nhanVienDao = new NhanVienDao(em);
        this.taiKhoanDao = new TaiKhoanDao(em);
        this.thongBaoDao = new ThongBaoDao(em);
        this.kyDao = new KyDanhGiaDao(em);
        this.boKpiDao = new BoKpiDao(em);
        this.mauKpiDao = new MauKpiDao(em);
        this.giaoDao = new BanGhiGiaoKpiDao(em);
        this.ketQuaDao = new KetQuaCuoiKyDao(em);
        this.chiTieuDao = new GenericDao<>(em, ChiTieuKpi.class);
        this.chiTieuGiaoDao = new GenericDao<>(em, ChiTieuDuocGiao.class);
    }

    /* ---------- tiện ích chung ---------- */
    protected LocalDate today() { return LocalDate.now(AppConfig.ZONE); }

    protected static Integer parseId(String s) {
        try { return Integer.valueOf(s); } catch (Exception e) { throw ApiException.notFound("Không tìm thấy bản ghi."); }
    }

    protected static Integer parseIdOrNull(String s) {
        if (s == null || s.isBlank()) return null;
        try { return Integer.valueOf(s.trim()); } catch (NumberFormatException e) { return null; }
    }

    protected static String lower(String s) { return s == null ? "" : s.toLowerCase(); }

    protected void requireRole(AuthUser u, VaiTro... roles) {
        if (u == null) throw ApiException.unauthorized("Chưa đăng nhập.");
        for (VaiTro r : roles) if (u.role() == r) return;
        throw ApiException.forbidden("Bạn không có quyền thực hiện thao tác này.");
    }

    protected NhanVien employee(Integer id) {
        NhanVien e = nhanVienDao.find(id);
        if (e == null) throw ApiException.notFound("Không tìm thấy nhân viên.");
        return e;
    }

    protected KyDanhGia period(String id) {
        KyDanhGia p = kyDao.find(parseId(id));
        if (p == null) throw ApiException.notFound("Không tìm thấy kỳ đánh giá.");
        return p;
    }

    protected KyDanhGia periodOrCurrent(String id) {
        if (id != null && !id.isBlank()) return period(id);
        KyDanhGia p = currentPeriod();
        if (p == null) throw ApiException.notFound("Chưa có kỳ đánh giá.");
        return p;
    }

    /** Kỳ hiện tại: đang thực hiện > đang đánh giá > kỳ chuẩn bị sớm nhất > kỳ mới nhất. */
    protected KyDanhGia currentPeriod() {
        List<KyDanhGia> all = kyDao.findAllDesc();
        for (KyDanhGia k : all) if (k.getTrangThai() == TrangThaiKy.DANG_THUC_HIEN) return k;
        for (KyDanhGia k : all) if (k.getTrangThai() == TrangThaiKy.DANG_DANH_GIA) return k;
        KyDanhGia best = null;
        for (KyDanhGia k : all) {
            if (k.getTrangThai() == TrangThaiKy.CHUAN_BI && (best == null || k.getNgayBatDau().isBefore(best.getNgayBatDau()))) best = k;
        }
        return best != null ? best : all.isEmpty() ? null : all.get(0);
    }

    /* ---------- phạm vi dưới quyền (BR05) ---------- */
    protected List<NhanVien> subordinates(AuthUser u) { return nhanVienDao.findSubordinates(u.employeeId()); }

    /** Bộ phận nhân sự thao tác toàn tổ chức; vai trò khác chỉ trong phạm vi trực tiếp dưới quyền. */
    protected boolean inScope(AuthUser u, NhanVien target) {
        if (u.role() == VaiTro.BO_PHAN_NHAN_SU) return true;
        NhanVien m = target.getQuanLyTrucTiep();
        return m != null && m.getMaNhanVien().equals(u.employeeId());
    }

    protected List<NhanVien> scopeEmployees(AuthUser u, boolean onlyWithManager) {
        if (u.role() == VaiTro.BO_PHAN_NHAN_SU) return onlyWithManager ? nhanVienDao.findWithManager() : nhanVienDao.findAllOrdered();
        return subordinates(u);
    }

    /* ---------- thông báo (BR12) ---------- */
    protected void pushNotice(NhanVien to, LoaiThongBao loai, String text) {
        ThongBao t = new ThongBao();
        t.setNhanVien(to);
        t.setLoai(loai);
        t.setNoiDung(text.length() > 500 ? text.substring(0, 500) : text);
        t.setThoiDiemTao(LocalDateTime.now());
        thongBaoDao.persist(t);
    }

    /* ---------- trạng thái đánh giá theo nhóm (BR07) ---------- */
    /** todo | draft | done. Nhóm không có chỉ tiêu được coi là done. */
    protected String groupState(BanGhiGiaoKpi r, NhomKpi g) {
        boolean has = false, any = false, all = true;
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            if (c.getNhom() != g) continue;
            has = true;
            DanhGiaChiTieu d = c.getDanhGia();
            if (d == null) { all = false; continue; }
            any = true;
            if (!d.isDaHoanTat()) all = false;
        }
        if (!has || all) return "done";
        return any ? "draft" : "todo";
    }

    /** Trạng thái hiển thị cho người đánh giá nhóm g: todo | doing | waiting | done. */
    protected String evalStatusFor(BanGhiGiaoKpi r, NhomKpi g) {
        String mine = groupState(r, g);
        String other = groupState(r, g == NhomKpi.CHUYEN_MON ? NhomKpi.NHAN_SU : NhomKpi.CHUYEN_MON);
        if ("done".equals(mine) && "done".equals(other)) return "done";
        if ("done".equals(mine)) return "waiting";
        if ("draft".equals(mine)) return "doing";
        return "todo";
    }

    protected static <T> List<T> sorted(List<T> l, Comparator<T> c) {
        List<T> x = new ArrayList<>(l);
        x.sort(c);
        return x;
    }
}
