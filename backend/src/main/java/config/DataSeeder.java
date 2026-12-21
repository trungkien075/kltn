package config;

import entity.*;
import jakarta.persistence.EntityManager;
import service.AuthService;
import service.KpiFactory;
import service.KpiRules;
import service.ScoringService;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Nạp dữ liệu mẫu (giống mock.js) khi DB còn trống: phòng ban, nhân viên, tài khoản, 4 kỳ, KPI đã giao, kết quả kỳ cũ. */
public final class DataSeeder {
    private DataSeeder() {}

    public static void seedIfEmpty() {
        EntityManager em = JpaUtil.createEntityManager();
        try {
            em.getTransaction().begin();
            long n = em.createQuery("select count(d) from PhongBan d", Long.class).getSingleResult();
            if (n > 0) { em.getTransaction().rollback(); return; }
            new Seeder(em).run();
            em.getTransaction().commit();
            System.out.println("[seed] Đã nạp dữ liệu mẫu. Mật khẩu mọi tài khoản: " + AppConfig.DEFAULT_PASSWORD);
        } catch (RuntimeException e) {
            if (em.getTransaction().isActive()) em.getTransaction().rollback();
            throw e;
        } finally {
            em.close();
        }
    }

    private record Spec(String ten, NhomKpi nhom, String unit, HuongDanhGia h, String target, int weight, int levels) {}

    private static final class Seeder {
        private final EntityManager em;
        private final ScoringService scoring;
        private final Map<String, PhongBan> depts = new HashMap<>();
        private final Map<String, ViTri> poss = new HashMap<>();
        private final Map<String, NhanVien> emps = new HashMap<>();

        private static final Spec HR = new Spec("Hoàn thành đào tạo nội bộ", NhomKpi.NHAN_SU, "%", HuongDanhGia.TOI_DA_HOA, "100", 10, 3);
        private static final List<Spec> P1 = List.of(
                new Spec("Doanh thu dự án", NhomKpi.CHUYEN_MON, "tỷ đồng", HuongDanhGia.TOI_DA_HOA, "2", 30, 5),
                new Spec("Tỷ lệ hoàn thành đúng hạn", NhomKpi.CHUYEN_MON, "%", HuongDanhGia.TOI_DA_HOA, "95", 30, 5),
                new Spec("Số bug nghiêm trọng", NhomKpi.CHUYEN_MON, "bug", HuongDanhGia.TOI_THIEU_HOA, "3", 30, 5));
        private static final List<Spec> P2 = List.of(
                new Spec("Số test case thực thi", NhomKpi.CHUYEN_MON, "test case", HuongDanhGia.TOI_DA_HOA, "400", 30, 5),
                new Spec("Tỷ lệ lỗi phát hiện trước release", NhomKpi.CHUYEN_MON, "%", HuongDanhGia.TOI_DA_HOA, "90", 30, 5),
                new Spec("Tỷ lệ hoàn thành đúng hạn", NhomKpi.CHUYEN_MON, "%", HuongDanhGia.TOI_DA_HOA, "95", 30, 5));
        private static final List<Spec> P3 = List.of(
                new Spec("Tài liệu đặc tả được duyệt", NhomKpi.CHUYEN_MON, "tài liệu", HuongDanhGia.TOI_DA_HOA, "6", 40, 5),
                new Spec("Tỷ lệ yêu cầu thay đổi sau chốt", NhomKpi.CHUYEN_MON, "%", HuongDanhGia.TOI_THIEU_HOA, "10", 20, 5),
                new Spec("Mức hài lòng của khách hàng", NhomKpi.CHUYEN_MON, "điểm", HuongDanhGia.TOI_DA_HOA, "4", 30, 5));

        Seeder(EntityManager em) { this.em = em; this.scoring = new ScoringService(em); }

        private static List<Spec> withHr(List<Spec> l) { List<Spec> x = new ArrayList<>(l); x.add(HR); return x; }

