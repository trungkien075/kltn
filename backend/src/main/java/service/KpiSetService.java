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

/** UC03 – Xây dựng KPI: chỉ tiêu, nhóm, trọng số, mục tiêu, thang mức; khởi tạo từ mẫu/kỳ trước; lưu nháp/mẫu/hoàn chỉnh. */
public class KpiSetService extends BaseService {
    public KpiSetService(EntityManager em) { super(em); }

    private static String setStatus(BoKpi b) { return b == null ? "none" : b.getTrangThai().getCode(); }

    public Map<String, Object> get(AuthUser u, String periodId, String employeeId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        KyDanhGia p = period(periodId);
        List<Map<String, Object>> emps = new ArrayList<>();
        List<NhanVien> list = new ArrayList<>();
        for (NhanVien e : scopeEmployees(u, true)) {
            if (!e.dangHoatDong()) continue;
            list.add(e);
            BoKpi b = boKpiDao.findByKyAndNhanVien(p.getMaKy(), e.getMaNhanVien());
            emps.add(Json.obj("id", Views.id(e.getMaNhanVien()), "name", e.getHoTen(),
                    "positionName", e.getViTri().getTen(), "setStatus", setStatus(b)));
        }
        Integer eid = parseIdOrNull(employeeId);
        if (eid == null && !list.isEmpty()) eid = list.get(0).getMaNhanVien();
        if (eid == null) return Json.obj("employees", emps, "set", null);
        NhanVien e = employee(eid);
        if (!inScope(u, e)) throw ApiException.forbidden("Nhân viên ngoài phạm vi quản lý.");
        BoKpi b = boKpiDao.findByKyAndNhanVien(p.getMaKy(), eid);
        if (b == null && p.getTrangThai() == TrangThaiKy.CHUAN_BI) {
            b = new BoKpi();
            b.setKy(p);
            b.setNhanVien(e);
            b.setTrangThai(TrangThaiBoKpi.NHAP);
            // Nhóm nhân sự: chỉ tiêu mặc định do Bộ phận nhân sự quản lý, trọng số = tỷ trọng nhóm nhân sự của kỳ
            KpiFactory.newIndicator(b, "Hoàn thành đào tạo nội bộ", null, NhomKpi.NHAN_SU, "%",
                    HuongDanhGia.TOI_DA_HOA, new BigDecimal("100"), p.getTyTrongNhomNhanSu(), 3);
            boKpiDao.persist(b);
            em.flush();
        }
        return Json.obj("employees", emps, "set", setResponse(b, p, e));
    }

    private Map<String, Object> setResponse(BoKpi b, KyDanhGia p, NhanVien e) {
        boolean assigned = b != null && b.getTrangThai() == TrangThaiBoKpi.DA_GIAO;
        boolean locked = b == null || assigned || p.getTrangThai() != TrangThaiKy.CHUAN_BI;
        String reason = assigned ? "Bộ KPI đã giao — khóa sửa (BR08)."
                : p.getTrangThai() != TrangThaiKy.CHUAN_BI
                ? "Kỳ đang ở trạng thái " + p.getTrangThai().getLabel() + " — chỉ xây dựng KPI khi kỳ ở trạng thái Chuẩn bị." : null;
        List<Map<String, Object>> inds = new ArrayList<>();
        if (b != null) for (ChiTieuKpi c : b.getChiTieus()) inds.add(Views.buildInd(c));
        return Json.obj("id", b == null ? null : Views.id(b.getMaBo()), "periodId", Views.id(p.getMaKy()),
                "employee", Views.empInfo(e), "status", setStatus(b), "indicators", inds,
                "locked", locked, "lockReason", reason, "period", Views.period(p));
    }

    private BoKpi editableSet(AuthUser u, String setId) {
        requireRole(u, VaiTro.NGUOI_QUAN_LY, VaiTro.BAN_LANH_DAO, VaiTro.BO_PHAN_NHAN_SU);
        BoKpi b = boKpiDao.find(parseId(setId));
        if (b == null) throw ApiException.notFound("Không tìm thấy bộ KPI.");
        if (!inScope(u, b.getNhanVien())) throw ApiException.forbidden("Nhân viên ngoài phạm vi quản lý.");
        if (b.getTrangThai() == TrangThaiBoKpi.DA_GIAO) throw ApiException.conflict("Bộ KPI đã giao, không thể sửa (BR08).").withCode("BR08");
        if (b.getKy().getTrangThai() != TrangThaiKy.CHUAN_BI) throw ApiException.conflict("Chỉ sửa bộ KPI khi kỳ ở trạng thái Chuẩn bị.");
        return b;
    }

