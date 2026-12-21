package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** UC08, UC09, UC10 – Nhân viên xem KPI được giao, cập nhật kết quả lũy kế, xem kết quả đánh giá. */
public class MyKpiService extends BaseService {
    public MyKpiService(EntityManager em) { super(em); }

    public Map<String, Object> myKpis(AuthUser u, String periodId) {
        KyDanhGia p = periodOrCurrent(periodId);
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), u.employeeId());
        boolean assigned = r != null;
        boolean running = p.getTrangThai() == TrangThaiKy.DANG_THUC_HIEN;
        boolean late = today().isAfter(p.getHanCapNhat());
        boolean submitted = assigned && r.getThoiDiemNop() != null;
        boolean allDone = assigned && !r.getChiTieus().isEmpty()
                && r.getChiTieus().stream().allMatch(c -> KpiRules.latest(c) != null);

        boolean canUpdate = assigned && running && !late && !submitted;
        boolean canSubmit = assigned && running && !late && !submitted && allDone;
        boolean canUnsubmit = assigned && running && !late && submitted;

        String reason = !assigned ? null
                : !running ? "Kỳ đang ở trạng thái " + p.getTrangThai().getLabel() + " — kết quả đã khóa."
                : late ? "Đã quá hạn cập nhật kết quả."
                : submitted ? "Bạn đã nộp kết quả kỳ này. Bấm \"Hủy nộp\" nếu cần cập nhật lại."
                : null;

        List inds = new ArrayList<>();
        if (assigned) for (ChiTieuDuocGiao c : r.getChiTieus()) inds.add(Views.assignedInd(c));

        return Json.obj(
                "period", Views.period(p),
                "assigned", assigned,
                "canUpdate", canUpdate,
                "lockReason", reason,
                "indicators", inds,
                "submitted", submitted,
                "submittedAt", submitted ? r.getThoiDiemNop().toString() : null,
                "canSubmit", canSubmit,
                "canUnsubmit", canUnsubmit
        );
    }

    /** BR09: mỗi lần cập nhật là một bản ghi mới (kết quả lũy kế), không ghi đè bản ghi cũ. */
    public Map<String, Object> updateResult(AuthUser u, String indId, JsonNode body) {
        ChiTieuDuocGiao c = chiTieuGiaoDao.find(parseId(indId));
        if (c == null || !c.getBanGhi().getNhanVien().getMaNhanVien().equals(u.employeeId())) {
            throw ApiException.notFound("Không tìm thấy chỉ tiêu được giao.");
        }
        KyDanhGia p = c.getBanGhi().getKy();
        if (p.getTrangThai() != TrangThaiKy.DANG_THUC_HIEN) throw ApiException.conflict("Chỉ cập nhật kết quả khi kỳ ở trạng thái Đang thực hiện.");
        if (today().isAfter(p.getHanCapNhat())) throw ApiException.conflict("Đã quá hạn cập nhật kết quả.");
        if (c.getBanGhi().getThoiDiemNop() != null) throw ApiException.conflict("Bạn đã nộp kết quả kỳ này. Hãy hủy nộp trước khi cập nhật lại.");

        BigDecimal v = Json.decimal(body, "value");
        if (v == null || v.signum() < 0) throw ApiException.badRequest("Kết quả lũy kế phải là số không âm.");
        LocalDate d = Json.date(body, "date");
        if (d == null || d.isBefore(p.getNgayBatDau()) || d.isAfter(p.getHanCapNhat())) {
            throw ApiException.badRequest("Ngày cập nhật phải trong khoảng " + p.getNgayBatDau() + " – " + p.getHanCapNhat() + ".");
        }
        String url = Json.text(body, "evidenceUrl");
        if (url != null && !url.isEmpty() && !url.matches("(?i)^https?://.+")) throw ApiException.badRequest("Liên kết minh chứng phải bắt đầu bằng http:// hoặc https://");
        BanGhiCapNhat r = new BanGhiCapNhat();
        r.setChiTieu(c);
        r.setGiaTri(v.setScale(2, RoundingMode.HALF_UP));
        r.setGhiChu(Json.text(body, "note"));
        r.setLienKetMinhChung(url == null || url.isEmpty() ? null : url);
        r.setNgayCapNhat(d);
        r.setThoiDiemCapNhat(LocalDateTime.now());
        c.getCapNhats().add(r);
        em.flush();
        return Views.assignedInd(c);
    }

    public Map<String, Object> submit(AuthUser u, JsonNode body) {
        String periodId = body != null && body.hasNonNull("periodId") ? body.get("periodId").asText() : null;
        KyDanhGia p = periodOrCurrent(periodId);
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), u.employeeId());
        if (r == null) throw ApiException.notFound("Bạn chưa được giao KPI trong kỳ này.");
        if (p.getTrangThai() != TrangThaiKy.DANG_THUC_HIEN) throw ApiException.conflict("Chỉ nộp kết quả khi kỳ ở trạng thái Đang thực hiện.");
        if (today().isAfter(p.getHanCapNhat())) throw ApiException.conflict("Đã quá hạn cập nhật và nộp kết quả.");
        if (r.getThoiDiemNop() != null) throw ApiException.conflict("Bạn đã nộp kết quả kỳ này rồi.");

        boolean allDone = !r.getChiTieus().isEmpty()
                && r.getChiTieus().stream().allMatch(c -> KpiRules.latest(c) != null);
        if (!allDone) throw ApiException.badRequest("Cần cập nhật đủ tất cả chỉ tiêu trước khi nộp kết quả.");

        r.setThoiDiemNop(LocalDateTime.now());
        em.flush();
        return Json.obj(
                "message", "Đã nộp kết quả KPI kỳ " + p.getTenKy() + ".",
                "submitted", true,
                "submittedAt", r.getThoiDiemNop().toString()
        );
    }

    public Map<String, Object> unsubmit(AuthUser u, JsonNode body) {
        String periodId = body != null && body.hasNonNull("periodId") ? body.get("periodId").asText() : null;
        KyDanhGia p = periodOrCurrent(periodId);
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), u.employeeId());
        if (r == null) throw ApiException.notFound("Bạn chưa được giao KPI trong kỳ này.");
        if (p.getTrangThai() != TrangThaiKy.DANG_THUC_HIEN) throw ApiException.conflict("Chỉ hủy nộp khi kỳ đang ở trạng thái Đang thực hiện.");
        if (today().isAfter(p.getHanCapNhat())) throw ApiException.conflict("Đã quá hạn cập nhật kết quả, không thể hủy nộp.");
        if (r.getThoiDiemNop() == null) throw ApiException.conflict("Bạn chưa nộp kết quả kỳ này.");

        r.setThoiDiemNop(null);
        em.flush();
        return Json.obj(
                "message", "Đã hủy nộp kết quả KPI kỳ " + p.getTenKy() + ".",
                "submitted", false,
                "submittedAt", null
        );
    }

    public Map<String, Object> myResults(AuthUser u, String periodId) {
        List<KyDanhGia> cands = new ArrayList<>();
        for (KyDanhGia k : kyDao.findAllDesc()) {
            if (k.getTrangThai() == TrangThaiKy.DANG_DANH_GIA || k.getTrangThai() == TrangThaiKy.DA_DONG) cands.add(k);
        }
        List<Map<String, Object>> periods = new ArrayList<>();
        for (KyDanhGia k : cands) periods.add(Views.period(k));
        KyDanhGia p = periodId != null && !periodId.isBlank() ? period(periodId) : cands.isEmpty() ? null : cands.get(0);
        if (p == null) return Json.obj("periods", periods, "period", null);
        Map<String, Object> out = Json.obj("periods", periods, "period", Views.period(p));
        BanGhiGiaoKpi r = giaoDao.findByKyAndNhanVien(p.getMaKy(), u.employeeId());
        if (r == null) { out.put("hasKpi", false); return out; }

        boolean cmDone = "done".equals(groupState(r, NhomKpi.CHUYEN_MON));
        boolean nsDone = "done".equals(groupState(r, NhomKpi.NHAN_SU));
        List<String> missing = new ArrayList<>();
        if (!cmDone) missing.add(NhomKpi.CHUYEN_MON.getLabel());
        if (!nsDone) missing.add(NhomKpi.NHAN_SU.getLabel());
        KetQuaCuoiKy k = ketQuaDao.findByBanGhi(r.getMaBanGhi());
        boolean complete = missing.isEmpty() && k != null && k.getTrangThai() == TrangThaiKetQua.HOAN_TAT;
        MucXepLoai g = complete ? k.getMucXepLoai() : null;

        List<Map<String, Object>> items = new ArrayList<>();
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            BanGhiCapNhat l = KpiRules.latest(c);
            boolean done = c.getNhom() == NhomKpi.CHUYEN_MON ? cmDone : nsDone;
            DanhGiaChiTieu d = c.getDanhGia();
            boolean show = done && d != null;
            items.add(Json.obj("id", Views.id(c.getMaChiTieuGiao()), "name", c.getTen(), "group", c.getNhom().getCode(),
                    "unit", c.getDonViDo(), "weight", Json.num(c.getTrongSo()),
                    "reported", l == null ? null : Json.num(l.getGiaTri()),
                    "confirmed", show ? Json.num(d.getGiaTriXacNhan()) : null,
                    "score", show ? d.getDiem() : null,
                    "comment", show && d.getNhanXet() != null ? d.getNhanXet() : ""));
        }
        out.put("hasKpi", true);
        out.put("notEvaluated", k != null && k.getTrangThai() == TrangThaiKetQua.KHONG_DANH_GIA);
        out.put("complete", complete);
        out.put("missingGroups", missing);
        out.put("groups", Json.obj("CM", cmDone, "NS", nsDone));
        out.put("score", complete ? Json.num(k.getTongDiem()) : null);
        out.put("grade", g == null ? null : g.getMaLoai());
        out.put("gradeLabel", g == null ? null : g.getTenLoai());
        out.put("items", items);
        return out;
    }
}