        void run() {
            seedOrg();
            seedAccounts();
            seedTemplates();
            KyDanhGia q2 = period("Quý 2/2026", "2026-04-01", "2026-06-30", "2026-06-15", "2026-06-25", TrangThaiKy.DA_DONG, true);
            KyDanhGia q3 = period("Quý 3/2026", "2026-07-01", "2026-09-30", "2026-09-15", "2026-09-25", TrangThaiKy.DA_DONG, true);
            KyDanhGia q4 = period("Quý 4/2026", "2026-10-01", "2026-12-31", "2026-12-15", "2026-12-25", TrangThaiKy.DANG_THUC_HIEN, false);
            KyDanhGia q1 = period("Quý 1/2027", "2027-01-01", "2027-03-31", "2027-03-15", "2027-03-25", TrangThaiKy.CHUAN_BI, false);
            seedClosed(q2, q3);
            seedRunning(q4);
            seedPrep(q1);
            seedNotices();
        }

        /* ---------- tổ chức ---------- */
        private void seedOrg() {
            dept("ERP", "Khối ERP", "Giải pháp quản trị doanh nghiệp");
            dept("ITS", "Khối ITS", "Dịch vụ công nghệ thông tin");
            dept("DAI", "Khối Data - AI", "Dữ liệu và trí tuệ nhân tạo");
            dept("SC", "Khối Smart City", "Giải pháp đô thị thông minh");
            dept("HR", "Phòng Nhân sự", "Quản trị nguồn nhân lực");
            dept("BOD", "Ban lãnh đạo", "Ban giám đốc công ty");
            pos("DEV", "Developer", "Phát triển phần mềm");
            pos("TEST", "Tester", "Kiểm thử phần mềm");
            pos("BA", "BA", "Phân tích nghiệp vụ");
            pos("PM", "Project Manager", "Quản lý kế hoạch, nguồn lực, tiến độ và chất lượng dự án");
            pos("HRS", "Chuyên viên nhân sự", "Nghiệp vụ nhân sự");
            pos("DIR", "Giám đốc", "Điều hành");
            emp("e1", "NV001", "Nguyễn Văn A", "a.nguyenvan@cmc.com.vn", "ERP", "PM");
            emp("e2", "NV002", "Trần Thị B", "b.tranthi@cmc.com.vn", "ERP", "DEV");
            emp("e3", "NV003", "Lê Văn C", "c.levan@cmc.com.vn", "ITS", "TEST");
            emp("e4", "NV004", "Phạm Văn D", "d.phamvan@cmc.com.vn", "ERP", "DEV");
            emp("e5", "NV005", "Hoàng Thị E", "e.hoangthi@cmc.com.vn", "ERP", "BA");
            emp("e6", "NV007", "Vũ Văn F", "f.vuvan@cmc.com.vn", "ERP", "BA");
            emp("e7", "NV008", "Đặng Văn I", "i.dangvan@cmc.com.vn", "ERP", "DEV");
            emp("e8", "NV009", "Bùi Thị K", "k.buithi@cmc.com.vn", "ITS", "TEST");
            emp("e9", "NV010", "Đỗ Văn G", "g.dovan@cmc.com.vn", "ITS", "PM");
            emp("e10", "NV011", "Trịnh Văn L", "l.trinhvan@cmc.com.vn", "BOD", "DIR");
            emp("e11", "NV012", "Ngô Thị M", "m.ngothi@cmc.com.vn", "HR", "HRS");
            for (String k : new String[]{"e2", "e3", "e4", "e5", "e6", "e7", "e8"}) emps.get(k).setQuanLyTrucTiep(emps.get("e1"));
            for (String k : new String[]{"e1", "e9", "e11"}) {
                emps.get(k).setQuanLyTrucTiep(emps.get("e10"));
                emps.get(k).setQuanLyLaBanLanhDao(true);   // BR06
            }
        }

        private void dept(String ma, String ten, String moTa) {
            PhongBan d = new PhongBan(); d.setMa(ma); d.setTen(ten); d.setMoTa(moTa); em.persist(d); depts.put(ma, d);
        }

        private void pos(String ma, String ten, String moTa) {
            ViTri v = new ViTri(); v.setMa(ma); v.setTen(ten); v.setMoTa(moTa); em.persist(v); poss.put(ma, v);
        }

        private void emp(String key, String ma, String ten, String email, String dept, String pos) {
            NhanVien e = new NhanVien();
            e.setMa(ma); e.setHoTen(ten); e.setEmail(email); e.setPhongBan(depts.get(dept)); e.setViTri(poss.get(pos));
            em.persist(e);
            emps.put(key, e);
        }

