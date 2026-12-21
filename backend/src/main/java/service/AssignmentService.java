package service;

import com.fasterxml.jackson.databind.JsonNode;
import config.Json;
import entity.*;
import exception.ApiException;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** UC04 – Giao KPI: sao chép nguyên trạng bộ KPI thành bản ghi giao độc lập (BR08) và gửi thông báo. */
public class AssignmentService extends BaseService {
    public AssignmentService(EntityManager em) { super(em); }

    public Map<String, Object> list(AuthUser u, String periodId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(periodId);
        List<Map<String, Object>> items = new ArrayList<>();
        for (NhanVien e : scopeEmployees(u, true)) {
            if (!e.dangHoatDong()) continue;
            BoKpi b = boKpiDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
            BigDecimal total = BigDecimal.ZERO;
            if (b != null) for (ChiTieuKpi c : b.getChiTieus()) total = total.add(c.getTrongSo());
            boolean has = b != null && !b.getChiTieus().isEmpty();
            items.add(Json.obj("employeeId", Views.id(e.getMaNhanVien()), "name", e.getHoTen(),
                    "positionName", e.getViTri().getTen(), "setStatus", has ? b.getTrangThai().getCode() : "none",
                    "totalWeight", Json.num(total)));
        }
        return Json.obj("period", Views.period(p), "items", items);
    }

    public Map<String, Object> assign(AuthUser u, JsonNode body) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(Json.text(body, "periodId"));
        if (p.getTrangThai() != TrangThaiKy.CHUAN_BI) throw ApiException.conflict("Chỉ giao KPI khi kỳ ở trạng thái Chuẩn bị.");
        JsonNode arr = body.get("employeeIds");
        if (arr == null || !arr.isArray() || arr.isEmpty()) throw ApiException.badRequest("Chưa chọn nhân viên.");

        List<String> errors = new ArrayList<>();
        List<BoKpi> toAssign = new ArrayList<>();
        for (JsonNode n : arr) {
            NhanVien e = nhanVienDao.find(parseIdOrNull(n.asText()));
            if (e == null) { errors.add(n.asText() + ": không tìm thấy nhân viên."); continue; }
            BoKpi b = boKpiDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
            if (!inScope(u, e)) errors.add(e.getHoTen() + ": ngoài phạm vi dưới quyền.");
            else if (b != null && b.getTrangThai() == TrangThaiBoKpi.DA_GIAO) errors.add(e.getHoTen() + ": đã được giao KPI trong kỳ này.");
            else if (b == null || b.getTrangThai() != TrangThaiBoKpi.HOAN_CHINH) errors.add(e.getHoTen() + ": bộ KPI chưa Hoàn chỉnh.");
            else if (!KpiRules.checkWeights(b.getChiTieus(), p.getTyTrongNhomNhanSu()).ok()) errors.add(e.getHoTen() + ": tổng trọng số không hợp lệ (BR01, BR02).");
            else toAssign.add(b);
        }
        if (!errors.isEmpty()) {
            throw ApiException.conflict(String.join(" ", errors)).withCode("ASSIGN_INVALID").withData(Json.obj("errors", errors));
        }
        NhanVien giver = employee(u.employeeId());
        for (BoKpi b : toAssign) {
            giaoDao.persist(KpiFactory.toAssigned(b, giver));
            pushNotice(b.getNhanVien(), LoaiThongBao.GIAO_KPI, "Bạn được giao KPI kỳ " + p.getTenKy());
        }
        return Json.obj("assigned", toAssign.size(), "message", "Đã giao KPI cho " + toAssign.size() + " nhân viên.");
    }
}
