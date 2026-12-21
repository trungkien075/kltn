package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * UC06 – Đánh giá KPI (BR07): Người quản lý / Ban lãnh đạo đánh giá nhóm chuyên môn,
 * Bộ phận nhân sự đánh giá nhóm nhân sự. Điểm tổng chỉ tính khi đủ hai nhóm.
 */
public class EvaluationService extends BaseService {
    private final ScoringService scoring;

    public EvaluationService(EntityManager em) { super(em); this.scoring = new ScoringService(em); }

    private static NhomKpi myGroup(AuthUser u) { return u.role() == VaiTro.BO_PHAN_NHAN_SU ? NhomKpi.NHAN_SU : NhomKpi.CHUYEN_MON; }

    public Map<String, Object> list(AuthUser u, String periodId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = periodOrCurrent(periodId);
        NhomKpi g = myGroup(u);
        List items = new ArrayList<>();
        for (NhanVien e : scopeEmployees(u, false)) {
            BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
            if (r == null) continue;
            boolean submitted = r.getThoiDiemNop() != null;
            items.add(Json.obj("employeeId", Views.id(e.getMaNhanVien()), "name", e.getHoTen(),
                    "deptName", e.getPhongBan() != null ? e.getPhongBan().getTen() : "",
                    "positionName", e.getViTri().getTen(), "status", evalStatusFor(r, g),
                    "submitted", submitted,
                    "submittedAt", submitted ? r.getThoiDiemNop().toLocalDate().toString() : null));
        }
        return Json.obj("period", Views.period(p), "group", g.getCode(), "groupLabel", g.getLabel(),
                "editable", p.getTrangThai() == TrangThaiKy.DANG_DANH_GIA, "items", items);
    }

    public Map<String, Object> detail(AuthUser u, String employeeId, String periodId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        NhanVien e = employee(parseId(employeeId));
        if (!inScope(u, e)) throw ApiException.forbidden("Nhân viên ngoài phạm vi quản lý.");
        KyDanhGia p = periodOrCurrent(periodId);
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
        if (r == null) throw ApiException.notFound("Nhân viên chưa được giao KPI trong kỳ.");
        NhomKpi g = myGroup(u);
        boolean done = "done".equals(groupState(r, g));
        boolean notEval = p.getTrangThai() != TrangThaiKy.DANG_DANH_GIA;
        boolean submitted = r.getThoiDiemNop() != null;
        List items = new ArrayList<>();
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            if (c.getNhom() != g) continue;
            Map<String, Object> m = Views.assignedInd(c);
            if (c.getDanhGia() == null) {
                m.put("evaluation", Json.obj("decision", "keep", "adjusted", m.get("result"), "comment", ""));
            }
            items.add(m);
        }
        return Json.obj("period", Views.period(p), "employee", Views.empInfo(e), "group", g.getCode(),
                "groupLabel", g.getLabel(), "status", evalStatusFor(r, g), "locked", notEval || done,
                "lockReason", notEval ? "Kỳ đang ở trạng thái " + p.getTrangThai().getLabel() + " — chỉ đánh giá khi kỳ ở trạng thái Đang đánh giá."
                        : done ? "Đã hoàn tất đánh giá nhóm này." : null,
                "submitted", submitted,
                "submittedAt", submitted ? r.getThoiDiemNop().toLocalDate().toString() : null,
                "items", items);
    }

    public Map<String, Object> save(AuthUser u, String employeeId, JsonNode body) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        NhanVien e = employee(parseId(employeeId));
        if (!inScope(u, e)) throw ApiException.forbidden("Nhân viên ngoài phạm vi quản lý.");
        KyDanhGia p = period(Json.text(body, "periodId"));
        if (p.getTrangThai() != TrangThaiKy.DANG_DANH_GIA) throw ApiException.conflict("Chỉ đánh giá khi kỳ ở trạng thái Đang đánh giá.");
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
        if (r == null) throw ApiException.notFound("Nhân viên chưa được giao KPI trong kỳ.");
        NhomKpi g = myGroup(u);
        if ("done".equals(groupState(r, g))) throw ApiException.conflict("Nhóm này đã hoàn tất đánh giá.");
        boolean finalize = Json.bool(body, "finalize");
        NhanVien evaluator = employee(u.employeeId());

        List<String> errors = new ArrayList<>();
        JsonNode items = body.get("items");
        if (items != null && items.isArray()) {
            for (JsonNode it : items) {
                ChiTieuDuocGiao c = null;
                for (ChiTieuDuocGiao x : r.getChiTieus()) {
                    if (x.getNhom() == g && Views.id(x.getMaChiTieuGiao()).equals(Json.text(it, "id"))) c = x;
                }
                if (c == null) continue;
                boolean adjust = "adjust".equals(Json.text(it, "decision"));
                BanGhiCapNhat latest = KpiRules.latest(c);
                BigDecimal value = adjust ? Json.decimal(it, "adjusted") : latest == null ? null : latest.getGiaTri();
                String comment = Json.text(it, "comment");
                DanhGiaChiTieu d = c.getDanhGia();
                if (d == null) { d = new DanhGiaChiTieu(); d.setChiTieu(c); c.setDanhGia(d); }
                d.setDaDieuChinh(adjust);
                d.setGiaTriXacNhan(value == null ? null : value.setScale(2, RoundingMode.HALF_UP));
                d.setNhanXet(comment == null || comment.isEmpty() ? null : comment);
                d.setNguoiDanhGia(evaluator);
                d.setThoiDiemDanhGia(LocalDateTime.now());
                d.setDaHoanTat(false);
                if (finalize) {
                    if (latest == null) errors.add("\"" + c.getTen() + "\" chưa có kết quả nhân viên báo cáo.");
                    else if (value == null) errors.add("\"" + c.getTen() + "\" chưa nhập kết quả điều chỉnh.");
                    else if (adjust && (comment == null || comment.isEmpty())) errors.add("\"" + c.getTen() + "\" cần nhận xét lý do điều chỉnh.");
                }
            }
        }
        if (finalize) {
            for (ChiTieuDuocGiao c : r.getChiTieus()) {
                if (c.getNhom() == g && c.getDanhGia() == null) errors.add("\"" + c.getTen() + "\" chưa được đánh giá.");
            }
            if (!errors.isEmpty()) {
                throw ApiException.badRequest("Không thể hoàn tất đánh giá: " + String.join(" ", errors)).withCode("EVAL_INCOMPLETE").withData(Json.obj("errors", errors));
            }
            for (ChiTieuDuocGiao c : r.getChiTieus()) if (c.getNhom() == g) c.getDanhGia().setDaHoanTat(true);
            scoring.tinhDiemNhom(r, g);
            if ("done".equals(groupState(r, NhomKpi.CHUYEN_MON)) && "done".equals(groupState(r, NhomKpi.NHAN_SU))) {
                KetQuaCuoiKy k = scoring.tinhDiemTongVaXepLoai(r);
                if (k != null) pushNotice(r.getNhanVien(), LoaiThongBao.CO_KET_QUA, "Kết quả đánh giá kỳ " + p.getTenKy() + " đã sẵn sàng");
            }
        }
        em.flush();
        return Json.obj("status", evalStatusFor(r, g), "message", finalize ? "Đã hoàn tất đánh giá." : "Đã lưu tạm.");
    }
}