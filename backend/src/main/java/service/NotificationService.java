package service;

import config.Json;
import entity.*;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Thông báo trong hệ thống (BR12) và tác vụ nhắc việc trước hạn. */
public class NotificationService extends BaseService {
    public NotificationService(EntityManager em) { super(em); }

    public Map<String, Object> list(AuthUser u) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (ThongBao t : thongBaoDao.findByNhanVien(u.employeeId(), 50)) items.add(Views.notice(t));
        return Json.obj("items", items, "unread", thongBaoDao.countUnread(u.employeeId()));
    }

    public void readAll(AuthUser u) { thongBaoDao.markAllRead(u.employeeId()); }

    /** Gọi định kỳ: nhắc nhân viên chưa cập nhật đủ trước hạn cập nhật, nhắc người đánh giá trước hạn đánh giá. */
    public int nhacViecTruocHan() {
        int sent = 0;
        LocalDate today = today();
        var startOfDay = today.atStartOfDay();
        for (KyDanhGia p : kyDao.findAllDesc()) {
            if (p.getTrangThai() == TrangThaiKy.DANG_THUC_HIEN && inWindow(today, p.getHanCapNhat(), p.getSoNgayNhacTruoc())) {
                for (BanGhiGiaoKpi r : giaoDao.findByKy(p.getMaKy())) {
                    boolean missing = r.getChiTieus().stream().anyMatch(c -> c.getCapNhats().isEmpty());
                    NhanVien e = r.getNhanVien();
                    if (missing && !thongBaoDao.existsSince(e.getMaNhanVien(), LoaiThongBao.NHAC_CAP_NHAT, startOfDay)) {
                        long d = ChronoUnit.DAYS.between(today, p.getHanCapNhat());
                        pushNotice(e, LoaiThongBao.NHAC_CAP_NHAT, "Sắp đến hạn cập nhật kết quả KPI kỳ " + p.getTenKy() + " (còn " + d + " ngày)");
                        sent++;
                    }
                }
            }
            if (p.getTrangThai() == TrangThaiKy.DANG_DANH_GIA && inWindow(today, p.getHanDanhGia(), p.getSoNgayNhacTruoc())) {
                for (BanGhiGiaoKpi r : giaoDao.findByKy(p.getMaKy())) {
                    NhanVien mgr = r.getNguoiGiao();
                    if ("done".equals(groupState(r, NhomKpi.CHUYEN_MON))) continue;
                    if (!thongBaoDao.existsSince(mgr.getMaNhanVien(), LoaiThongBao.NHAC_DANH_GIA, startOfDay)) {
                        pushNotice(mgr, LoaiThongBao.NHAC_DANH_GIA, "Sắp đến hạn đánh giá KPI kỳ " + p.getTenKy() + " – còn nhân viên chưa được đánh giá");
                        sent++;
                    }
                }
                for (TaiKhoan a : taiKhoanDao.findByRole(VaiTro.BO_PHAN_NHAN_SU)) {
                    boolean pending = giaoDao.findByKy(p.getMaKy()).stream().anyMatch(r -> !"done".equals(groupState(r, NhomKpi.NHAN_SU)));
                    if (pending && !thongBaoDao.existsSince(a.getNhanVien().getMaNhanVien(), LoaiThongBao.NHAC_DANH_GIA, startOfDay)) {
                        pushNotice(a.getNhanVien(), LoaiThongBao.NHAC_DANH_GIA, "Còn nhân viên chưa được đánh giá nhóm nhân sự kỳ " + p.getTenKy());
                        sent++;
                    }
                }
            }
        }
        return sent;
    }

    private static boolean inWindow(LocalDate today, LocalDate deadline, int daysBefore) {
        return !today.isAfter(deadline) && !today.isBefore(deadline.minusDays(daysBefore));
    }
}
