# KPI · CMC TS — Front-end

Giao diện hệ thống quản lý và đánh giá KPI, dựng từ thiết kế Figma (KLTN.pdf).
HTML + CSS + JavaScript thuần, không cần build. Kết nối backend bằng `fetch()`.

## Chạy thử

Mở `login.html` trực tiếp trên trình duyệt (hoặc chạy `npx serve .` / `python -m http.server`).
Mặc định đang dùng **dữ liệu mẫu**, mật khẩu chung `kpi12345`:

| Tài khoản | Vai trò | Ghi chú |
|---|---|---|
| `tttb` | Nhân viên | Trần Thị B — KPI của tôi, Kết quả đánh giá |
| `nva`  | Người quản lý | Nguyễn Văn A — quản lý 7 nhân viên |
| `ntm`  | Bộ phận nhân sự | Danh mục, tài khoản, kỳ đánh giá, đánh giá nhóm Nhân sự |
| `tvl`  | Ban lãnh đạo | Báo cáo toàn tổ chức |
| `lvc`  | Nhân viên | Tài khoản bị khóa (thử lỗi đăng nhập) |

Dữ liệu mẫu lưu trong `localStorage`. Khôi phục ban đầu: mở Console và gõ `MockServer.reset()`.

Dữ liệu mẫu có 4 kỳ: Quý 2, 3/2026 (Đã đóng), Quý 4/2026 (Đang thực hiện), Quý 1/2027 (Chuẩn bị).
Để thử **Đánh giá KPI**: đăng nhập `ntm` → Quản lý kỳ đánh giá → Quý 4/2026 → *Chuyển sang đánh giá*.

## Kết nối backend

Sửa `assets/js/config.js`:

```js
API_BASE_URL: 'http://localhost:8080/api',
USE_MOCK: false,       // gọi backend thật
MOCK_FALLBACK: false,  // true = backend không phản hồi thì tạm dùng dữ liệu mẫu
```

- Mọi request đi qua `assets/js/api.js` → `request()` dùng `fetch`, gửi `Authorization: Bearer <token>`.
- Body/response là JSON. Lỗi trả HTTP 4xx/5xx với `{ "message": "...", "code": "..." }` — `message` được hiển thị cho người dùng.
- HTTP 401 (trừ `/auth/login`) → tự đăng xuất về `login.html`.
- `assets/js/mock.js` là bản giả lập đầy đủ của các API bên dưới — dùng làm tham chiếu khi viết backend.

## Danh sách API

Mã vai trò: `NV` Nhân viên · `QL` Người quản lý · `NS` Bộ phận nhân sự · `LD` Ban lãnh đạo.
Trạng thái kỳ: `prep` Chuẩn bị → `running` Đang thực hiện → `evaluating` Đang đánh giá → `closed` Đã đóng.
Ngày dạng `YYYY-MM-DD`.

### Xác thực
| Method | Path | Body / Query | Trả về |
|---|---|---|---|
| POST | `/auth/login` | `{ username, password }` | `{ token, user: { accountId, username, employeeId, name, role, roleLabel, mustChangePassword } }` |
| POST | `/auth/logout` | | |
| GET | `/auth/me` | | `user` |
| POST | `/auth/change-password` | `{ oldPassword, newPassword }` | |

### Chung
| GET | `/dashboard` | | `{ period, stats: [{label, value}], notifications }` |
|---|---|---|---|
| GET | `/notifications` | | `{ items: [{id, text, time, read}], unread }` |
| POST | `/notifications/read-all` | | |

### Kỳ đánh giá (NS)
| Method | Path | Body | Ghi chú |
|---|---|---|---|
| GET | `/periods` | | `{ items: [Period], currentId }` — mọi vai trò |
| POST | `/periods` | `{ name, type, start, end, updateDeadline, evalDeadline, profRatio, hrRatio, grades:[{code,label,min,max}] }` | tạo ở trạng thái `prep` |
| PUT | `/periods/:id/deadlines` | `{ updateDeadline, evalDeadline }` | |
| GET | `/periods/:id/start-preview` | | `{ unassigned: [{name, deptName, managerName}] }` |
| POST | `/periods/:id/transition` | `{ to: 'running' \| 'evaluating' }` | |
| GET | `/periods/:id/close-preview` | | `{ total, scored, unscored: [{name, deptName}] }` |
| POST | `/periods/:id/close` | `{ confirm: true }` | người chưa có điểm → "Không đánh giá" |