    private record Ind(String name, NhomKpi nhom, String unit, HuongDanhGia huong, BigDecimal target, BigDecimal weight, int levels) {}

    private Ind validate(AuthUser u, JsonNode b) {
        String name = Json.text(b, "name");
        if (name == null || name.isEmpty()) throw ApiException.badRequest("Vui lòng nhập tên chỉ tiêu.");
        NhomKpi nhom = NhomKpi.fromCode(Json.text(b, "group"));
        if (nhom == null) throw ApiException.badRequest("Nhóm chỉ tiêu không hợp lệ.");
        if (nhom == NhomKpi.NHAN_SU && u.role() != VaiTro.BO_PHAN_NHAN_SU) throw ApiException.forbidden("Chỉ tiêu nhóm Nhân sự do Bộ phận nhân sự thiết lập.");
        String unit = Json.text(b, "unit");
        if (unit == null || unit.isEmpty()) throw ApiException.badRequest("Vui lòng chọn đơn vị.");
        HuongDanhGia h = HuongDanhGia.fromCode(Json.text(b, "direction"));
        if (h == null) throw ApiException.badRequest("Hướng đánh giá không hợp lệ.");
        BigDecimal target = Json.decimal(b, "target");
        if (target == null || target.signum() <= 0) throw ApiException.badRequest("Mục tiêu phải là số lớn hơn 0.");
        BigDecimal w = Json.decimal(b, "weight");
        if (w == null || w.stripTrailingZeros().scale() > 0 || w.compareTo(BigDecimal.ONE) < 0 || w.compareTo(KpiRules.HUNDRED) > 0) {
            throw ApiException.badRequest("Trọng số phải là số nguyên từ 1 đến 100.");
        }
        Integer levels = Json.integer(b, "levels");
        if (levels == null || (levels != 3 && levels != 5)) throw ApiException.badRequest("Thang mức đánh giá không hợp lệ.");
        return new Ind(name, nhom, unit, h, target.setScale(2, java.math.RoundingMode.HALF_UP), w, levels);
    }

    private void checkDuplicate(BoKpi b, String name, Integer selfId) {
        for (ChiTieuKpi c : b.getChiTieus()) {
            if (c.getTen().equalsIgnoreCase(name) && !c.getMaChiTieu().equals(selfId)) throw ApiException.conflict("Chỉ tiêu đã tồn tại trong bộ KPI.");
        }
    }

    public Map<String, Object> addIndicator(AuthUser u, String setId, JsonNode body) {
        BoKpi b = editableSet(u, setId);
        Ind d = validate(u, body);
        checkDuplicate(b, d.name(), -1);
        ChiTieuKpi c = KpiFactory.newIndicator(b, d.name(), null, d.nhom(), d.unit(), d.huong(), d.target(), d.weight(), d.levels());
        b.setTrangThai(TrangThaiBoKpi.NHAP);
        em.flush();
        return Views.buildInd(c);
    }

    private ChiTieuKpi indicator(BoKpi b, String indId) {
        Integer id = parseId(indId);
        for (ChiTieuKpi c : b.getChiTieus()) if (c.getMaChiTieu().equals(id)) return c;
        throw ApiException.notFound("Không tìm thấy chỉ tiêu.");
    }

    public Map<String, Object> updateIndicator(AuthUser u, String setId, String indId, JsonNode body) {
        BoKpi b = editableSet(u, setId);
        ChiTieuKpi c = indicator(b, indId);
        if (c.getNhom() == NhomKpi.NHAN_SU && u.role() != VaiTro.BO_PHAN_NHAN_SU) throw ApiException.forbidden("Chỉ tiêu này do Bộ phận nhân sự quản lý.");
        Ind d = validate(u, body);
        checkDuplicate(b, d.name(), c.getMaChiTieu());
        c.setTen(d.name());
        c.setNhom(d.nhom());
        c.setDonViDo(d.unit());
        c.setHuongDanhGia(d.huong());
        c.setMucTieu(d.target());
        c.setTrongSo(d.weight());
        KpiFactory.applyScale(c, d.levels());
        b.setTrangThai(TrangThaiBoKpi.NHAP);
        em.flush();
        return Views.buildInd(c);
    }

