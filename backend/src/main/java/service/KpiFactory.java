package service;

import entity.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Dựng/sao chép đối tượng KPI: chỉ tiêu + thang mức, bộ KPI -> bản ghi giao (BR08), bảng xếp loại. */
public final class KpiFactory {
    private KpiFactory() {}

    public static ChiTieuKpi newIndicator(BoChiTieu bo, String ten, String moTa, NhomKpi nhom, String unit,
                                          HuongDanhGia huong, BigDecimal target, BigDecimal weight, int levels) {
        ChiTieuKpi c = new ChiTieuKpi();
        c.setBo(bo);
        c.setTen(ten);
        c.setMoTa(moTa);
        c.setNhom(nhom);
        c.setDonViDo(unit);
        c.setHuongDanhGia(huong);
        c.setMucTieu(target);
        c.setTrongSo(weight);
        applyScale(c, levels);
        bo.getChiTieus().add(c);
        return c;
    }

    /** Sinh lại các MucDanhGia từ mục tiêu, hướng đánh giá và số mức (3 hoặc 5). */
    public static void applyScale(ChiTieuKpi c, int levels) {
        c.getMucs().clear();
        for (KpiRules.Muc m : KpiRules.buildScale(c.getMucTieu(), c.getHuongDanhGia(), levels)) {
            MucDanhGia x = new MucDanhGia();
            x.setChiTieu(c);
            x.setGiaTriTu(m.tu());
            x.setGiaTriDen(m.den());
            x.setDiem(m.diem());
            c.getMucs().add(x);
        }
    }

    public static ChiTieuKpi copyIndicator(ChiTieuKpi s, BoChiTieu bo) {
        ChiTieuKpi c = new ChiTieuKpi();
        c.setBo(bo);
        c.setTen(s.getTen());
        c.setMoTa(s.getMoTa());
        c.setNhom(s.getNhom());
        c.setDonViDo(s.getDonViDo());
        c.setHuongDanhGia(s.getHuongDanhGia());
        c.setMucTieu(s.getMucTieu());
        c.setTrongSo(s.getTrongSo());
        for (MucDanhGia m : s.getMucs()) {
            MucDanhGia x = new MucDanhGia();
            x.setChiTieu(c);
            x.setGiaTriTu(m.getGiaTriTu());
            x.setGiaTriDen(m.getGiaTriDen());
            x.setDiem(m.getDiem());
            c.getMucs().add(x);
        }
        bo.getChiTieus().add(c);
        return c;
    }

    /** BR08: sao chép nguyên trạng bộ KPI thành bản ghi giao độc lập; đặt bộ KPI sang "Đã giao". */
    public static BanGhiGiaoKpi toAssigned(BoKpi b, NhanVien giver) {
        BanGhiGiaoKpi r = new BanGhiGiaoKpi();
        r.setKy(b.getKy());
        r.setNhanVien(b.getNhanVien());
        r.setNguoiGiao(giver);
        r.setBoKpi(b);
        r.setThoiDiemGiao(LocalDateTime.now());
        for (ChiTieuKpi s : b.getChiTieus()) {
            ChiTieuDuocGiao x = new ChiTieuDuocGiao();
            x.setBanGhi(r);
            x.setTen(s.getTen());
            x.setMoTa(s.getMoTa());
            x.setDonViDo(s.getDonViDo());
            x.setNhom(s.getNhom());
            x.setTrongSo(s.getTrongSo());
            x.setMucTieu(s.getMucTieu());
            x.setHuongDanhGia(s.getHuongDanhGia());
            for (MucDanhGia m : s.getMucs()) {
                MucDanhGiaDuocGiao y = new MucDanhGiaDuocGiao();
                y.setChiTieu(x);
                y.setGiaTriTu(m.getGiaTriTu());
                y.setGiaTriDen(m.getGiaTriDen());
                y.setDiem(m.getDiem());
                x.getMucs().add(y);
            }
            r.getChiTieus().add(x);
        }
        b.setTrangThai(TrangThaiBoKpi.DA_GIAO);
        return r;
    }

    /** Bảng xếp loại của kỳ: diemDen của mức i = diemTu của mức liền trên (mức cao nhất đến 5). */
    public static void setGrades(KyDanhGia ky, List<KpiRules.GradeDef> grades) {
        ky.getMucXepLoais().clear();
        for (int i = 0; i < grades.size(); i++) {
            KpiRules.GradeDef g = grades.get(i);
            MucXepLoai m = new MucXepLoai();
            m.setKy(ky);
            m.setMaLoai(g.code());
            m.setTenLoai(g.label());
            m.setDiemTu(g.min());
            m.setDiemDen(i == 0 ? new BigDecimal("5") : grades.get(i - 1).min());
            ky.getMucXepLoais().add(m);
        }
    }
}
