package service;

import entity.*;
import jakarta.persistence.EntityManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Dịch vụ tính điểm: quy đổi điểm từng chỉ tiêu (BR03), điểm tổng và xếp loại (BR04). */
public class ScoringService extends BaseService {
    public ScoringService(EntityManager em) { super(em); }

    public Integer quyDoiDiem(ChiTieuDuocGiao c, BigDecimal value) {
        return KpiRules.scoreOf(c.getHuongDanhGia(), KpiRules.toMucs(c), value);
    }

    /** Tính điểm và điểm có trọng số cho các chỉ tiêu của một nhóm đã có đánh giá. */
    public void tinhDiemNhom(BanGhiGiaoKpi r, NhomKpi g) {
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            DanhGiaChiTieu d = c.getDanhGia();
            if (c.getNhom() != g || d == null || d.getGiaTriXacNhan() == null) continue;
            Integer s = quyDoiDiem(c, d.getGiaTriXacNhan());
            d.setDiem(s);
            d.setDiemCoTrongSo(s == null ? null
                    : BigDecimal.valueOf(s).multiply(c.getTrongSo()).divide(KpiRules.HUNDRED, 3, RoundingMode.HALF_UP));
        }
    }

    /** Khi đủ hai nhóm: điểm tổng = Σ điểm có trọng số, xếp loại theo bảng của kỳ, lưu KetQuaCuoiKy. */
    public KetQuaCuoiKy tinhDiemTongVaXepLoai(BanGhiGiaoKpi r) {
        List<Integer> scores = new ArrayList<>();
        List<BigDecimal> weights = new ArrayList<>();
        for (ChiTieuDuocGiao c : r.getChiTieus()) {
            DanhGiaChiTieu d = c.getDanhGia();
            if (d == null) return null;
            scores.add(d.getDiem());
            weights.add(c.getTrongSo());
        }
        BigDecimal total = KpiRules.totalScore(scores, weights);
        if (total == null) return null;

        KetQuaCuoiKy k = ketQuaDao.findByBanGhi(r.getMaBanGhi());
        boolean isNew = (k == null);
        if (isNew) {
            k = new KetQuaCuoiKy();
            k.setBanGhi(r);
        }
        k.setTongDiem(total);
        k.setThoiDiemTinh(LocalDateTime.now());
        k.setTrangThai(TrangThaiKetQua.HOAN_TAT);
        k.setMucXepLoai(KpiRules.gradeOf(total, r.getKy().getMucXepLoais()));
        if (isNew) ketQuaDao.persist(k);
        return k;
    }

    /** Đóng kỳ khi chưa có điểm tổng: đánh dấu "Không đánh giá", không mặc định 0 điểm. */
    public void danhDauKhongDanhGia(BanGhiGiaoKpi r) {
        KetQuaCuoiKy k = ketQuaDao.findByBanGhi(r.getMaBanGhi());
        if (k != null && k.getTrangThai() == TrangThaiKetQua.HOAN_TAT) return;
        boolean isNew = (k == null);
        if (isNew) {
            k = new KetQuaCuoiKy();
            k.setBanGhi(r);
        }
        k.setTongDiem(null);
        k.setMucXepLoai(null);
        k.setThoiDiemTinh(LocalDateTime.now());
        k.setTrangThai(TrangThaiKetQua.KHONG_DANH_GIA);
        if (isNew) ketQuaDao.persist(k);
    }
}