### KPI của tôi / Kết quả
| GET | `/my-kpis?periodId=` | | `{ period, assigned, canUpdate, lockReason, indicators }` |
|---|---|---|---|
| POST | `/my-kpis/:indicatorId/results` | `{ value, date, note, evidenceUrl }` | giá trị lũy kế, **thay thế** kết quả cũ |
| GET | `/my-results?periodId=` | | `{ periods, period, hasKpi, complete, missingGroups, groups, score, grade, gradeLabel, items }` |

### Xây dựng & giao KPI (QL, LD, NS)
| GET | `/kpi-sets?periodId=&employeeId=` | | `{ employees, set: { id, status, indicators, locked, lockReason, period, employee } }` |
|---|---|---|---|
| POST | `/kpi-sets/:id/indicators` | `{ name, group:'CM'\|'NS', unit, direction:'up'\|'down', target, weight, levels:3\|5 }` | |
| PUT | `/kpi-sets/:id/indicators/:indId` | như trên | |
| DELETE | `/kpi-sets/:id/indicators/:indId` | | |
| POST | `/kpi-sets/:id/save` | `{ mode: 'draft' \| 'template' \| 'complete' }` | `complete` kiểm tra BR01/BR02 |
| POST | `/kpi-sets/:id/init` | `{ source: 'template' \| 'previous' }` | |
| GET | `/assignments?periodId=` | | `{ period, items: [{employeeId, name, positionName, setStatus, totalWeight}] }` |
| POST | `/assignments` | `{ periodId, employeeIds: [] }` | từ chối nếu đã giao / chưa hoàn chỉnh / ngoài phạm vi |

Trạng thái bộ KPI: `none` Chưa có · `draft` Nháp · `complete` Hoàn chỉnh · `assigned` Đã giao (khóa sửa — BR08).

### Theo dõi & đánh giá (QL, LD, NS)
| GET | `/progress?periodId=&q=&deptId=&status=` | | `{ period, items: [{employeeId, name, deptName, updated, total, lastUpdate, status}] }` |
|---|---|---|---|
| GET | `/progress/:employeeId?periodId=` | | `{ period, employee, indicators (kèm history) }` |
| GET | `/evaluations?periodId=` | | `{ period, group, groupLabel, editable, items: [{employeeId, name, status}] }` |
| GET | `/evaluations/:employeeId?periodId=` | | `{ employee, group, status, locked, lockReason, items }` |
| PUT | `/evaluations/:employeeId` | `{ periodId, items: [{id, decision:'keep'\|'adjust', adjusted, comment}], finalize }` | QL/LD đánh giá nhóm `CM`, NS đánh giá nhóm `NS` |

### Báo cáo
| GET | `/reports?periodId=&type=&deptId=&grade=` | `type`: `distribution` \| `department` \| `employee` \| `period` | `{ periods, period, scope, chart:{title, labels, values}, deptAvg, rows, grades, empty }` |
|---|---|---|---|

### Danh mục & tài khoản (NS)
| GET/POST | `/departments`, `/positions` | `{ code, name, desc, status }` | |
|---|---|---|---|
| PUT / DELETE | `/departments/:id`, `/positions/:id` | | xóa bị từ chối khi đang được dùng |
| PATCH | `/{departments\|positions\|employees}/:id/status` | `{ status: 'active' \| 'inactive' }` | |
| GET | `/employees?q=&deptId=&status=&withoutAccount=` | | |
| POST / PUT | `/employees`, `/employees/:id` | `{ code, name, email, deptId, posId, managerId, status }` | đổi quản lý → hiệu lực từ kỳ kế tiếp |
| DELETE | `/employees/:id` | | từ chối nếu đã có dữ liệu KPI |
| GET / POST | `/accounts` | `{ username, employeeId, password, role, status }` | |
| PUT | `/accounts/:id` | `{ role, status }` | không tự khóa / đổi vai trò chính mình |
| PATCH | `/accounts/:id/status` | `{ status: 'active' \| 'locked' }` | |
| POST | `/accounts/:id/reset-password` | | bắt buộc đổi ở lần đăng nhập kế tiếp |

