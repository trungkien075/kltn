package service;

import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** UC05 – Theo dõi tiến độ KPI của nhân viên trong kỳ. */
public class ProgressService extends BaseService {
    public ProgressService(EntityManager em) { super(em); }

    private Map<String, Object> summary(BanGhiGiaoKpi r) {
        int updated = 0;
        LocalDate last = null;
        boolean risk = false;
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            BanGhiCapNhat l = KpiRules.latest(c);
            if (l == null) continue;
            updated++;
            if (last == null || l.getNgayCapNhat().isAfter(last)) last = l.getNgayCapNhat();
            if ("risk".equals(KpiRules.statusOf(c))) risk = true;
        }
        boolean submitted = r.getThoiDiemNop() != null;
        return Json.obj("updated", updated, "total", r.getChiTieus().size(),
                "lastUpdate", last == null ? null : last.toString(),
                "status", updated == 0 ? "none" : risk ? "risk" : "doing",
                "submitted", submitted,
                "submittedAt", submitted ? r.getThoiDiemNop().toLocalDate().toString() : null);
    }

    public Map<String, Object> list(AuthUser u, String periodId, String q, String deptId, String status) {
        return list(u, periodId, q, deptId, status, null);
    }

    public Map<String, Object> list(AuthUser u, String periodId, String q, String deptId, String status, String submitted) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = periodOrCurrent(periodId);
        String term = lower(q).trim();
        List rows = new ArrayList<>();
        for (NhanVien e : scopeEmployees(u, false)) {
            BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
            if (r == null) continue;
            if (!term.isEmpty() && !lower(e.getHoTen()).contains(term)) continue;
            if (deptId != null && !deptId.isBlank() && !deptId.equals(Views.id(e.getPhongBan().getMaPhongBan()))) continue;
            boolean isSubmitted = r.getThoiDiemNop() != null;
            if ("yes".equals(submitted) && !isSubmitted) continue;
            if ("no".equals(submitted) && isSubmitted) continue;
            Map<String, Object> row = Json.obj("employeeId", Views.id(e.getMaNhanVien()), "name", e.getHoTen(),
                    "deptId", Views.id(e.getPhongBan().getMaPhongBan()), "deptName", e.getPhongBan().getTen(),
                    "positionName", e.getViTri().getTen());
            row.putAll(summary(r));
            if (status != null && !status.isBlank() && !status.equals(row.get("status"))) continue;
            rows.add(row);
        }
        return Json.obj("period", Views.period(p), "items", rows);
    }

    public Map<String, Object> detail(AuthUser u, String employeeId, String periodId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        NhanVien e = employee(parseId(employeeId));
        if (!inScope(u, e)) throw ApiException.forbidden("Nhân viên ngoài phạm vi quản lý.");
        KyDanhGia p = periodOrCurrent(periodId);
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
        if (r == null) throw ApiException.notFound("Nhân viên chưa được giao KPI trong kỳ.");
        List inds = new ArrayList<>();
        for (ChiTieuDuocGiao c : r.getChiTieus()) inds.add(Views.assignedInd(c));
        boolean submitted = r.getThoiDiemNop() != null;
        return Json.obj("period", Views.period(p), "employee", Views.empInfo(e), "indicators", inds,
                "submitted", submitted,
                "submittedAt", submitted ? r.getThoiDiemNop().toLocalDate().toString() : null);
    }
}