        private void seedAccounts() {
            String hash = AuthService.hash(AppConfig.DEFAULT_PASSWORD);
            acct("nva", "e1", VaiTro.NGUOI_QUAN_LY, TrangThaiTaiKhoan.HOAT_DONG, hash);
            acct("tttb", "e2", VaiTro.NHAN_VIEN, TrangThaiTaiKhoan.HOAT_DONG, hash);
            acct("lvc", "e3", VaiTro.NHAN_VIEN, TrangThaiTaiKhoan.BI_KHOA, hash);
            acct("ntm", "e11", VaiTro.BO_PHAN_NHAN_SU, TrangThaiTaiKhoan.HOAT_DONG, hash);
            acct("tvl", "e10", VaiTro.BAN_LANH_DAO, TrangThaiTaiKhoan.HOAT_DONG, hash);
            acct("pvd", "e4", VaiTro.NHAN_VIEN, TrangThaiTaiKhoan.HOAT_DONG, hash);
        }

        private void acct(String user, String emp, VaiTro role, TrangThaiTaiKhoan st, String hash) {
            TaiKhoan a = new TaiKhoan();
            a.setNhanVien(emps.get(emp)); a.setTenDangNhap(user); a.setMatKhauMaHoa(hash);
            a.setVaiTro(role); a.setTrangThai(st); a.setPhaiDoiMatKhau(false);
            em.persist(a);
        }

        /* ---------- mẫu KPI theo vị trí ---------- */
        private void seedTemplates() {
            template("DEV", P1);
            template("TEST", P2);
            template("BA", P3);
        }

        private void template(String posKey, List<Spec> specs) {
            MauKpi m = new MauKpi();
            m.setViTri(poss.get(posKey));
            m.setTenMau("Mẫu " + poss.get(posKey).getTen());
            for (Spec s : specs) addInd(m, s);
            em.persist(m);
        }

        private ChiTieuKpi addInd(BoChiTieu bo, Spec s) {
            return KpiFactory.newIndicator(bo, s.ten(), null, s.nhom(), s.unit(), s.h(), new BigDecimal(s.target()), new BigDecimal(s.weight()), s.levels());
        }

        /* ---------- kỳ ---------- */
        private KyDanhGia period(String name, String start, String end, String upd, String eval, TrangThaiKy st, boolean oldGrades) {
            KyDanhGia k = new KyDanhGia();
            k.setTenKy(name); k.setLoaiKy(LoaiKy.QUY);
            k.setNgayBatDau(LocalDate.parse(start)); k.setNgayKetThuc(LocalDate.parse(end));
            k.setHanCapNhat(LocalDate.parse(upd)); k.setHanDanhGia(LocalDate.parse(eval));
            k.setTyTrongNhomNhanSu(new BigDecimal("10")); k.setTrangThai(st);
            KpiFactory.setGrades(k, oldGrades ? List.of(
                    new KpiRules.GradeDef("A", "Xuất sắc", new BigDecimal("4.0")),
                    new KpiRules.GradeDef("B", "Tốt", new BigDecimal("3.5")),
                    new KpiRules.GradeDef("C", "Đạt yêu cầu", new BigDecimal("2.5")),
                    new KpiRules.GradeDef("D", "Chưa đạt", BigDecimal.ONE)) : KpiRules.DEFAULT_GRADES);
            em.persist(k);
            return k;
        }

        private BoKpi buildSet(KyDanhGia ky, String empKey, TrangThaiBoKpi st, List<Spec> specs) {
            BoKpi b = new BoKpi();
            b.setKy(ky); b.setNhanVien(emps.get(empKey)); b.setTrangThai(st);
            for (Spec s : specs) addInd(b, s);
            em.persist(b);
            return b;
        }

        private BanGhiGiaoKpi assign(BoKpi b) {
            BanGhiGiaoKpi r = KpiFactory.toAssigned(b, b.getNhanVien().getQuanLyTrucTiep());
            em.persist(r);
            return r;
        }

        private void upd(BanGhiGiaoKpi r, int idx, String value, String date, String note) {
            if (value == null) return;
            ChiTieuDuocGiao c = r.getChiTieus().get(idx);
            BanGhiCapNhat u = new BanGhiCapNhat();
            u.setChiTieu(c); u.setGiaTri(new BigDecimal(value)); u.setGhiChu(note);
            u.setNgayCapNhat(LocalDate.parse(date)); u.setThoiDiemCapNhat(LocalDateTime.parse(date + "T09:00:00"));
            c.getCapNhats().add(u);
        }

