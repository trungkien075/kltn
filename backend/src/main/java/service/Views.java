package service;

import config.AppConfig;
import config.Json;
import entity.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Chuyển entity sang JSON theo đúng hợp đồng trong README / mock.js (id luôn là chuỗi). */
public final class Views {
    private Views() {}

    public static String id(Integer i) { return i == null ? null : String.valueOf(i); }

    public static Map<String, Object> empInfo(NhanVien e) {
        NhanVien m = e.getQuanLyTrucTiep();
        NhanVien n = e.getQuanLyKeTiep();
        return Json.obj(
                "id", id(e.getMaNhanVien()), "code", e.getMa(), "name", e.getHoTen(), "email", e.getEmail(),
                "status", e.getTrangThai().getCode(),
                "deptId", id(e.getPhongBan().getMaPhongBan()), "deptName", e.getPhongBan().getTen(),
                "posId", id(e.getViTri().getMaViTri()), "positionName", e.getViTri().getTen(),
                "managerId", m == null ? null : id(m.getMaNhanVien()), "managerName", m == null ? "" : m.getHoTen(),
                "nextManagerId", n == null ? null : id(n.getMaNhanVien()), "nextManagerName", n == null ? null : n.getHoTen());
    }

    public static Map<String, Object> period(KyDanhGia p) {
        List<Map<String, Object>> grades = new ArrayList<>();
        for (MucXepLoai g : p.getMucXepLoais()) {
            grades.add(Json.obj("code", g.getMaLoai(), "label", g.getTenLoai(),
                    "min", Json.num(g.getDiemTu()), "max", Json.num(g.getDiemDen())));
        }
        return Json.obj(
                "id", id(p.getMaKy()), "name", p.getTenKy(), "type", p.getLoaiKy().getLabel(),
                "start", p.getNgayBatDau().toString(), "end", p.getNgayKetThuc().toString(),
                "updateDeadline", p.getHanCapNhat().toString(), "evalDeadline", p.getHanDanhGia().toString(),
                "profRatio", Json.num(KpiRules.HUNDRED.subtract(p.getTyTrongNhomNhanSu())),
                "hrRatio", Json.num(p.getTyTrongNhomNhanSu()),
                "status", p.getTrangThai().getCode(), "grades", grades);
    }

    /** Chỉ tiêu ở bộ KPI đang xây dựng. */
    public static Map<String, Object> buildInd(ChiTieuKpi c) {
        return Json.obj(
                "id", id(c.getMaChiTieu()), "name", c.getTen(), "group", c.getNhom().getCode(),
                "unit", c.getDonViDo(), "direction", c.getHuongDanhGia().getCode(),
                "target", Json.num(c.getMucTieu()), "weight", Json.num(c.getTrongSo()),
                "levels", c.getMucs().size(), "hrManaged", c.getNhom() == NhomKpi.NHAN_SU);
    }

    /** Chỉ tiêu đã giao kèm kết quả hiện tại, lịch sử, trạng thái và đánh giá (nếu có). */
    public static Map<String, Object> assignedInd(ChiTieuDuocGiao c) {
        BanGhiCapNhat latest = KpiRules.latest(c);
        List<Map<String, Object>> history = new ArrayList<>();
        for (BanGhiCapNhat h : c.getCapNhats()) {
            history.add(Json.obj("value", Json.num(h.getGiaTri()), "date", h.getNgayCapNhat().toString(),
                    "note", h.getGhiChu() == null ? "" : h.getGhiChu(),
                    "evidenceUrl", h.getLienKetMinhChung() == null ? "" : h.getLienKetMinhChung(),
                    "at", h.getThoiDiemCapNhat().toString()));
        }
        DanhGiaChiTieu d = c.getDanhGia();
        Map<String, Object> m = Json.obj(
                "id", id(c.getMaChiTieuGiao()), "name", c.getTen(), "group", c.getNhom().getCode(),
                "unit", c.getDonViDo(), "direction", c.getHuongDanhGia().getCode(),
                "target", Json.num(c.getMucTieu()), "weight", Json.num(c.getTrongSo()),
                "levels", c.getMucs().size(), "hrManaged", c.getNhom() == NhomKpi.NHAN_SU,
                "result", latest == null ? null : Json.num(latest.getGiaTri()),
                "resultDate", latest == null ? null : latest.getNgayCapNhat().toString(),
                "history", history, "status", KpiRules.statusOf(c));
        m.put("evaluation", d == null ? null : evaluation(d));
        return m;
    }

    public static Map<String, Object> evaluation(DanhGiaChiTieu d) {
        return Json.obj("decision", d.isDaDieuChinh() ? "adjust" : "keep",
                "adjusted", Json.num(d.getGiaTriXacNhan()),
                "comment", d.getNhanXet() == null ? "" : d.getNhanXet(),
                "score", d.getDiem());
    }

    public static Map<String, Object> account(TaiKhoan a) {
        NhanVien e = a.getNhanVien();
        return Json.obj("id", id(a.getMaTaiKhoan()), "username", a.getTenDangNhap(),
                "employeeId", id(e.getMaNhanVien()), "employeeName", e.getHoTen(), "employeeCode", e.getMa(),
                "deptName", e.getPhongBan().getTen(), "positionName", e.getViTri().getTen(),
                "role", a.getVaiTro().getCode(), "roleLabel", a.getVaiTro().getLabel(),
                "status", a.getTrangThai().getCode(), "mustChange", a.isPhaiDoiMatKhau());
    }

    public static Map<String, Object> notice(ThongBao t) {
        return Json.obj("id", id(t.getMaThongBao()), "text", t.getNoiDung(),
                "time", timeLabel(t.getThoiDiemTao()), "read", t.isDaDoc());
    }

    private static String timeLabel(LocalDateTime t) {
        LocalDate d = t.toLocalDate();
        LocalDate today = LocalDate.now(AppConfig.ZONE);
        if (d.equals(today)) return "Hôm nay";
        if (d.equals(today.minusDays(1))) return "Hôm qua";
        return d.format(DateTimeFormatter.ofPattern("dd/MM"));
    }
}
