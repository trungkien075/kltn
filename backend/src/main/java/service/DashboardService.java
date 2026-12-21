package service;

import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Trang chủ: thống kê theo vai trò + thông báo gần đây. */
public class DashboardService extends BaseService {
    public DashboardService(EntityManager em) { super(em); }

    private static Map<String, Object> stat(String label, Object value) { return Json.obj("label", label, "value", value); }

    public Map<String, Object> get(AuthUser u) {
        KyDanhGia p = currentPeriod();
        if (p == null) throw ApiException.notFound("Chưa có kỳ đánh giá.");
        List<Map<String, Object>> stats = new ArrayList<>();

        if (u.role() == VaiTro.NHAN_VIEN) {
            BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), u.employeeId());
            List<ChiTieuDuocGiao> inds = r == null ? List.of() : r.getChiTieus();
            long updated = inds.stream().filter(c -> !c.getCapNhats().isEmpty()).count();
            long risk = inds.stream().filter(c -> "risk".equals(KpiRules.statusOf(c))).count();
            long days = ChronoUnit.DAYS.between(today(), p.getHanCapNhat());
            stats.add(stat("Chỉ tiêu được giao", inds.size()));
            stats.add(stat("Đã cập nhật kết quả", updated + "/" + inds.size()));
            stats.add(stat("Chỉ tiêu có nguy cơ không đạt", risk));
            stats.add(stat("Số ngày đến hạn cập nhật", days >= 0 ? (Object) days : "Quá hạn"));
        } else if (u.role() == VaiTro.BO_PHAN_NHAN_SU) {
            long active = nhanVienDao.findAllOrdered().stream().filter(NhanVien::dangHoatDong).count();
            long assigned = giaoDao.findByKy(p.getMaKy()).size();
            long depts = phongBanDao.findAllOrdered().stream().filter(PhongBan::isHoatDong).count();
            stats.add(stat("Nhân viên đang hoạt động", active));
            stats.add(stat("Đã giao KPI kỳ " + p.getTenKy(), assigned + "/" + active));
            stats.add(stat("Phòng ban", depts));
            stats.add(stat("Tài khoản bị khóa", taiKhoanDao.countLocked()));
        } else {
            List<NhanVien> subs = subordinates(u);
            int assigned = 0, risk = 0, waiting = 0;
            for (NhanVien e : subs) {
                BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
                if (r == null) continue;
                assigned++;
                for (ChiTieuDuocGiao c : r.getChiTieus()) if ("risk".equals(KpiRules.statusOf(c))) risk++;
                if (p.getTrangThai() == TrangThaiKy.DANG_DANH_GIA && !"done".equals(groupState(r, NhomKpi.CHUYEN_MON))) waiting++;
            }
            stats.add(stat("Nhân viên dưới quyền", subs.size()));
            stats.add(stat("Đã giao KPI", assigned + "/" + subs.size()));
            stats.add(stat("Chỉ tiêu có nguy cơ không đạt", risk));
            stats.add(stat("Chờ đánh giá", waiting));
        }
        List<Map<String, Object>> notes = new ArrayList<>();
        for (ThongBao t : thongBaoDao.findByNhanVien(u.employeeId(), 5)) notes.add(Views.notice(t));
        return Json.obj("period", Views.period(p), "stats", stats, "notifications", notes);
    }
}