        /* ---------- kỳ đã đóng: đánh giá đủ hai nhóm và tính điểm thật ---------- */
        private void seedClosed(KyDanhGia q2, KyDanhGia q3) {
            // Trần Thị B – Quý 3 theo thiết kế (65% / 25% / 10%)
            List<Spec> b3 = List.of(
                    new Spec("Doanh thu dự án", NhomKpi.CHUYEN_MON, "tỷ đồng", HuongDanhGia.TOI_DA_HOA, "2", 65, 5),
                    new Spec("Tỷ lệ hoàn thành đúng hạn", NhomKpi.CHUYEN_MON, "%", HuongDanhGia.TOI_DA_HOA, "95", 25, 5), HR);
            BanGhiGiaoKpi r = assign(buildSet(q3, "e2", TrangThaiBoKpi.DA_GIAO, b3));
            upd(r, 0, "1.9", "2026-09-14", null); upd(r, 1, "92", "2026-09-14", null); upd(r, 2, "100", "2026-09-10", null);
            evaluate(r, new String[]{null, "90", null}, new String[]{"Hoàn thành tốt", "Điều chỉnh do 1 dự án trễ", null});

            closedByFactor(q3, "e4", P1, 1.1); closedByFactor(q3, "e3", P2, 0.85); closedByFactor(q3, "e5", P3, 1.25);
            closedByFactor(q3, "e7", P1, 0.7); closedByFactor(q3, "e8", P2, 0.95);
            closedByFactor(q2, "e2", P1, 0.95); closedByFactor(q2, "e4", P1, 1.1); closedByFactor(q2, "e3", P2, 0.7);
        }

        private void closedByFactor(KyDanhGia ky, String empKey, List<Spec> base, double f) {
            List<Spec> specs = withHr(base);
            BanGhiGiaoKpi r = assign(buildSet(ky, empKey, TrangThaiBoKpi.DA_GIAO, specs));
            for (int i = 0; i < specs.size(); i++) {
                BigDecimal t = new BigDecimal(specs.get(i).target());
                BigDecimal v = specs.get(i).h() == HuongDanhGia.TOI_THIEU_HOA
                        ? t.divide(BigDecimal.valueOf(f), 2, RoundingMode.HALF_UP) : t.multiply(BigDecimal.valueOf(f)).setScale(2, RoundingMode.HALF_UP);
                upd(r, i, v.toPlainString(), ky.getNgayKetThuc().minusDays(20).toString(), null);
            }
            evaluate(r, new String[specs.size()], new String[specs.size()]);
        }

        /** Xác nhận/điều chỉnh mọi chỉ tiêu, hoàn tất hai nhóm, tính điểm tổng + xếp loại. */
        private void evaluate(BanGhiGiaoKpi r, String[] adjusted, String[] comments) {
            NhanVien evaluator = r.getNguoiGiao();
            for (int i = 0; i < r.getChiTieus().size(); i++) {
                ChiTieuDuocGiao c = r.getChiTieus().get(i);
                BanGhiCapNhat l = KpiRules.latest(c);
                DanhGiaChiTieu d = new DanhGiaChiTieu();
                d.setChiTieu(c);
                d.setDaDieuChinh(adjusted[i] != null);
                d.setGiaTriXacNhan(adjusted[i] != null ? new BigDecimal(adjusted[i]) : l.getGiaTri());
                d.setNhanXet(comments[i]);
                d.setNguoiDanhGia(evaluator);
                d.setThoiDiemDanhGia(LocalDateTime.now());
                d.setDaHoanTat(true);
                c.setDanhGia(d);
            }
            scoring.tinhDiemNhom(r, NhomKpi.CHUYEN_MON);
            scoring.tinhDiemNhom(r, NhomKpi.NHAN_SU);
            scoring.tinhDiemTongVaXepLoai(r);
        }

