package service;

import config.Json;
import entity.*;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

/** UC07 – Báo cáo, thống kê: phân bố xếp loại, theo phòng ban, theo nhân viên, so sánh giữa các kỳ. */
public class ReportService extends BaseService {
    public ReportService(EntityManager em) { super(em); }

    private record Rec(Integer empId, String name, Integer deptId, String deptName, BigDecimal score, String grade) {}

    private List<Rec> records(AuthUser u, Integer periodId, String deptId) {
        Set<Integer> scope = null;
        if (u.role() == VaiTro.NGUOI_QUAN_LY) {
            scope = new HashSet<>();
            for (NhanVien e : subordinates(u)) scope.add(e.getMaNhanVien());
        }
        List<Rec> out = new ArrayList<>();
        for (KetQuaCuoiKy k : ketQuaDao.findByKy(periodId, TrangThaiKetQua.HOAN_TAT)) {
            NhanVien e = k.getBanGhi().getNhanVien();
            if (scope != null && !scope.contains(e.getMaNhanVien())) continue;
            if (deptId != null && !deptId.isBlank() && !deptId.equals(Views.id(e.getPhongBan().getMaPhongBan()))) continue;
            out.add(new Rec(e.getMaNhanVien(), e.getHoTen(), e.getPhongBan().getMaPhongBan(), e.getPhongBan().getTen(),
                    k.getTongDiem(), k.getMucXepLoai() == null ? null : k.getMucXepLoai().getMaLoai()));
        }
        return out;
    }

    private static double avg(List<Rec> l) {
        if (l.isEmpty()) return 0;
        BigDecimal s = BigDecimal.ZERO;
        for (Rec r : l) s = s.add(r.score());
        return s.divide(BigDecimal.valueOf(l.size()), 2, RoundingMode.HALF_UP).doubleValue();
    }

    public Map<String, Object> report(AuthUser u, String periodId, String type, String deptId, String grade) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        List<KyDanhGia> cands = new ArrayList<>();
        for (KyDanhGia k : kyDao.findAllDesc()) {
            if (k.getTrangThai() == TrangThaiKy.DANG_DANH_GIA || k.getTrangThai() == TrangThaiKy.DA_DONG) cands.add(k);
        }
        List<Map<String, Object>> periods = new ArrayList<>();
        for (KyDanhGia k : cands) periods.add(Views.period(k));
        String scope = u.role() == VaiTro.NGUOI_QUAN_LY ? "Nhân viên dưới quyền" : "Toàn tổ chức";
        KyDanhGia p = null;
        if (periodId != null && !periodId.isBlank()) p = period(periodId);
        else {
            for (KyDanhGia k : cands) if (k.getTrangThai() == TrangThaiKy.DA_DONG) { p = k; break; }
            if (p == null && !cands.isEmpty()) p = cands.get(0);
        }
        if (p == null) return Json.obj("periods", periods, "scope", scope, "empty", true);

        List<Rec> rows = new ArrayList<>(records(u, p.getMaKy(), deptId));
        if (grade != null && !grade.isBlank()) rows.removeIf(r -> !grade.equals(r.grade()));
        String t = type == null || type.isBlank() ? "distribution" : type;

        List<Map<String, Object>> byDept = new ArrayList<>();
        for (PhongBan d : phongBanDao.findAllOrdered()) {
            List<Rec> l = new ArrayList<>();
            for (Rec r : rows) if (r.deptId().equals(d.getMaPhongBan())) l.add(r);
            if (!l.isEmpty()) byDept.add(Json.obj("deptName", d.getTen(), "avg", avg(l), "count", l.size()));
        }

        List<String> labels = new ArrayList<>();
        List<Number> values = new ArrayList<>();
        String title;
        if ("department".equals(t)) {
            title = "Điểm trung bình theo phòng ban";
            for (Map<String, Object> d : byDept) { labels.add(((String) d.get("deptName")).replace("Khối ", "")); values.add((Number) d.get("avg")); }
        } else if ("period".equals(t)) {
            title = "Điểm trung bình giữa các kỳ";
            for (KyDanhGia k : sorted(cands, Comparator.comparing(KyDanhGia::getNgayBatDau))) {
                labels.add(k.getTenKy());
                values.add(avg(records(u, k.getMaKy(), deptId)));
            }
        } else if ("employee".equals(t)) {
            title = "Điểm tổng theo nhân viên (top 8)";
            for (Rec r : sorted(rows, (a, b) -> b.score().compareTo(a.score())).stream().limit(8).toList()) {
                String[] parts = r.name().split(" ");
                labels.add(parts.length <= 2 ? r.name() : parts[parts.length - 2] + " " + parts[parts.length - 1]);
                values.add(r.score().doubleValue());
            }
        } else {
            title = "Phân bố xếp loại (%)";
            int total = Math.max(rows.size(), 1);
            for (MucXepLoai g : sorted(p.getMucXepLoais(), (a, b) -> b.getDiemTu().compareTo(a.getDiemTu()))) {
                long n = rows.stream().filter(r -> g.getMaLoai().equals(r.grade())).count();
                labels.add(g.getMaLoai());
                values.add(Math.round(n * 100.0 / total));
            }
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (Rec r : sorted(rows, (a, b) -> b.score().compareTo(a.score()))) {
            out.add(Json.obj("employeeId", Views.id(r.empId()), "name", r.name(), "deptId", Views.id(r.deptId()),
                    "score", Json.num(r.score()), "grade", r.grade(), "deptName", r.deptName()));
        }
        Map<String, Object> gradesView = Views.period(p);
        return Json.obj("periods", periods, "period", Views.period(p), "scope", scope, "type", t,
                "chart", Json.obj("title", title, "labels", labels, "values", values),
                "deptAvg", byDept, "rows", out, "grades", gradesView.get("grades"), "empty", rows.isEmpty());
    }
}
