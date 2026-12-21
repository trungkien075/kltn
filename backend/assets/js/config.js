/**
 * Cấu hình kết nối backend.
 *
 * - API_BASE_URL: địa chỉ gốc của REST API (VD: http://localhost:8080/api).
 * - USE_MOCK: true  -> dùng dữ liệu mẫu trong mock.js (chưa cần backend)
 *             false -> gọi backend thật bằng fetch()
 * - MOCK_FALLBACK: khi USE_MOCK=false mà backend không phản hồi (lỗi mạng),
 *             tự động chuyển sang dữ liệu mẫu để vẫn xem được giao diện.
 */
window.APP_CONFIG = {
  API_BASE_URL: 'http://localhost:8080/api',
  USE_MOCK: false,
  MOCK_FALLBACK: false,
  MOCK_DELAY_MS: 250,
  REQUEST_TIMEOUT_MS: 15000,
  TOKEN_KEY: 'kpi_token',
  USER_KEY: 'kpi_user',
};
