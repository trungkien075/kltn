package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** UC11 – Quản lý kỳ đánh giá và vòng đời Chuẩn bị → Đang thực hiện → Đang đánh giá → Đã đóng. */
public class PeriodService extends BaseService {
    private final ScoringService scoring;

    public PeriodService(EntityManager em) { super(em); this.scoring = new ScoringService(em); }

    public Map<String, Object> list(AuthUser u) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (KyDanhGia k : kyDao.findAllDesc()) items.add(Views.period(k));
        KyDanhGia cur = currentPeriod();
        return Json.obj("items", items, "currentId", cur == null ? null : Views.id(cur.getMaKy()));
    }

    private static void validateDates(LocalDate start, LocalDate end, LocalDate upd, LocalDate ev) {
        if (start == null || end == null || !start.isBefore(end)) throw ApiException.badRequest("Ngày bắt đầu phải trước ngày kết thúc.");
        if (upd == null || ev == null) throw ApiException.badRequest("Vui lòng nhập đủ hạn cập nhật và hạn đánh giá.");
        if (upd.isBefore(start) || upd.isAfter(end)) throw ApiException.badRequest("Hạn cập nhật phải nằm trong kỳ.");
        if (ev.isBefore(upd)) throw ApiException.badRequest("Hạn đánh giá phải sau hoặc bằng hạn cập nhật.");
        if (ev.isAfter(end)) throw ApiException.badRequest("Hạn đánh giá không được sau ngày kết thúc kỳ.");
    }

    private static List<KpiRules.GradeDef> parseGrades(JsonNode arr) {
        if (arr == null || !arr.isArray() || arr.isEmpty()) return KpiRules.DEFAULT_GRADES;
        List<KpiRules.GradeDef> out = new ArrayList<>();
        for (JsonNode g : arr) {
            String code = Json.text(g, "code"), label = Json.text(g, "label");
            BigDecimal min = Json.decimal(g, "min");
            if (code == null || code.isEmpty() || label == null || label.isEmpty()) throw ApiException.badRequest("Bảng xếp loại: nhập đủ mã và tên xếp loại.");
            if (min == null || min.compareTo(BigDecimal.ONE) < 0 || min.compareTo(new BigDecimal("5")) > 0) throw ApiException.badRequest("Bảng xếp loại: điểm tối thiểu phải từ 1 đến 5.");
            if (!out.isEmpty() && min.compareTo(out.get(out.size() - 1).min()) >= 0) throw ApiException.badRequest("Bảng xếp loại: các khoảng điểm phải giảm dần và không chồng lấn.");
            out.add(new KpiRules.GradeDef(code, label, min));
        }
        if (out.get(out.size() - 1).min().compareTo(BigDecimal.ONE) != 0) throw ApiException.badRequest("Bảng xếp loại: mức thấp nhất phải bắt đầu từ 1 điểm.");
        return out;
    }

    public Map<String, Object> create(AuthUser u, JsonNode b) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        String name = Json.text(b, "name");
        if (name == null || name.isEmpty()) throw ApiException.badRequest("Vui lòng nhập tên kỳ.");
        if (kyDao.findByTen(name) != null) throw ApiException.conflict("Tên kỳ đã tồn tại.");
        LocalDate start = Json.date(b, "start"), end = Json.date(b, "end");
        LocalDate upd = Json.date(b, "updateDeadline"), ev = Json.date(b, "evalDeadline");
        validateDates(start, end, upd, ev);
        BigDecimal pr = Json.decimal(b, "profRatio"), hr = Json.decimal(b, "hrRatio");
        if (pr == null || hr == null || pr.add(hr).compareTo(KpiRules.HUNDRED) != 0 || hr.signum() < 0 || pr.signum() < 0) {
            throw ApiException.badRequest("Tỷ trọng chuyên môn + nhân sự phải bằng 100%.");
        }
        for (KyDanhGia k : kyDao.findAllDesc()) {
            if (!(end.isBefore(k.getNgayBatDau()) || start.isAfter(k.getNgayKetThuc()))) throw ApiException.conflict("Thời gian kỳ bị trùng với kỳ khác.");
        }
        KyDanhGia k = new KyDanhGia();
        k.setTenKy(name);
        LoaiKy lk = null;
        String type = Json.text(b, "type");
        for (LoaiKy x : LoaiKy.values()) if (x.getLabel().equalsIgnoreCase(type) || x.getCode().equalsIgnoreCase(type)) lk = x;
        k.setLoaiKy(lk == null ? LoaiKy.QUY : lk);
        k.setNgayBatDau(start);
        k.setNgayKetThuc(end);
        k.setHanCapNhat(upd);
        k.setHanDanhGia(ev);
        k.setTyTrongNhomNhanSu(hr);
        k.setTrangThai(TrangThaiKy.CHUAN_BI);
        KpiFactory.setGrades(k, parseGrades(b.get("grades")));
        kyDao.persist(k);
        em.flush();
        return Views.period(k);
    }

    public Map<String, Object> updateDeadlines(AuthUser u, String id, JsonNode b) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        if (p.getTrangThai() == TrangThaiKy.DA_DONG) throw ApiException.conflict("Kỳ đã đóng, không thể sửa hạn.");
        LocalDate upd = Json.date(b, "updateDeadline"), ev = Json.date(b, "evalDeadline");
        validateDates(p.getNgayBatDau(), p.getNgayKetThuc(), upd, ev);
        p.setHanCapNhat(upd);
        p.setHanDanhGia(ev);
        return Views.period(p);
    }

    /** Cảnh báo nhân viên chưa được giao KPI trước khi bắt đầu kỳ. */
    public Map<String, Object> startPreview(AuthUser u, String id) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        java.util.Set<Integer> assigned = new java.util.HashSet<>();
        for (BanGhiGiaoKpi r : giaoDao.findByKy(p.getMaKy())) assigned.add(r.getNhanVien().getMaNhanVien());
        List<Map<String, Object>> un = new ArrayList<>();
        for (NhanVien e : nhanVienDao.findWithManager()) {
            if (!e.dangHoatDong() || assigned.contains(e.getMaNhanVien())) continue;
            un.add(Json.obj("name", e.getHoTen(), "deptName", e.getPhongBan().getTen(), "managerName", e.getQuanLyTrucTiep().getHoTen()));
        }
        return Json.obj("unassigned", un);
    }
    /** Cảnh báo nhân viên chưa cập nhật đủ chỉ tiêu KPI trước khi chuyển sang Đang đánh giá. */
    public Map<String, Object> evalPreview(AuthUser u, String id) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        List<BanGhiGiaoKpi> sets = giaoDao.findByKy(p.getMaKy());
        List un = new ArrayList<>();
        for (BanGhiGiaoKpi r : sets) {
            int totalInd = r.getChiTieus().size();
            int updatedInd = 0;
            for (ChiTieuDuocGiao c : r.getChiTieus()) {
                if (!c.getCapNhats().isEmpty()) updatedInd++;
            }
            if (updatedInd < totalInd) {
                NhanVien e = r.getNhanVien();
                Map<String, Object> item = new java.util.LinkedHashMap<>();
                item.put("name", e.getHoTen());
                item.put("deptName", e.getPhongBan().getTen());
                item.put("updated", updatedInd);
                item.put("total", totalInd);
                un.add(item);
            }
        }
        return Json.obj("total", sets.size(), "submitted", sets.size() - un.size(), "unsubmitted", un);
    }

    public Map<String, Object> transition(AuthUser u, String id, String to) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        TrangThaiKy target = TrangThaiKy.fromCode(to);
        boolean ok = (p.getTrangThai() == TrangThaiKy.CHUAN_BI && target == TrangThaiKy.DANG_THUC_HIEN)
                || (p.getTrangThai() == TrangThaiKy.DANG_THUC_HIEN && target == TrangThaiKy.DANG_DANH_GIA);
        if (!ok) throw ApiException.conflict("Chuyển trạng thái không hợp lệ theo vòng đời kỳ.");
        if (target == TrangThaiKy.DANG_THUC_HIEN) {
            for (KyDanhGia k : kyDao.findAllDesc()) {
                if (!k.getMaKy().equals(p.getMaKy()) && (k.getTrangThai() == TrangThaiKy.DANG_THUC_HIEN || k.getTrangThai() == TrangThaiKy.DANG_DANH_GIA)) {
                    throw ApiException.conflict("Đang có kỳ khác chưa đóng. Hãy đóng kỳ đó trước khi bắt đầu kỳ mới.");
                }
            }
            if (p.getMucXepLoais().isEmpty()) throw ApiException.conflict("Thiếu bảng mức xếp loại của kỳ.");
        }
        p.setTrangThai(target);
        for (BanGhiGiaoKpi r : giaoDao.findByKy(p.getMaKy())) {
            if (target == TrangThaiKy.DANG_THUC_HIEN) pushNotice(r.getNhanVien(), LoaiThongBao.NHAC_CAP_NHAT, "Kỳ " + p.getTenKy() + " đã bắt đầu — hãy cập nhật kết quả KPI");
            else pushNotice(r.getNhanVien(), LoaiThongBao.NHAC_DANH_GIA, "Kỳ " + p.getTenKy() + " chuyển sang giai đoạn đánh giá");
        }
        return Views.period(p);
    }

    private boolean hasScore(BanGhiGiaoKpi r) {
        KetQuaCuoiKy k = ketQuaDao.findByBanGhi(r.getMaBanGhi());
        return k != null && k.getTrangThai() == TrangThaiKetQua.HOAN_TAT;
    }

    public Map<String, Object> closePreview(AuthUser u, String id) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        List<BanGhiGiaoKpi> sets = giaoDao.findByKy(p.getMaKy());
        List<Map<String, Object>> un = new ArrayList<>();
        for (BanGhiGiaoKpi r : sets) {
            if (!hasScore(r)) un.add(Json.obj("name", r.getNhanVien().getHoTen(), "deptName", r.getNhanVien().getPhongBan().getTen()));
        }
        return Json.obj("total", sets.size(), "scored", sets.size() - un.size(), "unscored", un);
    }

    public Map<String, Object> close(AuthUser u, String id, boolean confirm) {
        requireRole(u, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(id);
        if (p.getTrangThai() != TrangThaiKy.DANG_DANH_GIA) throw ApiException.conflict("Chỉ đóng kỳ khi kỳ đang ở trạng thái Đang đánh giá.");
        if (!confirm) throw ApiException.badRequest("Cần xác nhận đóng kỳ.");
        for (BanGhiGiaoKpi r : giaoDao.findByKy(p.getMaKy())) {
            if (!hasScore(r)) scoring.danhDauKhongDanhGia(r);
        }
        p.setTrangThai(TrangThaiKy.DA_DONG);
        // BR05: đổi quản lý trực tiếp có hiệu lực từ kỳ kế tiếp
        for (NhanVien e : nhanVienDao.findAllOrdered()) {
            if (e.getQuanLyKeTiep() != null) {
                e.setQuanLyTrucTiep(e.getQuanLyKeTiep());
                e.setQuanLyKeTiep(null);
            }
        }
        return Views.period(p);
    }
}
