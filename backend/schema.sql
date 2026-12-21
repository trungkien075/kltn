-- Schema MySQL 8 cho phần mềm quản lý & đánh giá KPI (sinh từ ERD_KPI.drawio, 18 bảng)
-- Điểm khác ERD gốc (bổ sung để khớp README/mock.js):
--   phong_ban.mo_ta, vi_tri.mo_ta        : mô tả danh mục
--   nhan_vien.ma_quan_ly_ke_tiep         : đổi quản lý trực tiếp có hiệu lực từ kỳ kế tiếp (BR05)
--   muc_xep_loai.ma_loai                 : mã xếp loại (A, B, C...)
--   ban_ghi_cap_nhat.ngay_cap_nhat       : ngày nhân viên chọn khi cập nhật (thoi_diem_cap_nhat là giờ hệ thống)
--   ky_danh_gia.loai_ky có thêm NUA_NAM  : lựa chọn "6 tháng" trên giao diện
--   muc_danh_gia(.._duoc_giao): gia_tri_tu/gia_tri_den cho phép NULL = không giới hạn
CREATE DATABASE IF NOT EXISTS kltn CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE kltn;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS ket_qua_cuoi_ky, danh_gia_chi_tieu, ban_ghi_cap_nhat, muc_danh_gia_duoc_giao,
  chi_tieu_duoc_giao, ban_ghi_giao_kpi, muc_danh_gia, chi_tieu_kpi, bo_kpi, mau_kpi, bo_chi_tieu,
  muc_xep_loai, ky_danh_gia, thong_bao, tai_khoan, nhan_vien, vi_tri, phong_ban;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE phong_ban (
  ma_phong_ban INT AUTO_INCREMENT PRIMARY KEY,
  ma VARCHAR(20) NOT NULL UNIQUE,
  ten VARCHAR(100) NOT NULL,
  mo_ta VARCHAR(500),
  hoat_dong BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE vi_tri (
  ma_vi_tri INT AUTO_INCREMENT PRIMARY KEY,
  ma VARCHAR(20) NOT NULL UNIQUE,
  ten VARCHAR(100) NOT NULL,
  mo_ta VARCHAR(500),
  hoat_dong BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE nhan_vien (
  ma_nhan_vien INT AUTO_INCREMENT PRIMARY KEY,
  ma VARCHAR(20) NOT NULL UNIQUE,
  ho_ten VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'HOAT_DONG',
  quan_ly_la_ban_lanh_dao BOOLEAN NOT NULL DEFAULT FALSE,
  ma_phong_ban INT NOT NULL,
  ma_vi_tri INT NOT NULL,
  ma_quan_ly_truc_tiep INT NULL,
  ma_quan_ly_ke_tiep INT NULL,
  FOREIGN KEY (ma_phong_ban) REFERENCES phong_ban(ma_phong_ban),
  FOREIGN KEY (ma_vi_tri) REFERENCES vi_tri(ma_vi_tri),
  FOREIGN KEY (ma_quan_ly_truc_tiep) REFERENCES nhan_vien(ma_nhan_vien),
  FOREIGN KEY (ma_quan_ly_ke_tiep) REFERENCES nhan_vien(ma_nhan_vien)
);
CREATE TABLE tai_khoan (
  ma_tai_khoan INT AUTO_INCREMENT PRIMARY KEY,
  ma_nhan_vien INT NOT NULL UNIQUE,
  ten_dang_nhap VARCHAR(50) NOT NULL UNIQUE,
  mat_khau_ma_hoa VARCHAR(255) NOT NULL,
  vai_tro VARCHAR(20) NOT NULL,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'HOAT_DONG',
  so_lan_sai_lien_tiep INT NOT NULL DEFAULT 0,
  phai_doi_mat_khau BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (ma_nhan_vien) REFERENCES nhan_vien(ma_nhan_vien)
);
CREATE TABLE thong_bao (
  ma_thong_bao INT AUTO_INCREMENT PRIMARY KEY,
  ma_nhan_vien INT NOT NULL,
  loai VARCHAR(20) NOT NULL,
  noi_dung VARCHAR(500) NOT NULL,
  thoi_diem_tao DATETIME(6) NOT NULL,
  da_doc BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (ma_nhan_vien) REFERENCES nhan_vien(ma_nhan_vien)
);
CREATE TABLE ky_danh_gia (
  ma_ky INT AUTO_INCREMENT PRIMARY KEY,
  ten_ky VARCHAR(100) NOT NULL,
  loai_ky VARCHAR(10) NOT NULL,
  ngay_bat_dau DATE NOT NULL,
  ngay_ket_thuc DATE NOT NULL,
  han_cap_nhat DATE NOT NULL,
  han_danh_gia DATE NOT NULL,
  ty_trong_nhom_nhan_su DECIMAL(5,2) NOT NULL,
  so_ngay_nhac_truoc INT NOT NULL DEFAULT 3,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'CHUAN_BI'
);
CREATE TABLE muc_xep_loai (
  ma_muc INT AUTO_INCREMENT PRIMARY KEY,
  ma_ky INT NOT NULL,
  ma_loai VARCHAR(5) NOT NULL,
  ten_loai VARCHAR(20) NOT NULL,
  diem_tu DECIMAL(5,2) NOT NULL,
  diem_den DECIMAL(5,2) NOT NULL,
  FOREIGN KEY (ma_ky) REFERENCES ky_danh_gia(ma_ky) ON DELETE CASCADE
);
CREATE TABLE bo_chi_tieu (ma_bo INT AUTO_INCREMENT PRIMARY KEY);
CREATE TABLE mau_kpi (
  ma_bo INT PRIMARY KEY,
  ma_vi_tri INT NOT NULL,
  ten_mau VARCHAR(100) NOT NULL,
  FOREIGN KEY (ma_bo) REFERENCES bo_chi_tieu(ma_bo) ON DELETE CASCADE,
  FOREIGN KEY (ma_vi_tri) REFERENCES vi_tri(ma_vi_tri)
);
CREATE TABLE bo_kpi (
  ma_bo INT PRIMARY KEY,
  ma_ky INT NOT NULL,
  ma_nhan_vien INT NOT NULL,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'NHAP',
  UNIQUE (ma_ky, ma_nhan_vien),                       -- BR01
  FOREIGN KEY (ma_bo) REFERENCES bo_chi_tieu(ma_bo) ON DELETE CASCADE,
  FOREIGN KEY (ma_ky) REFERENCES ky_danh_gia(ma_ky),
  FOREIGN KEY (ma_nhan_vien) REFERENCES nhan_vien(ma_nhan_vien)
);
CREATE TABLE chi_tieu_kpi (
  ma_chi_tieu INT AUTO_INCREMENT PRIMARY KEY,
  ma_bo INT NOT NULL,
  ten VARCHAR(200) NOT NULL,
  mo_ta VARCHAR(500),
  don_vi_do VARCHAR(30) NOT NULL,
  nhom VARCHAR(20) NOT NULL,
  trong_so DECIMAL(5,2) NOT NULL,
  muc_tieu DECIMAL(12,2) NOT NULL,
  huong_danh_gia VARCHAR(20) NOT NULL,
  FOREIGN KEY (ma_bo) REFERENCES bo_chi_tieu(ma_bo) ON DELETE CASCADE
);
CREATE TABLE muc_danh_gia (
  ma_muc INT AUTO_INCREMENT PRIMARY KEY,
  ma_chi_tieu INT NOT NULL,
  gia_tri_tu DECIMAL(12,2) NULL,
  gia_tri_den DECIMAL(12,2) NULL,
  diem TINYINT NOT NULL,
  FOREIGN KEY (ma_chi_tieu) REFERENCES chi_tieu_kpi(ma_chi_tieu) ON DELETE CASCADE
);
CREATE TABLE ban_ghi_giao_kpi (
  ma_ban_ghi INT AUTO_INCREMENT PRIMARY KEY,
  ma_ky INT NOT NULL,
  ma_nhan_vien INT NOT NULL,
  ma_nguoi_giao INT NOT NULL,
  ma_bo_kpi INT NOT NULL UNIQUE,
  thoi_diem_giao DATETIME(6) NOT NULL,
  UNIQUE (ma_ky, ma_nhan_vien),
  FOREIGN KEY (ma_ky) REFERENCES ky_danh_gia(ma_ky),
  FOREIGN KEY (ma_nhan_vien) REFERENCES nhan_vien(ma_nhan_vien),
  FOREIGN KEY (ma_nguoi_giao) REFERENCES nhan_vien(ma_nhan_vien),
  FOREIGN KEY (ma_bo_kpi) REFERENCES bo_kpi(ma_bo)
);
-- BR08: bản sao độc lập, KHÔNG có khóa ngoại về chi_tieu_kpi / muc_danh_gia
CREATE TABLE chi_tieu_duoc_giao (
  ma_chi_tieu_giao INT AUTO_INCREMENT PRIMARY KEY,
  ma_ban_ghi INT NOT NULL,
  ten VARCHAR(200) NOT NULL,
  mo_ta VARCHAR(500),
  don_vi_do VARCHAR(30) NOT NULL,
  nhom VARCHAR(20) NOT NULL,
  trong_so DECIMAL(5,2) NOT NULL,
  muc_tieu DECIMAL(12,2) NOT NULL,
  huong_danh_gia VARCHAR(20) NOT NULL,
  FOREIGN KEY (ma_ban_ghi) REFERENCES ban_ghi_giao_kpi(ma_ban_ghi) ON DELETE CASCADE
);
CREATE TABLE muc_danh_gia_duoc_giao (
  ma_muc INT AUTO_INCREMENT PRIMARY KEY,
  ma_chi_tieu_giao INT NOT NULL,
  gia_tri_tu DECIMAL(12,2) NULL,
  gia_tri_den DECIMAL(12,2) NULL,
  diem TINYINT NOT NULL,
  FOREIGN KEY (ma_chi_tieu_giao) REFERENCES chi_tieu_duoc_giao(ma_chi_tieu_giao) ON DELETE CASCADE
);
CREATE TABLE ban_ghi_cap_nhat (
  ma_cap_nhat INT AUTO_INCREMENT PRIMARY KEY,
  ma_chi_tieu_giao INT NOT NULL,
  gia_tri DECIMAL(12,2) NOT NULL,
  ghi_chu VARCHAR(500),
  lien_ket_minh_chung VARCHAR(255),
  ngay_cap_nhat DATE NOT NULL,
  thoi_diem_cap_nhat DATETIME(6) NOT NULL,
  FOREIGN KEY (ma_chi_tieu_giao) REFERENCES chi_tieu_duoc_giao(ma_chi_tieu_giao) ON DELETE CASCADE
);
CREATE TABLE danh_gia_chi_tieu (
  ma_danh_gia INT AUTO_INCREMENT PRIMARY KEY,
  ma_chi_tieu_giao INT NOT NULL UNIQUE,
  gia_tri_xac_nhan DECIMAL(12,2) NULL,
  da_dieu_chinh BOOLEAN NOT NULL DEFAULT FALSE,
  nhan_xet VARCHAR(500),
  diem TINYINT NULL,
  diem_co_trong_so DECIMAL(6,3) NULL,
  ma_nguoi_danh_gia INT NOT NULL,
  thoi_diem_danh_gia DATETIME(6) NOT NULL,
  da_hoan_tat BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (ma_chi_tieu_giao) REFERENCES chi_tieu_duoc_giao(ma_chi_tieu_giao) ON DELETE CASCADE,
  FOREIGN KEY (ma_nguoi_danh_gia) REFERENCES nhan_vien(ma_nhan_vien)
);
CREATE TABLE ket_qua_cuoi_ky (
  ma_ket_qua INT AUTO_INCREMENT PRIMARY KEY,
  ma_ban_ghi INT NOT NULL UNIQUE,
  ma_muc_xep_loai INT NULL,
  tong_diem DECIMAL(5,2) NULL,
  thoi_diem_tinh DATETIME(6) NOT NULL,
  trang_thai VARCHAR(20) NOT NULL,
  FOREIGN KEY (ma_ban_ghi) REFERENCES ban_ghi_giao_kpi(ma_ban_ghi) ON DELETE CASCADE,
  FOREIGN KEY (ma_muc_xep_loai) REFERENCES muc_xep_loai(ma_muc)
);