        /* ---------- kỳ đang thực hiện ---------- */
        private void seedRunning(KyDanhGia q4) {
            BanGhiGiaoKpi b = assign(buildSet(q4, "e2", TrangThaiBoKpi.DA_GIAO, withHr(P1)));
            upd(b, 0, "0.6", "2026-10-15", "Tạm ứng nghiệm thu");
            upd(b, 0, "1.1", "2026-10-30", "Đã nghiệm thu giai đoạn 1 dự án ERP");
            upd(b, 1, "92", "2026-10-30", null); upd(b, 3, "100", "2026-10-20", null);
            seedUpdates(assign(buildSet(q4, "e4", TrangThaiBoKpi.DA_GIAO, withHr(P1))), "1.6", "96", "1", "100", "2026-10-31");
            assign(buildSet(q4, "e3", TrangThaiBoKpi.DA_GIAO, withHr(P2)));
            seedUpdates(assign(buildSet(q4, "e5", TrangThaiBoKpi.DA_GIAO, withHr(P3))), "3", "8", "4.2", "100", "2026-10-29");
            seedUpdates(assign(buildSet(q4, "e6", TrangThaiBoKpi.DA_GIAO, withHr(P3))), "2", null, "3.8", "50", "2026-10-25");
            seedUpdates(assign(buildSet(q4, "e7", TrangThaiBoKpi.DA_GIAO, withHr(P1))), "0.9", "90", "2", "100", "2026-10-27");
            seedUpdates(assign(buildSet(q4, "e8", TrangThaiBoKpi.DA_GIAO, withHr(P2))), "210", "88", "93", "100", "2026-10-26");
            seedUpdates(assign(buildSet(q4, "e9", TrangThaiBoKpi.DA_GIAO, withHr(P1))), "1.5", "94", "2", "100", "2026-10-30");
            seedUpdates(assign(buildSet(q4, "e1", TrangThaiBoKpi.DA_GIAO, withHr(P1))), "1.4", "97", "1", "100", "2026-10-30");
        }

        private void seedUpdates(BanGhiGiaoKpi r, String v0, String v1, String v2, String v3, String date) {
            upd(r, 0, v0, date, null); upd(r, 1, v1, date, null); upd(r, 2, v2, date, null); upd(r, 3, v3, date, null);
        }

        /* ---------- kỳ chuẩn bị: đủ các trạng thái bộ KPI để thử Xây dựng/Giao ---------- */
        private void seedPrep(KyDanhGia q1) {
            buildSet(q1, "e2", TrangThaiBoKpi.NHAP, List.of(
                    new Spec("Doanh thu dự án", NhomKpi.CHUYEN_MON, "tỷ đồng", HuongDanhGia.TOI_DA_HOA, "2", 30, 5),
                    new Spec("Số bug nghiêm trọng", NhomKpi.CHUYEN_MON, "bug", HuongDanhGia.TOI_THIEU_HOA, "3", 60, 5), HR));
            buildSet(q1, "e4", TrangThaiBoKpi.HOAN_CHINH, withHr(P1));
            buildSet(q1, "e3", TrangThaiBoKpi.HOAN_CHINH, withHr(P2));
            assign(buildSet(q1, "e5", TrangThaiBoKpi.DA_GIAO, withHr(P3)));
            buildSet(q1, "e7", TrangThaiBoKpi.NHAP, List.of(P1.get(0), HR));
        }

        private void seedNotices() {
            notice("e1", LoaiThongBao.NHAC_CAP_NHAT, "Sắp đến hạn cập nhật kết quả KPI (còn 3 ngày)");
            notice("e1", LoaiThongBao.NHAC_CAP_NHAT, "Lê Văn C chưa cập nhật kết quả KPI kỳ Quý 4/2026");
            notice("e1", LoaiThongBao.GIAO_KPI, "Bạn được giao KPI kỳ Quý 4/2026");
            notice("e2", LoaiThongBao.NHAC_CAP_NHAT, "Sắp đến hạn cập nhật kết quả KPI (còn 3 ngày)");
            notice("e2", LoaiThongBao.CO_KET_QUA, "Kết quả đánh giá kỳ Quý 3/2026 đã được công bố");
            notice("e2", LoaiThongBao.GIAO_KPI, "Bạn được giao KPI kỳ Quý 4/2026");
        }

        private void notice(String empKey, LoaiThongBao loai, String text) {
            ThongBao t = new ThongBao();
            t.setNhanVien(emps.get(empKey)); t.setLoai(loai); t.setNoiDung(text);
            t.setThoiDiemTao(LocalDateTime.now()); t.setDaDoc(false);
            em.persist(t);
        }
    }
}