    public void deleteIndicator(AuthUser u, String setId, String indId) {
        BoKpi b = editableSet(u, setId);
        ChiTieuKpi c = indicator(b, indId);
        if (c.getNhom() == NhomKpi.NHAN_SU && u.role() != VaiTro.BO_PHAN_NHAN_SU) throw ApiException.forbidden("Chỉ tiêu này do Bộ phận nhân sự quản lý.");
        b.getChiTieus().remove(c);
        b.setTrangThai(TrangThaiBoKpi.NHAP);
    }

    public Map<String, Object> save(AuthUser u, String setId, String mode) {
        BoKpi b = editableSet(u, setId);
        KyDanhGia p = b.getKy();
        NhanVien e = b.getNhanVien();
        if ("complete".equals(mode)) {
            if (b.getChiTieus().isEmpty()) throw ApiException.badRequest("Bộ KPI chưa có chỉ tiêu.");
            KpiRules.Weights w = KpiRules.checkWeights(b.getChiTieus(), p.getTyTrongNhomNhanSu());
            if (!w.ok()) {
                throw ApiException.badRequest("Không thể lưu hoàn chỉnh: Chuyên môn " + Json.num(w.cm()) + "%/" + Json.num(w.needCm())
                        + "%, Nhân sự " + Json.num(w.ns()) + "%/" + Json.num(w.needNs()) + "%, Tổng " + Json.num(w.total()) + "%/100% (BR01, BR02).").withCode("BR01");
            }
            b.setTrangThai(TrangThaiBoKpi.HOAN_CHINH);
            return Json.obj("set", setResponse(b, p, e), "message", "Đã lưu hoàn chỉnh bộ KPI.");
        }
        if ("template".equals(mode)) {
            ViTri vt = e.getViTri();
            MauKpi m = mauKpiDao.findByViTri(vt.getMaViTri());
            if (m == null) {
                m = new MauKpi();
                m.setViTri(vt);
                m.setTenMau("Mẫu " + vt.getTen());
                mauKpiDao.persist(m);
            }
            m.getChiTieus().clear();
            for (ChiTieuKpi c : b.getChiTieus()) if (c.getNhom() != NhomKpi.NHAN_SU) KpiFactory.copyIndicator(c, m);
            return Json.obj("set", setResponse(b, p, e), "message", "Đã lưu thành mẫu cho vị trí " + vt.getTen() + ".");
        }
        return Json.obj("set", setResponse(b, p, e), "message", "Đã lưu nháp.");
    }

    public Map<String, Object> init(AuthUser u, String setId, String source) {
        BoKpi b = editableSet(u, setId);
        KyDanhGia p = b.getKy();
        NhanVien e = b.getNhanVien();
        List<ChiTieuKpi> src;
        if ("previous".equals(source)) {
            BoKpi prev = boKpiDao.findLatestAssignedBefore(e.getMaNhanVien(), p.getNgayBatDau());
            if (prev == null) throw ApiException.notFound("Nhân viên chưa có bộ KPI ở kỳ trước.");
            src = prev.getChiTieus();
        } else {
            MauKpi m = mauKpiDao.findByViTri(e.getViTri().getMaViTri());
            if (m == null) throw ApiException.notFound("Chưa có mẫu KPI cho vị trí " + e.getViTri().getTen() + ".");
            src = m.getChiTieus();
        }
        b.getChiTieus().removeIf(c -> c.getNhom() != NhomKpi.NHAN_SU);   // giữ chỉ tiêu nhóm nhân sự
        for (ChiTieuKpi c : new ArrayList<>(src)) if (c.getNhom() != NhomKpi.NHAN_SU) KpiFactory.copyIndicator(c, b);
        b.setTrangThai(TrangThaiBoKpi.NHAP);
        em.flush();
        return Json.obj("set", setResponse(b, p, e),
                "message", "previous".equals(source) ? "Đã khởi tạo từ kỳ trước." : "Đã khởi tạo từ mẫu.");
    }
}
