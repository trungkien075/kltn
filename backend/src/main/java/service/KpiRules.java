package service;

import entity.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Quy tắc nghiệp vụ thuần (BR03, BR04, BR10): sinh thang mức, quy đổi điểm, tổng điểm, kiểm tra trọng số.
 * Mức đánh giá lưu theo giá trị tuyệt đối: [tu, den) với chỉ tiêu "càng cao càng tốt",
 * (tu, den] với "càng thấp càng tốt"; null = không giới hạn.
 */
public final class KpiRules {
    private KpiRules() {}

    public static final BigDecimal HUNDRED = new BigDecimal("100");

    public record Muc(BigDecimal tu, BigDecimal den, int diem) {}
    public record GradeDef(String code, String label, BigDecimal min) {}

    public static final List<GradeDef> DEFAULT_GRADES = List.of(
            new GradeDef("A", "Xuất sắc", new BigDecimal("4.5")),
            new GradeDef("B", "Tốt", new BigDecimal("3.5")),
            new GradeDef("C", "Đạt yêu cầu", new BigDecimal("2.5")),
            new GradeDef("D", "Cần cải thiện", new BigDecimal("1.5")),
            new GradeDef("E", "Không đạt", BigDecimal.ONE));

    /** Ngưỡng theo tỷ lệ đạt mục tiêu: {từ, đến, điểm}. */
    private static final String[][] S5 = {
            {null, "0.6", "1"}, {"0.6", "0.8", "2"}, {"0.8", "1.0", "3"}, {"1.0", "1.2", "4"}, {"1.2", null, "5"}};
    private static final String[][] S3 = {
            {null, "0.8", "1"}, {"0.8", "1.0", "3"}, {"1.0", null, "5"}};

    public static List<Muc> buildScale(BigDecimal target, HuongDanhGia huong, int levels) {
        List<Muc> out = new ArrayList<>();
        for (String[] r : levels == 3 ? S3 : S5) {
            BigDecimal from = r[0] == null ? null : new BigDecimal(r[0]);
            BigDecimal to = r[1] == null ? null : new BigDecimal(r[1]);
            int diem = Integer.parseInt(r[2]);
            BigDecimal tu;
            BigDecimal den;
            if (huong == HuongDanhGia.TOI_THIEU_HOA) {
                tu = to == null ? null : target.divide(to, 2, RoundingMode.HALF_UP);
                den = from == null ? null : target.divide(from, 2, RoundingMode.HALF_UP);
            } else {
                tu = from == null ? null : target.multiply(from).setScale(2, RoundingMode.HALF_UP);
                den = to == null ? null : target.multiply(to).setScale(2, RoundingMode.HALF_UP);
            }
            out.add(new Muc(tu, den, diem));
        }
        return out;
    }

    /** Quy đổi kết quả sang điểm theo thang mức (BR03). null nếu không rơi vào mức nào. */
    public static Integer scoreOf(HuongDanhGia huong, List<Muc> mucs, BigDecimal v) {
        if (v == null) return null;
        for (Muc m : mucs) {
            boolean ok = huong == HuongDanhGia.TOI_THIEU_HOA
                    ? (m.tu() == null || v.compareTo(m.tu()) > 0) && (m.den() == null || v.compareTo(m.den()) <= 0)
                    : (m.tu() == null || v.compareTo(m.tu()) >= 0) && (m.den() == null || v.compareTo(m.den()) < 0);
            if (ok) return m.diem();
        }
        return null;
    }

    /** Điểm tổng = Σ(điểm × trọng số)/100, làm tròn 2 chữ số (BR04). null nếu thiếu điểm. */
    public static BigDecimal totalScore(List<Integer> scores, List<BigDecimal> weights) {
        BigDecimal sum = BigDecimal.ZERO;
        for (int i = 0; i < scores.size(); i++) {
            if (scores.get(i) == null) return null;
            sum = sum.add(BigDecimal.valueOf(scores.get(i)).multiply(weights.get(i)).divide(HUNDRED, 6, RoundingMode.HALF_UP));
        }
        return sum.setScale(2, RoundingMode.HALF_UP);
    }

    /** Tỷ lệ đạt mục tiêu (1 = đạt đúng mục tiêu). */
    public static Double achievement(HuongDanhGia huong, BigDecimal target, BigDecimal value) {
        if (value == null || target == null || target.signum() == 0) return null;
        if (huong == HuongDanhGia.TOI_THIEU_HOA) {
            return value.signum() <= 0 ? 2.0 : target.doubleValue() / value.doubleValue();
        }
        return value.doubleValue() / target.doubleValue();
    }

    /** Trạng thái chỉ tiêu khi theo dõi (BR10): none | doing | risk | reached. */
    public static String statusOf(ChiTieuDuocGiao c) {
        BanGhiCapNhat l = latest(c);
        if (l == null) return "none";
        Double r = achievement(c.getHuongDanhGia(), c.getMucTieu(), l.getGiaTri());
        if (r == null) return "doing";
        if (r >= 1) return "reached";
        if (r < 0.6) return "risk";
        return "doing";
    }

    /** Bản ghi cập nhật mới nhất = kết quả hiện tại (BR09). */
    public static BanGhiCapNhat latest(ChiTieuDuocGiao c) {
        List<BanGhiCapNhat> l = c.getCapNhats();
        return l.isEmpty() ? null : l.get(l.size() - 1);
    }

    public static List<Muc> toMucs(ChiTieuDuocGiao c) {
        List<Muc> out = new ArrayList<>();
        for (MucDanhGiaDuocGiao m : c.getMucs()) out.add(new Muc(m.getGiaTriTu(), m.getGiaTriDen(), m.getDiem()));
        return out;
    }

    /** Kiểm tra trọng số theo nhóm (BR01, BR02). */
    public static Weights checkWeights(List<ChiTieuKpi> list, BigDecimal tyTrongNhanSu) {
        BigDecimal cm = BigDecimal.ZERO;
        BigDecimal ns = BigDecimal.ZERO;
        for (ChiTieuKpi c : list) {
            if (c.getNhom() == NhomKpi.NHAN_SU) ns = ns.add(c.getTrongSo()); else cm = cm.add(c.getTrongSo());
        }
        BigDecimal needCm = HUNDRED.subtract(tyTrongNhanSu);
        boolean ok = cm.compareTo(needCm) == 0 && ns.compareTo(tyTrongNhanSu) == 0;
        return new Weights(cm, ns, needCm, tyTrongNhanSu, ok);
    }

    public record Weights(BigDecimal cm, BigDecimal ns, BigDecimal needCm, BigDecimal needNs, boolean ok) {
        public BigDecimal total() { return cm.add(ns); }
    }

    /** Xếp loại theo bảng ngưỡng của kỳ: mức có diemTu lớn nhất mà điểm >= diemTu. */
    public static MucXepLoai gradeOf(BigDecimal score, List<MucXepLoai> grades) {
        if (score == null || grades.isEmpty()) return null;
        List<MucXepLoai> sorted = new ArrayList<>(grades);
        sorted.sort((a, b) -> b.getDiemTu().compareTo(a.getDiemTu()));
        for (MucXepLoai g : sorted) if (score.compareTo(g.getDiemTu()) >= 0) return g;
        return sorted.get(sorted.size() - 1);
    }
}