## Cấu trúc thư mục

```
login.html                  Đăng nhập
index.html                  Khung ứng dụng (router #/...)
assets/css/styles.css       Design tokens + components từ Figma
assets/js/config.js         Cấu hình API
assets/js/api.js            Lớp fetch + danh sách endpoint
assets/js/mock.js           Backend giả lập (dữ liệu mẫu)
assets/js/kpi-rules.js      Quy tắc nghiệp vụ dùng chung (thang mức, trọng số, xếp loại)
assets/js/ui.js             Modal, toast, badge, định dạng
assets/js/app.js            Menu theo vai trò, thanh trên, router
assets/js/pages/*.js        Mỗi màn hình một file
```

Thang mức đánh giá tính theo tỷ lệ đạt mục tiêu (5 mức: <60%, 60–80%, 80–100%, 100–120%, ≥120%;
3 mức: <80%, 80–100%, ≥100%). Điểm tổng = Σ(điểm chỉ tiêu × trọng số). Nếu nghiệp vụ dùng ngưỡng khác,
chỉnh `SCALES` trong `kpi-rules.js` (và đồng bộ với backend).

## Cập nhật: nộp KPI, cơ cấu tổ chức, giới hạn tỷ lệ xếp loại

**1. Nộp kết quả cả kỳ (Nhân viên)** — trang *KPI của tôi*: khi cập nhật đủ tất cả chỉ tiêu, nút **Nộp kết quả** được bật.
Sau khi nộp: khóa cập nhật, thông báo cho người quản lý; *Hủy nộp* được phép khi kỳ còn Đang thực hiện và chưa quá hạn.
Trang *Theo dõi tiến độ* và *Đánh giá KPI* hiển thị trạng thái Đã nộp / Chưa nộp.
API mới: `POST /my-kpis/submit`, `POST /my-kpis/unsubmit` (`{ periodId }`); `GET /my-kpis` trả thêm `submitted, submittedAt, canSubmit, canUnsubmit`;
`GET /periods/:id/eval-preview` (NS) trả danh sách nhân viên chưa nộp, hiện khi chuyển kỳ sang Đang đánh giá; `GET /progress` hỗ trợ `submitted=yes|no`; progress/evaluations trả thêm `submitted`.

**2. Cơ cấu Khối › Trung tâm › Phòng ban** — đơn vị có `level` (`khoi | trung_tam | phong_ban`) và `parentId`.
Danh mục (tab *Cơ cấu tổ chức*), nhân viên, tiến độ, báo cáo đều hiển thị đường dẫn đơn vị và lọc theo cây (chọn Khối thì gồm cả đơn vị con).
Báo cáo có thêm bộ lọc *Cấp cơ cấu* và bảng *Xếp loại theo cơ cấu*.

**3. Giới hạn tỷ lệ xếp loại theo cơ cấu** — mỗi kỳ cấu hình `grades[].maxRatio` (% tối đa, null = không giới hạn) và `quotaLevels` (cấp áp dụng).
Ví dụ A ≤ 30% nghĩa là mỗi đơn vị được chọn không quá 30% nhân viên xếp loại A (đơn vị dưới 3 người chỉ tham khảo). Hiển thị tại:
tạo kỳ / sửa hạn (`periods`), *Đánh giá KPI* (`GET /evaluations/quota`), *Báo cáo* (`/reports`, trả `units, quota, violations`), xác nhận đóng kỳ (`close-preview.quota`).
Hệ thống cảnh báo vượt tỷ lệ, không tự chặn hay sửa điểm.

**Đề xuất thay đổi DB** (ERD hiện chưa có): `PHONG_BAN` thêm `cap_co_cau` (KHOI/TRUNG_TAM/PHONG_BAN) và `ma_don_vi_cha` (FK tự tham chiếu);
`MUC_XEP_LOAI` thêm `ty_le_toi_da` DECIMAL(5,2) NULL; `KY_DANH_GIA` thêm `cap_ap_dung_gioi_han` (danh sách cấp);
`BAN_GHI_GIAO_KPI` thêm `da_nop` BOOLEAN và `thoi_diem_nop` DATETIME.
Dữ liệu mẫu đổi khóa lưu sang `kpi_mock_db_v2` (tự nạp lại dữ liệu mới).
