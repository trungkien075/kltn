import entity.HuongDanhGia;
import org.junit.jupiter.api.Test;
import service.KpiRules;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class KpiRulesTest {
    private static BigDecimal bd(String s) { return new BigDecimal(s); }

    @Test
    void scaleUp5Levels() {
        List<KpiRules.Muc> m = KpiRules.buildScale(bd("2"), HuongDanhGia.TOI_DA_HOA, 5);
        assertEquals(5, m.size());
        assertEquals(Integer.valueOf(1), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("1.0")));
        assertEquals(Integer.valueOf(3), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("1.9")));
        assertEquals(Integer.valueOf(4), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("2")));
        assertEquals(Integer.valueOf(5), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("2.4")));
    }

    @Test
    void scaleDown5Levels() {
        List<KpiRules.Muc> m = KpiRules.buildScale(bd("3"), HuongDanhGia.TOI_THIEU_HOA, 5);
        assertEquals(Integer.valueOf(5), KpiRules.scoreOf(HuongDanhGia.TOI_THIEU_HOA, m, bd("0")));
        assertEquals(Integer.valueOf(5), KpiRules.scoreOf(HuongDanhGia.TOI_THIEU_HOA, m, bd("2")));
        assertEquals(Integer.valueOf(4), KpiRules.scoreOf(HuongDanhGia.TOI_THIEU_HOA, m, bd("3")));
        assertEquals(Integer.valueOf(2), KpiRules.scoreOf(HuongDanhGia.TOI_THIEU_HOA, m, bd("4")));
        assertEquals(Integer.valueOf(1), KpiRules.scoreOf(HuongDanhGia.TOI_THIEU_HOA, m, bd("6")));
    }

    @Test
    void scale3Levels() {
        List<KpiRules.Muc> m = KpiRules.buildScale(bd("100"), HuongDanhGia.TOI_DA_HOA, 3);
        assertEquals(Integer.valueOf(1), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("79")));
        assertEquals(Integer.valueOf(3), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("80")));
        assertEquals(Integer.valueOf(5), KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, bd("100")));
        assertNull(KpiRules.scoreOf(HuongDanhGia.TOI_DA_HOA, m, null));
    }

    @Test
    void totalScoreByWeight() {
        BigDecimal t = KpiRules.totalScore(List.of(3, 3, 5), List.of(bd("65"), bd("25"), bd("10")));
        assertEquals(0, t.compareTo(bd("3.20")));
        assertNull(KpiRules.totalScore(java.util.Arrays.asList(3, null), List.of(bd("50"), bd("50"))));
    }
}
