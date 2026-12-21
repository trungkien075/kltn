/**
 * MockServer — giả lập backend REST để chạy giao diện khi chưa có API thật.
 * Nhận (method, path, body, currentUser) giống như một request HTTP và trả JSON.
 * Dữ liệu lưu vào localStorage (khóa kpi_mock_db_v2); gọi MockServer.reset() để khôi phục.
 *
 * Khi backend sẵn sàng: đặt APP_CONFIG.USE_MOCK = false — file này không còn được dùng
 * (trừ khi MOCK_FALLBACK = true và máy chủ không phản hồi).
 */
(function () {
  const STORE_KEY = 'kpi_mock_db_v2';
  const K = window.KPI;

  /* ------------------------------------------------------------------ */
  /*  Dữ liệu mẫu                                                        */
  /* ------------------------------------------------------------------ */
  function seed() {
    let seq = 1000;
    const id = p => `${p}${++seq}`;

    /* Cơ cấu: level = khoi | trung_tam | phong_ban; parentId trỏ lên đơn vị cấp trên */
    const D = (id, code, name, desc, level, parentId) => ({ id, code, name, desc, level, parentId, status: 'active' });
    const departments = [
      D('d1', 'ERP', 'Khối ERP', 'Giải pháp quản trị doanh nghiệp', 'khoi', null),
      D('d2', 'ITS', 'Khối ITS', 'Dịch vụ công nghệ thông tin', 'khoi', null),
      D('d3', 'DAI', 'Khối Data - AI', 'Dữ liệu và trí tuệ nhân tạo', 'khoi', null),
      D('d4', 'SC', 'Khối Smart City', 'Giải pháp đô thị thông minh', 'khoi', null),
      D('d5', 'HRD', 'Ban HRD - Nhân sự', 'Quản trị nguồn nhân lực', 'khoi', null),
      D('d6', 'BOD', 'Ban lãnh đạo', 'Ban giám đốc công ty', 'khoi', null),
      D('d7', 'ERP-TT1', 'Trung tâm ERP 1', 'Triển khai ERP khu vực phía Bắc', 'trung_tam', 'd1'),
      D('d8', 'ITS-TT1', 'Trung tâm Hạ tầng ITS', 'Vận hành hạ tầng CNTT', 'trung_tam', 'd2'),
      D('d9', 'DAI-TT1', 'Trung tâm Data Platform', 'Nền tảng dữ liệu', 'trung_tam', 'd3'),
      D('d10', 'SC-TT1', 'Trung tâm Đô thị thông minh', 'Giải pháp thành phố thông minh', 'trung_tam', 'd4'),
      D('d11', 'ERP-PB1', 'Phòng Phát triển ERP', 'Phát triển phần mềm ERP', 'phong_ban', 'd7'),
      D('d12', 'ERP-PB2', 'Phòng Triển khai ERP', 'Triển khai, phân tích nghiệp vụ ERP', 'phong_ban', 'd7'),
      D('d13', 'ITS-PB1', 'Phòng Vận hành ITS', 'Kiểm thử và vận hành dịch vụ', 'phong_ban', 'd8'),
      D('d14', 'DAI-PB1', 'Phòng Dữ liệu & AI', 'Phân tích dữ liệu, AI', 'phong_ban', 'd9'),
      D('d15', 'SC-PB1', 'Phòng Giải pháp Smart City', 'Giải pháp đô thị', 'phong_ban', 'd10'),
      D('d16', 'HR-PB1', 'Phòng HR - Nhân sự', 'Nghiệp vụ nhân sự', 'phong_ban', 'd5'),
    ];
    const positions = [
      { id: 'p1', code: 'DEV', name: 'Developer', desc: 'Phát triển phần mềm', status: 'active' },
      { id: 'p2', code: 'TEST', name: 'Tester', desc: 'Kiểm thử phần mềm', status: 'active' },
      { id: 'p3', code: 'BA', name: 'BA', desc: 'Phân tích nghiệp vụ', status: 'active' },
      { id: 'p4', code: 'PM', name: 'Project Manager', desc: 'Quản lý kế hoạch, nguồn lực, tiến độ và chất lượng dự án', status: 'active' },
      { id: 'p5', code: 'HRS', name: 'Chuyên viên nhân sự', desc: 'Nghiệp vụ nhân sự', status: 'active' },
      { id: 'p6', code: 'DIR', name: 'Giám đốc', desc: 'Điều hành', status: 'active' },
    ];
    const E = (id, code, name, email, deptId, posId, managerId, status = 'active') =>
      ({ id, code, name, email, deptId, posId, managerId, nextManagerId: null, status });
    const employees = [
      E('e1', 'NV001', 'Nguyễn Văn A', 'a.nguyenvan@cmc.com.vn', 'd7', 'p4', 'e10'),
      E('e2', 'NV002', 'Trần Thị B', 'b.tranthi@cmc.com.vn', 'd11', 'p1', 'e1'),
      E('e3', 'NV003', 'Lê Văn C', 'c.levan@cmc.com.vn', 'd13', 'p2', 'e1'),
      E('e4', 'NV004', 'Phạm Văn D', 'd.phamvan@cmc.com.vn', 'd11', 'p1', 'e1'),
      E('e5', 'NV005', 'Hoàng Thị E', 'e.hoangthi@cmc.com.vn', 'd12', 'p3', 'e1'),
      E('e6', 'NV007', 'Vũ Văn F', 'f.vuvan@cmc.com.vn', 'd12', 'p3', 'e1'),
      E('e7', 'NV008', 'Đặng Văn I', 'i.dangvan@cmc.com.vn', 'd11', 'p1', 'e1'),
      E('e8', 'NV009', 'Bùi Thị K', 'k.buithi@cmc.com.vn', 'd13', 'p2', 'e1'),
      E('e9', 'NV010', 'Đỗ Văn G', 'g.dovan@cmc.com.vn', 'd8', 'p4', 'e10'),
      E('e10', 'NV011', 'Trịnh Văn L', 'l.trinhvan@cmc.com.vn', 'd6', 'p6', null),
      E('e11', 'NV012', 'Ngô Thị M', 'm.ngothi@cmc.com.vn', 'd16', 'p5', 'e10'),
    ];
    const PW = 'kpi12345';
    const accounts = [
      { id: 'a1', username: 'nva', employeeId: 'e1', role: 'QL', status: 'active', password: PW, mustChange: false },
      { id: 'a2', username: 'tttb', employeeId: 'e2', role: 'NV', status: 'active', password: PW, mustChange: false },
      { id: 'a3', username: 'lvc', employeeId: 'e3', role: 'NV', status: 'locked', password: PW, mustChange: false },
      { id: 'a4', username: 'ntm', employeeId: 'e11', role: 'NS', status: 'active', password: PW, mustChange: false },
      { id: 'a5', username: 'tvl', employeeId: 'e10', role: 'LD', status: 'active', password: PW, mustChange: false },
      { id: 'a6', username: 'pvd', employeeId: 'e4', role: 'NV', status: 'active', password: PW, mustChange: false },
    ];

    const Q3_GRADES = [
      { code: 'A', label: 'Xuất sắc', min: 4.0, max: 5, maxRatio: 25 },
      { code: 'B', label: 'Tốt', min: 3.5, max: 4.0, maxRatio: 60 },
      { code: 'C', label: 'Đạt yêu cầu', min: 2.5, max: 3.5 },
      { code: 'D', label: 'Chưa đạt', min: 1, max: 2.5 },
    ];
    const periods = [
      { id: 'q2-2026', name: 'Quý 2/2026', type: 'Quý', start: '2026-04-01', end: '2026-06-30', updateDeadline: '2026-06-15', evalDeadline: '2026-06-25', profRatio: 90, hrRatio: 10, quotaLevels: ['khoi', 'trung_tam', 'phong_ban'], status: 'closed', grades: Q3_GRADES },
      { id: 'q3-2026', name: 'Quý 3/2026', type: 'Quý', start: '2026-07-01', end: '2026-09-30', updateDeadline: '2026-09-15', evalDeadline: '2026-09-25', profRatio: 90, hrRatio: 10, quotaLevels: ['khoi', 'trung_tam', 'phong_ban'], status: 'closed', grades: Q3_GRADES },
      { id: 'q4-2026', name: 'Quý 4/2026', type: 'Quý', start: '2026-10-01', end: '2026-12-31', updateDeadline: '2026-12-15', evalDeadline: '2026-12-25', profRatio: 90, hrRatio: 10, quotaLevels: ['khoi', 'trung_tam', 'phong_ban'], status: 'running', grades: K.DEFAULT_GRADES },
      { id: 'q1-2027', name: 'Quý 1/2027', type: 'Quý', start: '2027-01-01', end: '2027-03-31', updateDeadline: '2027-03-15', evalDeadline: '2027-03-25', profRatio: 90, hrRatio: 10, quotaLevels: ['khoi', 'trung_tam', 'phong_ban'], status: 'prep', grades: K.DEFAULT_GRADES },
    ];

    /* Bộ chỉ tiêu mẫu theo vị trí */
    const HR_IND = { name: 'Hoàn thành đào tạo nội bộ', group: 'NS', unit: '%', direction: 'up', target: 100, weight: 10, levels: 3, hrManaged: true };
    const templates = {
      p1: [
        { name: 'Doanh thu dự án', group: 'CM', unit: 'tỷ đồng', direction: 'up', target: 2, weight: 30, levels: 5 },
        { name: 'Tỷ lệ hoàn thành đúng hạn', group: 'CM', unit: '%', direction: 'up', target: 95, weight: 30, levels: 5 },
        { name: 'Số bug nghiêm trọng', group: 'CM', unit: 'bug', direction: 'down', target: 3, weight: 30, levels: 5 },
      ],
      p2: [
        { name: 'Số test case thực thi', group: 'CM', unit: 'test case', direction: 'up', target: 400, weight: 30, levels: 5 },
        { name: 'Tỷ lệ lỗi phát hiện trước release', group: 'CM', unit: '%', direction: 'up', target: 90, weight: 30, levels: 5 },
        { name: 'Tỷ lệ hoàn thành đúng hạn', group: 'CM', unit: '%', direction: 'up', target: 95, weight: 30, levels: 5 },
      ],
      p3: [
        { name: 'Tài liệu đặc tả được duyệt', group: 'CM', unit: 'tài liệu', direction: 'up', target: 6, weight: 40, levels: 5 },
        { name: 'Tỷ lệ yêu cầu thay đổi sau chốt', group: 'CM', unit: '%', direction: 'down', target: 10, weight: 20, levels: 5 },
        { name: 'Mức hài lòng của khách hàng', group: 'CM', unit: 'điểm', direction: 'up', target: 4, weight: 30, levels: 5 },
      ],
    };

    const mkInds = (list, results = []) =>
      list.map((x, i) => {
        const r = results[i];
        const ind = { id: id('i'), ...x, hrManaged: !!x.hrManaged, result: null, resultDate: null, history: [], evaluation: null };
        if (r !== undefined && r !== null) {
          const [value, date, note] = Array.isArray(r) ? r : [r, '2026-10-28', ''];
          ind.result = value;
          ind.resultDate = date;
          ind.history.push({ value, date, note: note || '', evidenceUrl: '', at: `${date}T09:00:00` });
        }
        return ind;
      });
    const withHr = arr => [...arr, HR_IND];

    const sets = [];
    const S = (periodId, employeeId, status, indicators, extra = {}) =>
      sets.push({ id: id('s'), periodId, employeeId, status, indicators, evalGroups: { CM: 'todo', NS: 'todo' }, score: null, grade: null, submitted: false, submittedAt: null, ...extra });

    /* Q4/2026 — đang thực hiện, đã giao cho nhân viên dưới quyền e1 */
    S('q4-2026', 'e2', 'assigned', mkInds([
      ...templates.p1, HR_IND,
    ], [[1.1, '2026-10-30', 'Đã nghiệm thu giai đoạn 1 dự án ERP'], [92, '2026-10-30'], null, [100, '2026-10-20']]));
    sets[0].indicators[0].history.unshift({ value: 0.6, date: '2026-10-15', note: 'Tạm ứng nghiệm thu', evidenceUrl: '', at: '2026-10-15T09:00:00' });
    S('q4-2026', 'e4', 'assigned', mkInds(withHr(templates.p1), [[1.6, '2026-10-31'], [96, '2026-10-31'], [1, '2026-10-31'], [100, '2026-10-31']]));
    S('q4-2026', 'e3', 'assigned', mkInds(withHr(templates.p2), []));
    S('q4-2026', 'e5', 'assigned', mkInds(withHr(templates.p3), [[3, '2026-10-29'], [8, '2026-10-29'], [4.2, '2026-10-29'], [100, '2026-10-29']]), { submitted: true, submittedAt: '2026-11-02T10:00:00' });
    S('q4-2026', 'e6', 'assigned', mkInds(withHr(templates.p3), [[2, '2026-10-25'], null, [3.8, '2026-10-25'], [50, '2026-10-25']]));
    S('q4-2026', 'e7', 'assigned', mkInds(withHr(templates.p1), [[0.9, '2026-10-27'], [90, '2026-10-27'], [2, '2026-10-27'], [100, '2026-10-27']]));
    S('q4-2026', 'e8', 'assigned', mkInds(withHr(templates.p2), [[210, '2026-10-26'], [88, '2026-10-26'], [93, '2026-10-26'], [100, '2026-10-26']]));
    S('q4-2026', 'e9', 'assigned', mkInds(withHr(templates.p1), [[1.5, '2026-10-30'], [94, '2026-10-30'], [2, '2026-10-30'], [100, '2026-10-30']]));
    S('q4-2026', 'e1', 'assigned', mkInds(withHr(templates.p1), [[1.4, '2026-10-30'], [97, '2026-10-30'], [1, '2026-10-30'], [100, '2026-10-30']]));

    /* Q1/2027 — chuẩn bị (xây dựng & giao KPI) */
    S('q1-2027', 'e2', 'draft', mkInds([
      { name: 'Doanh thu dự án', group: 'CM', unit: 'tỷ đồng', direction: 'up', target: 2, weight: 30, levels: 5 },
      { name: 'Số bug nghiêm trọng', group: 'CM', unit: 'bug', direction: 'down', target: 3, weight: 60, levels: 5 },
      { name: 'Hoàn thành đào tạo', group: 'NS', unit: '%', direction: 'up', target: 100, weight: 10, levels: 3, hrManaged: true },
    ]));
    S('q1-2027', 'e4', 'complete', mkInds(withHr(templates.p1)));
    S('q1-2027', 'e3', 'complete', mkInds(withHr(templates.p2)));
    S('q1-2027', 'e5', 'assigned', mkInds(withHr(templates.p3)));
    S('q1-2027', 'e7', 'draft', mkInds([templates.p1[0], HR_IND]));

    /* Q3/2026 — đã đóng: kết quả của Trần Thị B theo thiết kế */
    const q3b = mkInds([
      { name: 'Doanh thu dự án', group: 'CM', unit: 'tỷ đồng', direction: 'up', target: 2, weight: 65, levels: 5 },
      { name: 'Tỷ lệ hoàn thành đúng hạn', group: 'CM', unit: '%', direction: 'up', target: 95, weight: 25, levels: 5 },
      { name: 'Hoàn thành đào tạo', group: 'NS', unit: '%', direction: 'up', target: 100, weight: 10, levels: 3, hrManaged: true },
    ], [[1.9, '2026-09-14'], [92, '2026-09-14'], [100, '2026-09-10']]);
    q3b[0].evaluation = { decision: 'keep', adjusted: 1.9, comment: 'Hoàn thành tốt', score: 4 };
    q3b[1].evaluation = { decision: 'adjust', adjusted: 90, comment: 'Điều chỉnh do 1 dự án trễ', score: 3 };
    q3b[2].evaluation = { decision: 'keep', adjusted: 100, comment: '', score: 5 };
    S('q3-2026', 'e2', 'assigned', q3b, { evalGroups: { CM: 'done', NS: 'done' }, score: 3.85, grade: 'B', submitted: true, submittedAt: '2026-09-14T16:00:00' });

    /* Lưu trữ kết quả kỳ đã đóng (phục vụ báo cáo) */
    let r = 7;
    const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const names = ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Thu Hà', 'Phạm Đức Huy', 'Vũ Ngọc Lan', 'Đỗ Thành Long', 'Hoàng Mai Linh', 'Bùi Văn Nam',
      'Đặng Thị Oanh', 'Ngô Quang Phúc', 'Dương Thị Quỳnh', 'Lý Minh Sơn', 'Trịnh Thu Trang', 'Phan Văn Tú', 'Võ Thị Uyên', 'Mai Quốc Việt',
      'Tạ Thị Xuân', 'Kiều Văn Yên', 'Chu Thị Ánh', 'Lương Văn Bình', 'Hồ Thị Cúc', 'Quách Văn Dũng', 'Tôn Thị Giang', 'Đinh Văn Hải',
      'Lâm Thị Hương', 'Nghiêm Văn Khoa', 'Văn Thị Liên', 'Cao Văn Mạnh', 'Thái Thị Ngân'];
    const deptCycle = ['d11', 'd14', 'd13', 'd15'];
    const range = { A: [4.0, 4.8], B: [3.5, 3.95], C: [2.5, 3.45], D: [1.6, 2.45] };
    const buildArchive = (plan, shift) => {
      const list = [];
      let n = 0;
      for (const [g, count] of Object.entries(plan)) {
        for (let i = 0; i < count; i++) {
          const [lo, hi] = range[g];
          list.push({ employeeId: null, name: names[n % names.length], deptId: deptCycle[n % 4], score: K.round(lo + rand() * (hi - lo) + shift, 2), grade: g });
          n++;
        }
      }
      return list;
    };
    const q3Archive = [
      { employeeId: 'e2', name: 'Trần Thị B', deptId: 'd11', score: 3.85, grade: 'B' },
      { employeeId: 'e4', name: 'Phạm Văn D', deptId: 'd11', score: 4.4, grade: 'A' },
      { employeeId: 'e3', name: 'Lê Văn C', deptId: 'd13', score: 2.7, grade: 'C' },
      ...buildArchive({ A: 6, B: 12, C: 8, D: 3 }, 0),
    ];
    const q2Archive = [
      { employeeId: 'e2', name: 'Trần Thị B', deptId: 'd11', score: 3.6, grade: 'B' },
      { employeeId: 'e4', name: 'Phạm Văn D', deptId: 'd11', score: 4.1, grade: 'A' },
      { employeeId: 'e3', name: 'Lê Văn C', deptId: 'd13', score: 3.0, grade: 'C' },
      ...buildArchive({ A: 4, B: 11, C: 11, D: 3 }, 0),
    ];

    const notifications = {
      e1: [
        { id: 'n1', text: 'Sắp đến hạn cập nhật kết quả KPI (còn 3 ngày)', time: 'Hôm nay', read: false },
        { id: 'n2', text: 'Lê Văn C chưa cập nhật kết quả KPI kỳ Quý 4/2026', time: 'Hôm qua', read: false },
        { id: 'n3', text: 'Bạn được giao KPI kỳ Quý 4/2026', time: '01/10', read: false },
      ],
      e2: [
        { id: 'n4', text: 'Sắp đến hạn cập nhật kết quả KPI (còn 3 ngày)', time: 'Hôm nay', read: false },
        { id: 'n5', text: 'Kết quả đánh giá kỳ Quý 3/2026 đã được công bố', time: '30/09', read: false },
        { id: 'n6', text: 'Bạn được giao KPI kỳ Quý 4/2026', time: '01/10', read: false },
      ],
    };

    return {
      seq, departments, positions, employees, accounts, periods, sets,
      templates: {}, positionTemplates: templates, hrIndicator: HR_IND,
      archive: { 'q2-2026': q2Archive, 'q3-2026': q3Archive },
      notifications,
    };
  }

  /* ------------------------------------------------------------------ */
  /*  Lưu trữ                                                            */
  /* ------------------------------------------------------------------ */
  let db;
  function load() {
    try { db = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { db = null; }
    if (!db) { db = seed(); persist(); }
  }
  function persist() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
  const nextId = p => `${p}${++db.seq}`;

  /* ------------------------------------------------------------------ */
  /*  Tiện ích                                                           */
  /* ------------------------------------------------------------------ */
  function fail(status, message, code, data) { const e = new Error(message); e.status = status; e.code = code; e.data = data; throw e; }
  const today = () => new Date().toISOString().slice(0, 10);
  const emp = id => db.employees.find(e => e.id === id);
  const dept = id => db.departments.find(d => d.id === id);
  const pos = id => db.positions.find(p => p.id === id);
  /* Cơ cấu Khối > Trung tâm > Phòng ban */
  const unitById = id => db.departments.find(d => d.id === id);
  function unitChain(id) {
    const out = [];
    let cur = unitById(id), guard = 0;
    while (cur && guard++ < 10) { out.unshift(cur); cur = cur.parentId ? unitById(cur.parentId) : null; }
    return out;
  }
  const unitPath = id => unitChain(id).map(u => u.name).join(' › ');
  const unitAt = (id, level) => unitChain(id).find(u => u.level === level) || null;
  const inUnit = (id, ancestorId) => !ancestorId || unitChain(id).some(u => u.id === ancestorId);
  const period = id => db.periods.find(p => p.id === id) || fail(404, 'Không tìm thấy kỳ đánh giá.');
  const setOf = (periodId, employeeId) => db.sets.find(s => s.periodId === periodId && s.employeeId === employeeId);
  const fmtD = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const empInfo = e => e && ({
    id: e.id, code: e.code, name: e.name, email: e.email, status: e.status,
    deptId: e.deptId, deptName: dept(e.deptId)?.name || '', deptPath: unitPath(e.deptId), deptLevel: dept(e.deptId)?.level || null, posId: e.posId, positionName: pos(e.posId)?.name || '',
    managerId: e.managerId, managerName: emp(e.managerId)?.name || '',
    nextManagerId: e.nextManagerId, nextManagerName: e.nextManagerId ? emp(e.nextManagerId)?.name : null,
  });

  function requireUser(u) { if (!u) fail(401, 'Chưa đăng nhập.'); return u; }
  function requireRole(u, ...roles) { requireUser(u); if (!roles.includes(u.role)) fail(403, 'Bạn không có quyền thực hiện thao tác này.'); }
  const subordinates = u => db.employees.filter(e => e.managerId === u.employeeId);
  function inScope(u, employeeId) {
    if (u.role === 'NS') return true;
    return subordinates(u).some(e => e.id === employeeId);
  }
  function currentPeriod() {
    return db.periods.find(p => p.status === 'running') || db.periods.find(p => p.status === 'evaluating') ||
      [...db.periods].filter(p => p.status === 'prep').sort((a, b) => a.start.localeCompare(b.start))[0] ||
      [...db.periods].sort((a, b) => b.start.localeCompare(a.start))[0];
  }
  function notify(employeeId, text) {
    db.notifications[employeeId] = db.notifications[employeeId] || [];
    db.notifications[employeeId].unshift({ id: nextId('n'), text, time: 'Vừa xong', read: false });
  }
  function decorateInd(ind) { return { ...ind, status: K.indicatorStatus(ind) }; }
  function setSummary(s) {
    const inds = s.indicators;
    const updated = inds.filter(i => i.result !== null).length;
    const last = inds.map(i => i.resultDate).filter(Boolean).sort().pop() || null;
    let status = 'doing';
    if (updated === 0) status = 'none';
    else if (inds.some(i => K.indicatorStatus(i) === 'risk')) status = 'risk';
    return { updated, total: inds.length, lastUpdate: last, status, submitted: !!s.submitted, submittedAt: s.submittedAt || null };
  }
  function evalStatusFor(s, group) {
    if (!s) return 'todo';
    const mine = s.evalGroups[group];
    const other = s.evalGroups[group === 'CM' ? 'NS' : 'CM'];
    if (mine === 'done' && other === 'done') return 'done';
    if (mine === 'done') return 'waiting';
    if (mine === 'draft') return 'doing';
    return 'todo';
  }
  function computeFinal(s) {
    const p = period(s.periodId);
    const score = K.totalScore(s.indicators, i => (i.evaluation ? i.evaluation.adjusted : i.result));
    s.indicators.forEach(i => { if (i.evaluation) i.evaluation.score = K.scoreOf(i, i.evaluation.adjusted); });
    s.score = score;
    s.grade = K.gradeOf(score, p.grades)?.code || null;
  }
  function validateIndicator(b) {
    if (!b.name || !String(b.name).trim()) fail(400, 'Vui lòng nhập tên chỉ tiêu.');
    if (!K.GROUPS[b.group]) fail(400, 'Nhóm chỉ tiêu không hợp lệ.');
    if (!b.unit) fail(400, 'Vui lòng chọn đơn vị.');
    if (!K.DIRECTIONS[b.direction]) fail(400, 'Hướng đánh giá không hợp lệ.');
    if (b.target === '' || b.target === null || isNaN(Number(b.target)) || Number(b.target) < 0) fail(400, 'Mục tiêu phải là số không âm.');
    const w = Number(b.weight);
    if (!Number.isInteger(w) || w <= 0 || w > 100) fail(400, 'Trọng số phải là số nguyên từ 1 đến 100.');
    if (![3, 5].includes(Number(b.levels))) fail(400, 'Thang mức đánh giá không hợp lệ.');
    return {
      name: String(b.name).trim(), group: b.group, unit: b.unit, direction: b.direction,
      target: Number(b.target), weight: w, levels: Number(b.levels),
    };
  }
  function kpiSetResponse(s, p, employeeId) {
    const e = emp(employeeId);
    const locked = !s || s.status === 'assigned' || p.status !== 'prep';
    return {
      id: s ? s.id : null, periodId: p.id, employee: empInfo(e), status: s ? s.status : 'none',
      indicators: s ? s.indicators.map(decorateInd) : [], locked,
      lockReason: s && s.status === 'assigned' ? 'Bộ KPI đã giao — khóa sửa (BR08).' : p.status !== 'prep' ? `Kỳ đang ở trạng thái ${K.PERIOD_STATUS[p.status].label} — chỉ xây dựng KPI khi kỳ ở trạng thái Chuẩn bị.` : null,
      period: p,
    };
  }
  function getEditableSet(u, setId) {
    const s = db.sets.find(x => x.id === setId) || fail(404, 'Không tìm thấy bộ KPI.');
    if (!inScope(u, s.employeeId)) fail(403, 'Nhân viên ngoài phạm vi quản lý.');
    if (s.status === 'assigned') fail(409, 'Bộ KPI đã giao, không thể sửa (BR08).', 'BR08');
    if (period(s.periodId).status !== 'prep') fail(409, 'Chỉ sửa bộ KPI khi kỳ ở trạng thái Chuẩn bị.');
    return s;
  }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || ''); }
  const accountView = a => {
    const e = emp(a.employeeId);
    return { id: a.id, username: a.username, employeeId: a.employeeId, employeeName: e?.name, employeeCode: e?.code, deptName: dept(e?.deptId)?.name, positionName: pos(e?.posId)?.name, role: a.role, roleLabel: K.ROLES[a.role], status: a.status, mustChange: a.mustChange };
  };
  const hasKpiData = employeeId => db.sets.some(s => s.employeeId === employeeId && s.indicators.length) ||
    Object.values(db.archive).some(list => list.some(r => r.employeeId === employeeId));

  /* ------------------------------------------------------------------ */
  /*  Router                                                             */
  /* ------------------------------------------------------------------ */
  /** Kết quả cuối kỳ của một kỳ (kỳ đã đóng lấy từ lưu trữ, kỳ đang đánh giá lấy từ bộ KPI đã có điểm). */
  function recordsFor(pid) {
    if (db.archive[pid]) return db.archive[pid].map(r => ({ ...r }));
    return db.sets.filter(s => s.periodId === pid && s.status === 'assigned' && s.score !== null).map(s => {
      const e = emp(s.employeeId);
      return { employeeId: e.id, name: e.name, deptId: e.deptId, score: s.score, grade: s.grade };
    });
  }
  /** Gom kết quả theo đơn vị ở một cấp (Khối / Trung tâm / Phòng ban), tính tỷ lệ từng xếp loại và đối chiếu giới hạn của kỳ. */
  function unitStats(records, p, level) {
    const quotaOn = (p.quotaLevels || []).includes(level);
    const groups = new Map();
    records.forEach(r => {
      const u = unitAt(r.deptId, level);
      if (!u) return;
      if (!groups.has(u.id)) groups.set(u.id, { unitId: u.id, name: u.name, path: unitPath(u.id), level: u.level, list: [] });
      groups.get(u.id).list.push(r);
    });
    return [...groups.values()].map(g => {
      const count = g.list.length;
      const counts = {}, ratios = {};
      p.grades.forEach(gr => {
        counts[gr.code] = g.list.filter(r => r.grade === gr.code).length;
        ratios[gr.code] = count ? K.round((counts[gr.code] / count) * 100, 1) : 0;
      });
      const applicable = quotaOn && count >= K.QUOTA_MIN_SIZE;
      const over = applicable ? p.grades.filter(gr => gr.maxRatio !== null && gr.maxRatio !== undefined && ratios[gr.code] > gr.maxRatio).map(gr => gr.code) : [];
      return {
        unitId: g.unitId, name: g.name, path: g.path, level: g.level, levelLabel: K.UNIT_LEVELS[g.level],
        count, avg: count ? K.round(g.list.reduce((n, r) => n + r.score, 0) / count, 2) : 0,
        counts, ratios, quotaOn, applicable, over,
      };
    }).sort((a, b) => a.path.localeCompare(b.path, 'vi'));
  }
  function quotaViolations(p, records) {
    const out = [];
    (p.quotaLevels || []).forEach(l => unitStats(records, p, l).filter(u => u.over.length).forEach(u => out.push({
      unitName: u.name, levelLabel: u.levelLabel,
      items: u.over.map(c => ({ code: c, ratio: u.ratios[c], max: p.grades.find(g => g.code === c).maxRatio })),
    })));
    return out;
  }

  const routes = [];
  const on = (method, pattern, fn) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, fn });
  };

  function handle(method, fullPath, body, user) {
    load();
    const [path, qs] = fullPath.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      // Đọc lại vai trò từ db (tránh client tự sửa localStorage)
      let u = null;
      if (user) {
        const acc = db.accounts.find(a => a.id === user.accountId);
        if (acc && acc.status === 'active') u = { ...user, role: acc.role, employeeId: acc.employeeId };
      }
      const result = r.fn({ params, query, body: body || {}, user: u });
      if (method !== 'GET') persist();
      return result;
    }
    fail(404, `Không tìm thấy API: ${method} ${path}`);
  }

  /* ---- Xác thực ---- */
  on('POST', '/auth/login', ({ body }) => {
    const acc = db.accounts.find(a => a.username === String(body.username || '').trim());
    if (!acc || acc.password !== body.password || acc.status !== 'active') {
      fail(400, 'Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản bị khóa.', 'LOGIN_FAILED');
    }
    const e = emp(acc.employeeId);
    return {
      token: `mock.${acc.id}.${Date.now()}`,
      user: { accountId: acc.id, username: acc.username, employeeId: e.id, name: e.name, role: acc.role, roleLabel: K.ROLES[acc.role], mustChangePassword: acc.mustChange },
    };
  });
  on('POST', '/auth/logout', () => ({ ok: true }));
  on('POST', '/auth/change-password', ({ user, body }) => {
    requireUser(user);
    const acc = db.accounts.find(a => a.id === user.accountId);
    if (acc.password !== body.oldPassword) fail(400, 'Mật khẩu hiện tại không đúng.');
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(body.newPassword || '')) fail(400, 'Mật khẩu mới tối thiểu 8 ký tự, gồm chữ và số.');
    if (body.newPassword === body.oldPassword) fail(400, 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    acc.password = body.newPassword;
    acc.mustChange = false;
    return { ok: true };
  });
  on('GET', '/auth/me', ({ user }) => requireUser(user));

  /* ---- Thông báo ---- */
  on('GET', '/notifications', ({ user }) => {
    requireUser(user);
    const list = db.notifications[user.employeeId] || [];
    return { items: list, unread: list.filter(n => !n.read).length };
  });
  on('POST', '/notifications/read-all', ({ user }) => {
    requireUser(user);
    (db.notifications[user.employeeId] || []).forEach(n => { n.read = true; });
    return { ok: true };
  });

  /* ---- Trang chủ ---- */
  on('GET', '/dashboard', ({ user }) => {
    requireUser(user);
    const p = currentPeriod();
    const notes = (db.notifications[user.employeeId] || []).slice(0, 5);
    const stats = [];
    if (user.role === 'NV') {
      const s = setOf(p.id, user.employeeId);
      const assigned = s && s.status === 'assigned';
      const inds = assigned ? s.indicators : [];
      const days = Math.ceil((new Date(p.updateDeadline) - new Date(today())) / 86400000);
      stats.push({ label: 'Chỉ tiêu được giao', value: inds.length });
      stats.push({ label: 'Đã cập nhật kết quả', value: `${inds.filter(i => i.result !== null).length}/${inds.length}` });
      stats.push({ label: 'Chỉ tiêu có nguy cơ không đạt', value: inds.filter(i => K.indicatorStatus(i) === 'risk').length });
      stats.push({ label: 'Số ngày đến hạn cập nhật', value: days >= 0 ? days : 'Quá hạn' });
    } else if (user.role === 'NS') {
      const active = db.employees.filter(e => e.status === 'active');
      const assigned = db.sets.filter(s => s.periodId === p.id && s.status === 'assigned').length;
      stats.push({ label: 'Nhân viên đang hoạt động', value: active.length });
      stats.push({ label: `Đã giao KPI kỳ ${p.name}`, value: `${assigned}/${active.length}` });
      stats.push({ label: 'Đơn vị trong cơ cấu', value: db.departments.filter(d => d.status === 'active').length });
      stats.push({ label: 'Tài khoản bị khóa', value: db.accounts.filter(a => a.status === 'locked').length });
    } else {
      const subs = subordinates(user);
      const sets = subs.map(e => setOf(p.id, e.id)).filter(s => s && s.status === 'assigned');
      const risk = sets.reduce((n, s) => n + s.indicators.filter(i => K.indicatorStatus(i) === 'risk').length, 0);
      const waiting = p.status === 'evaluating' ? sets.filter(s => s.evalGroups.CM !== 'done').length : 0;
      stats.push({ label: 'Nhân viên dưới quyền', value: subs.length });
      stats.push({ label: 'Đã giao KPI', value: `${sets.length}/${subs.length}` });
      stats.push({ label: 'Chỉ tiêu có nguy cơ không đạt', value: risk });
      stats.push({ label: 'Chờ đánh giá', value: waiting });
    }
    return { period: p, stats, notifications: notes };
  });

  /* ---- Kỳ đánh giá ---- */
  on('GET', '/periods', ({ user }) => {
    requireUser(user);
    return { items: [...db.periods].sort((a, b) => b.start.localeCompare(a.start)), currentId: currentPeriod().id };
  });
  function validatePeriodDates(b, p) {
    const { start, end } = p || b;
    if (!start || !end || start >= end) fail(400, 'Ngày bắt đầu phải trước ngày kết thúc.');
    if (!b.updateDeadline || !b.evalDeadline) fail(400, 'Vui lòng nhập đủ hạn cập nhật và hạn đánh giá.');
    if (b.updateDeadline < start || b.updateDeadline > end) fail(400, 'Hạn cập nhật phải nằm trong kỳ.');
    if (b.evalDeadline < b.updateDeadline) fail(400, 'Hạn đánh giá phải sau hoặc bằng hạn cập nhật.');
    if (b.evalDeadline > end) fail(400, 'Hạn đánh giá không được sau ngày kết thúc kỳ.');
  }
  on('POST', '/periods', ({ user, body }) => {
    requireRole(user, 'NS');
    const name = String(body.name || '').trim();
    if (!name) fail(400, 'Vui lòng nhập tên kỳ.');
    if (db.periods.some(p => p.name.toLowerCase() === name.toLowerCase())) fail(409, 'Tên kỳ đã tồn tại.');
    validatePeriodDates(body);
    const pr = Number(body.profRatio), hr = Number(body.hrRatio);
    if (pr + hr !== 100) fail(400, 'Tỷ trọng chuyên môn + nhân sự phải bằng 100%.');
    if (db.periods.some(p => !(body.end < p.start || body.start > p.end))) fail(409, 'Thời gian kỳ bị trùng với kỳ khác.');
    const rawGrades = Array.isArray(body.grades) && body.grades.length ? body.grades : K.DEFAULT_GRADES;
    const grades = rawGrades.map(g => ({ ...g, maxRatio: g.maxRatio === null || g.maxRatio === undefined || g.maxRatio === '' ? null : Number(g.maxRatio) }));
    if (grades.some(g => g.maxRatio !== null && (isNaN(g.maxRatio) || g.maxRatio < 0 || g.maxRatio > 100))) fail(400, 'Tỷ lệ xếp loại tối đa phải từ 0 đến 100%.');
    if (grades.every(g => g.maxRatio !== null) && grades.reduce((n, g) => n + g.maxRatio, 0) < 100) fail(400, 'Tổng tỷ lệ tối đa của các xếp loại phải từ 100% trở lên.');
    const quotaLevels = Array.isArray(body.quotaLevels) ? body.quotaLevels.filter(l => K.UNIT_LEVELS[l]) : K.DEFAULT_QUOTA_LEVELS;
    const p = { id: nextId('per'), name, type: body.type || 'Quý', start: body.start, end: body.end, updateDeadline: body.updateDeadline, evalDeadline: body.evalDeadline, profRatio: pr, hrRatio: hr, status: 'prep', quotaLevels, grades };
    db.periods.push(p);
    return p;
  });
  on('PUT', '/periods/:id/deadlines', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    if (p.status === 'closed') fail(409, 'Kỳ đã đóng, không thể sửa hạn.');
    validatePeriodDates(body, p);
    p.updateDeadline = body.updateDeadline;
    p.evalDeadline = body.evalDeadline;
    return p;
  });
  on('GET', '/periods/:id/start-preview', ({ user, params }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    const unassigned = db.employees
      .filter(e => e.status === 'active' && e.managerId)
      .filter(e => !(setOf(p.id, e.id)?.status === 'assigned'))
      .map(e => ({ name: e.name, deptName: dept(e.deptId)?.name, managerName: emp(e.managerId)?.name }));
    return { unassigned };
  });
  on('GET', '/periods/:id/eval-preview', ({ user, params }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    const sets = db.sets.filter(s => s.periodId === p.id && s.status === 'assigned');
    const unsubmitted = sets.filter(s => !s.submitted).map(s => {
      const e = emp(s.employeeId);
      return { name: e.name, deptPath: unitPath(e.deptId), updated: s.indicators.filter(i => i.result !== null).length, total: s.indicators.length };
    });
    return { total: sets.length, submitted: sets.length - unsubmitted.length, unsubmitted };
  });
  on('POST', '/periods/:id/transition', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    const flow = { prep: 'running', running: 'evaluating' };
    if (flow[p.status] !== body.to) fail(409, 'Chuyển trạng thái không hợp lệ theo vòng đời kỳ.');
    if (body.to === 'running' && db.periods.some(x => x.id !== p.id && ['running', 'evaluating'].includes(x.status))) {
      fail(409, 'Đang có kỳ khác chưa đóng. Hãy đóng kỳ đó trước khi bắt đầu kỳ mới.');
    }
    p.status = body.to;
    db.sets.filter(s => s.periodId === p.id && s.status === 'assigned').forEach(s =>
      notify(s.employeeId, body.to === 'running' ? `Kỳ ${p.name} đã bắt đầu — hãy cập nhật kết quả KPI` : `Kỳ ${p.name} chuyển sang giai đoạn đánh giá`));
    return p;
  });
  on('GET', '/periods/:id/close-preview', ({ user, params }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    const sets = db.sets.filter(s => s.periodId === p.id && s.status === 'assigned');
    const unscored = sets.filter(s => s.score === null).map(s => ({ name: emp(s.employeeId).name, deptName: dept(emp(s.employeeId).deptId)?.name }));
    return { total: sets.length, scored: sets.length - unscored.length, unscored, quota: quotaViolations(p, recordsFor(p.id)) };
  });
  on('POST', '/periods/:id/close', ({ user, params }) => {
    requireRole(user, 'NS');
    const p = period(params.id);
    if (p.status !== 'evaluating') fail(409, 'Chỉ đóng kỳ khi kỳ đang ở trạng thái Đang đánh giá.');
    const sets = db.sets.filter(s => s.periodId === p.id && s.status === 'assigned');
    sets.forEach(s => { if (s.score === null) s.notEvaluated = true; });
    db.archive[p.id] = sets.filter(s => s.score !== null).map(s => {
      const e = emp(s.employeeId);
      return { employeeId: e.id, name: e.name, deptId: e.deptId, score: s.score, grade: s.grade };
    });
    p.status = 'closed';
    db.employees.forEach(e => { if (e.nextManagerId) { e.managerId = e.nextManagerId; e.nextManagerId = null; } });
    return p;
  });

  /* ---- KPI của tôi ---- */
  on('GET', '/my-kpis', ({ user, query }) => {
    requireUser(user);
    const p = period(query.periodId || currentPeriod().id);
    const s = setOf(p.id, user.employeeId);
    const assigned = !!(s && s.status === 'assigned');
    const submitted = assigned && !!s.submitted;
    const running = p.status === 'running';
    const beforeDeadline = today() <= p.updateDeadline;
    const allUpdated = assigned && s.indicators.length > 0 && s.indicators.every(i => i.result !== null);
    return {
      period: p, assigned,
      canUpdate: assigned && running && beforeDeadline && !submitted,
      submitted, submittedAt: submitted ? s.submittedAt : null,
      allUpdated: !!allUpdated,
      canSubmit: !!(allUpdated && running && beforeDeadline && !submitted),
      canUnsubmit: !!(submitted && running && beforeDeadline),
      lockReason: !assigned ? null
        : !running ? `Kỳ đang ở trạng thái ${K.PERIOD_STATUS[p.status].label} — kết quả đã khóa.`
        : !beforeDeadline ? 'Đã quá hạn cập nhật kết quả.'
        : submitted ? 'Bạn đã nộp kết quả kỳ này. Bấm Hủy nộp nếu cần cập nhật lại.' : null,
      indicators: assigned ? s.indicators.map(decorateInd) : [],
    };
  });
  function mySetFor(user, periodId) {
    const p = period(periodId || currentPeriod().id);
    const s = setOf(p.id, user.employeeId);
    if (!s || s.status !== 'assigned') fail(404, 'Bạn chưa được giao KPI trong kỳ này.');
    return { p, s };
  }
  on('POST', '/my-kpis/submit', ({ user, body }) => {
    requireUser(user);
    const { p, s } = mySetFor(user, body.periodId);
    if (s.submitted) fail(409, 'Bạn đã nộp kết quả kỳ này.');
    if (p.status !== 'running') fail(409, 'Chỉ nộp kết quả khi kỳ ở trạng thái Đang thực hiện.');
    if (today() > p.updateDeadline) fail(409, 'Đã quá hạn cập nhật kết quả.');
    const missing = s.indicators.filter(i => i.result === null).map(i => i.name);
    if (missing.length) fail(400, `Chưa thể nộp: còn ${missing.length} chỉ tiêu chưa cập nhật kết quả (${missing.join(', ')}).`, 'SUBMIT_INCOMPLETE', { missing });
    s.submitted = true;
    s.submittedAt = new Date().toISOString();
    const me = emp(user.employeeId);
    if (me.managerId) notify(me.managerId, `${me.name} đã nộp kết quả KPI kỳ ${p.name}`);
    return { ok: true, message: 'Đã nộp kết quả KPI. Người đánh giá sẽ chấm khi kỳ chuyển sang giai đoạn đánh giá.' };
  });
  on('POST', '/my-kpis/unsubmit', ({ user, body }) => {
    requireUser(user);
    const { p, s } = mySetFor(user, body.periodId);
    if (!s.submitted) fail(409, 'Bạn chưa nộp kết quả kỳ này.');
    if (p.status !== 'running' || today() > p.updateDeadline) fail(409, 'Không thể hủy nộp khi kỳ đã khóa cập nhật hoặc quá hạn.');
    s.submitted = false;
    s.submittedAt = null;
    return { ok: true, message: 'Đã hủy nộp. Bạn có thể cập nhật lại kết quả.' };
  });
  on('POST', '/my-kpis/:indId/results', ({ user, params, body }) => {
    requireUser(user);
    const s = db.sets.find(x => x.employeeId === user.employeeId && x.indicators.some(i => i.id === params.indId));
    if (!s || s.status !== 'assigned') fail(404, 'Không tìm thấy chỉ tiêu được giao.');
    const p = period(s.periodId);
    if (p.status !== 'running') fail(409, 'Chỉ cập nhật kết quả khi kỳ ở trạng thái Đang thực hiện.');
    if (today() > p.updateDeadline) fail(409, 'Đã quá hạn cập nhật kết quả.');
    if (s.submitted) fail(409, 'Bạn đã nộp kết quả kỳ này. Hãy hủy nộp trước khi cập nhật.', 'SUBMITTED');
    const v = Number(body.value);
    if (body.value === '' || body.value === null || isNaN(v) || v < 0) fail(400, 'Kết quả lũy kế phải là số không âm.');
    if (!body.date || body.date < p.start || body.date > p.updateDeadline) fail(400, `Ngày cập nhật phải trong khoảng ${fmtD(p.start)} – ${fmtD(p.updateDeadline)}.`);
    const ind = s.indicators.find(i => i.id === params.indId);
    ind.result = v;
    ind.resultDate = body.date;
    ind.history.push({ value: v, date: body.date, note: body.note || '', evidenceUrl: body.evidenceUrl || '', at: new Date().toISOString() });
    return decorateInd(ind);
  });

  /* ---- Kết quả đánh giá của tôi ---- */
  on('GET', '/my-results', ({ user, query }) => {
    requireUser(user);
    const candidates = db.periods.filter(p => ['evaluating', 'closed'].includes(p.status)).sort((a, b) => b.start.localeCompare(a.start));
    const p = query.periodId ? period(query.periodId) : candidates[0];
    if (!p) return { periods: [], period: null };
    const s = setOf(p.id, user.employeeId);
    const base = { periods: candidates, period: p };
    if (!s || s.status !== 'assigned') return { ...base, hasKpi: false };
    const missing = Object.entries(s.evalGroups).filter(([, v]) => v !== 'done').map(([g]) => K.GROUPS[g]);
    const grade = s.grade ? p.grades.find(g => g.code === s.grade) : null;
    return {
      ...base, hasKpi: true, notEvaluated: !!s.notEvaluated,
      complete: missing.length === 0,
      missingGroups: missing,
      groups: { CM: s.evalGroups.CM === 'done', NS: s.evalGroups.NS === 'done' },
      score: missing.length ? null : s.score,
      grade: missing.length ? null : s.grade,
      gradeLabel: grade ? grade.label : null,
      items: s.indicators.map(i => ({
        id: i.id, name: i.name, group: i.group, unit: i.unit, weight: i.weight,
        reported: i.result,
        confirmed: s.evalGroups[i.group] === 'done' && i.evaluation ? i.evaluation.adjusted : null,
        score: s.evalGroups[i.group] === 'done' && i.evaluation ? i.evaluation.score : null,
        comment: s.evalGroups[i.group] === 'done' && i.evaluation ? i.evaluation.comment : '',
      })),
    };
  });

  /* ---- Xây dựng KPI ---- */
  on('GET', '/kpi-sets', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(query.periodId);
    const employees = (user.role === 'NS' ? db.employees.filter(e => e.managerId) : subordinates(user))
      .filter(e => e.status === 'active')
      .map(e => ({ id: e.id, name: e.name, positionName: pos(e.posId)?.name, setStatus: setOf(p.id, e.id)?.status || 'none' }));
    const employeeId = query.employeeId || employees[0]?.id;
    if (!employeeId) return { employees, set: null };
    if (!inScope(user, employeeId)) fail(403, 'Nhân viên ngoài phạm vi quản lý.');
    let s = setOf(p.id, employeeId);
    if (!s && p.status === 'prep') {
      s = { id: nextId('s'), periodId: p.id, employeeId, status: 'none', indicators: [{ id: nextId('i'), ...db.hrIndicator, result: null, resultDate: null, history: [], evaluation: null }], evalGroups: { CM: 'todo', NS: 'todo' }, score: null, grade: null };
      db.sets.push(s);
      persist();
    }
    return { employees, set: kpiSetResponse(s, p, employeeId) };
  });
  on('POST', '/kpi-sets/:id/indicators', ({ user, params, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const s = getEditableSet(user, params.id);
    const data = validateIndicator(body);
    if (data.group === 'NS' && user.role !== 'NS') fail(403, 'Chỉ tiêu nhóm Nhân sự do Bộ phận nhân sự thiết lập.');
    if (s.indicators.some(i => i.name.toLowerCase() === data.name.toLowerCase())) fail(409, 'Chỉ tiêu đã tồn tại trong bộ KPI.');
    const ind = { id: nextId('i'), ...data, hrManaged: data.group === 'NS', result: null, resultDate: null, history: [], evaluation: null };
    s.indicators.push(ind);
    if (s.status !== 'draft') s.status = 'draft';
    return decorateInd(ind);
  });
  on('PUT', '/kpi-sets/:id/indicators/:indId', ({ user, params, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const s = getEditableSet(user, params.id);
    const ind = s.indicators.find(i => i.id === params.indId) || fail(404, 'Không tìm thấy chỉ tiêu.');
    if (ind.hrManaged && user.role !== 'NS') fail(403, 'Chỉ tiêu này do Bộ phận nhân sự quản lý.');
    const data = validateIndicator(body);
    if (data.group === 'NS' && user.role !== 'NS') fail(403, 'Chỉ tiêu nhóm Nhân sự do Bộ phận nhân sự thiết lập.');
    Object.assign(ind, data);
    s.status = 'draft';
    return decorateInd(ind);
  });
  on('DELETE', '/kpi-sets/:id/indicators/:indId', ({ user, params }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const s = getEditableSet(user, params.id);
    const ind = s.indicators.find(i => i.id === params.indId) || fail(404, 'Không tìm thấy chỉ tiêu.');
    if (ind.hrManaged && user.role !== 'NS') fail(403, 'Chỉ tiêu này do Bộ phận nhân sự quản lý.');
    s.indicators = s.indicators.filter(i => i.id !== params.indId);
    s.status = 'draft';
    return { ok: true };
  });
  on('POST', '/kpi-sets/:id/save', ({ user, params, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const s = getEditableSet(user, params.id);
    const p = period(s.periodId);
    if (body.mode === 'complete') {
      if (!s.indicators.length) fail(400, 'Bộ KPI chưa có chỉ tiêu.');
      const w = K.checkWeights(s.indicators, p);
      if (!w.ok) fail(400, `Không thể lưu hoàn chỉnh: Chuyên môn ${w.cm}%/${w.needCm}%, Nhân sự ${w.ns}%/${w.needNs}%, Tổng ${w.total}%/100% (BR01, BR02).`, 'BR01');
      s.status = 'complete';
      return { set: kpiSetResponse(s, p, s.employeeId), message: 'Đã lưu hoàn chỉnh bộ KPI.' };
    }
    if (body.mode === 'template') {
      const e = emp(s.employeeId);
      db.templates[e.posId] = s.indicators.filter(i => !i.hrManaged).map(({ name, group, unit, direction, target, weight, levels }) => ({ name, group, unit, direction, target, weight, levels }));
      return { set: kpiSetResponse(s, p, s.employeeId), message: `Đã lưu thành mẫu cho vị trí ${pos(e.posId)?.name}.` };
    }
    if (s.status === 'none') s.status = 'draft';
    return { set: kpiSetResponse(s, p, s.employeeId), message: 'Đã lưu nháp.' };
  });
  on('POST', '/kpi-sets/:id/init', ({ user, params, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const s = getEditableSet(user, params.id);
    const p = period(s.periodId);
    const e = emp(s.employeeId);
    let source;
    if (body.source === 'previous') {
      const prev = db.sets
        .filter(x => x.employeeId === e.id && x.periodId !== p.id && x.status === 'assigned')
        .map(x => ({ x, start: period(x.periodId).start }))
        .filter(o => o.start < p.start)
        .sort((a, b) => b.start.localeCompare(a.start))[0];
      if (!prev) fail(404, 'Nhân viên chưa có bộ KPI ở kỳ trước.');
      source = prev.x.indicators.filter(i => !i.hrManaged);
    } else {
      source = db.templates[e.posId] || db.positionTemplates[e.posId];
      if (!source) fail(404, `Chưa có mẫu KPI cho vị trí ${pos(e.posId)?.name}.`);
    }
    const keep = s.indicators.filter(i => i.hrManaged);
    s.indicators = [
      ...source.map(({ name, group, unit, direction, target, weight, levels }) => ({ id: nextId('i'), name, group, unit, direction, target, weight, levels, hrManaged: false, result: null, resultDate: null, history: [], evaluation: null })),
      ...keep,
    ];
    s.status = 'draft';
    return { set: kpiSetResponse(s, p, s.employeeId), message: body.source === 'previous' ? 'Đã khởi tạo từ kỳ trước.' : 'Đã khởi tạo từ mẫu.' };
  });

  /* ---- Giao KPI ---- */
  on('GET', '/assignments', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(query.periodId);
    const list = (user.role === 'NS' ? db.employees.filter(e => e.managerId) : subordinates(user)).filter(e => e.status === 'active');
    return {
      period: p,
      items: list.map(e => {
        const s = setOf(p.id, e.id);
        return { employeeId: e.id, name: e.name, positionName: pos(e.posId)?.name, setStatus: s && s.indicators.length ? s.status : 'none', totalWeight: s ? s.indicators.reduce((n, i) => n + i.weight, 0) : 0 };
      }),
    };
  });
  on('POST', '/assignments', ({ user, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(body.periodId);
    if (p.status !== 'prep') fail(409, 'Chỉ giao KPI khi kỳ ở trạng thái Chuẩn bị.');
    const ids = body.employeeIds || [];
    if (!ids.length) fail(400, 'Chưa chọn nhân viên.');
    const errors = [];
    ids.forEach(id => {
      const e = emp(id);
      const s = setOf(p.id, id);
      if (!inScope(user, id)) errors.push(`${e?.name || id}: ngoài phạm vi dưới quyền.`);
      else if (s && s.status === 'assigned') errors.push(`${e.name}: đã được giao KPI trong kỳ này.`);
      else if (!s || s.status !== 'complete') errors.push(`${e.name}: bộ KPI chưa Hoàn chỉnh.`);
    });
    if (errors.length) fail(409, errors.join(' '), 'ASSIGN_INVALID', { errors });
    ids.forEach(id => {
      setOf(p.id, id).status = 'assigned';
      notify(id, `Bạn được giao KPI kỳ ${p.name}`);
    });
    return { assigned: ids.length, message: `Đã giao KPI cho ${ids.length} nhân viên.` };
  });

  /* ---- Theo dõi tiến độ ---- */
  on('GET', '/progress', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(query.periodId || currentPeriod().id);
    const list = user.role === 'NS' ? db.employees : subordinates(user);
    let rows = list.map(e => {
      const s = setOf(p.id, e.id);
      if (!s || s.status !== 'assigned') return null;
      return { employeeId: e.id, name: e.name, deptId: e.deptId, deptName: dept(e.deptId)?.name, deptPath: unitPath(e.deptId), positionName: pos(e.posId)?.name, ...setSummary(s) };
    }).filter(Boolean);
    const q = (query.q || '').toLowerCase().trim();
    if (q) rows = rows.filter(r => r.name.toLowerCase().includes(q));
    if (query.deptId) rows = rows.filter(r => inUnit(r.deptId, query.deptId));
    if (query.submitted) rows = rows.filter(r => (query.submitted === 'yes') === r.submitted);
    if (query.status) rows = rows.filter(r => r.status === query.status);
    return { period: p, items: rows };
  });
  on('GET', '/progress/:employeeId', ({ user, params, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    if (!inScope(user, params.employeeId)) fail(403, 'Nhân viên ngoài phạm vi quản lý.');
    const p = period(query.periodId || currentPeriod().id);
    const s = setOf(p.id, params.employeeId);
    if (!s) fail(404, 'Nhân viên chưa được giao KPI trong kỳ.');
    return { period: p, employee: empInfo(emp(params.employeeId)), submitted: !!s.submitted, submittedAt: s.submittedAt || null, indicators: s.indicators.map(decorateInd) };
  });

  /* ---- Đánh giá ---- */
  const myGroup = u => (u.role === 'NS' ? 'NS' : 'CM');
  on('GET', '/evaluations', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(query.periodId || currentPeriod().id);
    const g = myGroup(user);
    const list = user.role === 'NS' ? db.employees : subordinates(user);
    const items = list.map(e => {
      const s = setOf(p.id, e.id);
      if (!s || s.status !== 'assigned') return null;
      return { employeeId: e.id, name: e.name, positionName: pos(e.posId)?.name, deptPath: unitPath(e.deptId), submitted: !!s.submitted, status: evalStatusFor(s, g) };
    }).filter(Boolean);
    return { period: p, group: g, groupLabel: K.GROUPS[g], editable: p.status === 'evaluating', items };
  });
  /* Tỷ lệ xếp loại theo Khối / Trung tâm / Phòng ban trong phạm vi người đánh giá (đăng ký trước route :employeeId) */
  on('GET', '/evaluations/quota', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const p = period(query.periodId || currentPeriod().id);
    const scopeIds = user.role === 'QL' ? new Set(subordinates(user).map(e => e.id)) : null;
    let list = recordsFor(p.id);
    if (scopeIds) list = list.filter(r => r.employeeId && scopeIds.has(r.employeeId));
    const assigned = db.sets.filter(x => x.periodId === p.id && x.status === 'assigned' && (!scopeIds || scopeIds.has(x.employeeId))).length;
    const levels = {};
    K.UNIT_LEVEL_ORDER.forEach(l => { levels[l] = unitStats(list, p, l); });
    return {
      period: p, scope: user.role === 'QL' ? 'Nhân viên dưới quyền' : 'Toàn tổ chức', assigned, scored: list.length,
      quotaLevels: p.quotaLevels || [], grades: p.grades.map(g => ({ code: g.code, label: g.label, maxRatio: g.maxRatio ?? null })), levels,
    };
  });
  on('GET', '/evaluations/:employeeId', ({ user, params, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    if (!inScope(user, params.employeeId)) fail(403, 'Nhân viên ngoài phạm vi quản lý.');
    const p = period(query.periodId || currentPeriod().id);
    const s = setOf(p.id, params.employeeId);
    if (!s || s.status !== 'assigned') fail(404, 'Nhân viên chưa được giao KPI trong kỳ.');
    const g = myGroup(user);
    const done = s.evalGroups[g] === 'done';
    return {
      period: p, employee: empInfo(emp(params.employeeId)), group: g, groupLabel: K.GROUPS[g], submitted: !!s.submitted, submittedAt: s.submittedAt || null,
      status: evalStatusFor(s, g),
      locked: p.status !== 'evaluating' || done,
      lockReason: p.status !== 'evaluating' ? `Kỳ đang ở trạng thái ${K.PERIOD_STATUS[p.status].label} — chỉ đánh giá khi kỳ ở trạng thái Đang đánh giá.` : done ? 'Đã hoàn tất đánh giá nhóm này.' : null,
      items: s.indicators.filter(i => i.group === g).map(i => ({ ...decorateInd(i), evaluation: i.evaluation || { decision: 'keep', adjusted: i.result, comment: '' } })),
    };
  });
  on('PUT', '/evaluations/:employeeId', ({ user, params, body }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    if (!inScope(user, params.employeeId)) fail(403, 'Nhân viên ngoài phạm vi quản lý.');
    const p = period(body.periodId);
    if (p.status !== 'evaluating') fail(409, 'Chỉ đánh giá khi kỳ ở trạng thái Đang đánh giá.');
    const s = setOf(p.id, params.employeeId);
    const g = myGroup(user);
    if (s.evalGroups[g] === 'done') fail(409, 'Nhóm này đã hoàn tất đánh giá.');
    const errors = [];
    (body.items || []).forEach(it => {
      const ind = s.indicators.find(i => i.id === it.id && i.group === g);
      if (!ind) return;
      const decision = it.decision === 'adjust' ? 'adjust' : 'keep';
      const adjusted = decision === 'keep' ? ind.result : (it.adjusted === '' || it.adjusted === null ? null : Number(it.adjusted));
      ind.evaluation = { decision, adjusted, comment: it.comment || '', score: null };
      if (body.finalize) {
        if (ind.result === null) errors.push(`"${ind.name}" chưa có kết quả nhân viên báo cáo.`);
        else if (adjusted === null || isNaN(adjusted)) errors.push(`"${ind.name}" chưa nhập kết quả điều chỉnh.`);
        else if (decision === 'adjust' && !String(it.comment || '').trim()) errors.push(`"${ind.name}" cần nhận xét lý do điều chỉnh.`);
      }
    });
    if (body.finalize && errors.length) fail(400, 'Không thể hoàn tất đánh giá: ' + errors.join(' '), 'EVAL_INCOMPLETE', { errors });
    s.evalGroups[g] = body.finalize ? 'done' : 'draft';
    if (s.evalGroups.CM === 'done' && s.evalGroups.NS === 'done') {
      computeFinal(s);
      notify(s.employeeId, `Kết quả đánh giá kỳ ${p.name} đã sẵn sàng`);
    }
    return { status: evalStatusFor(s, g), message: body.finalize ? 'Đã hoàn tất đánh giá.' : 'Đã lưu tạm.' };
  });

  /* ---- Báo cáo ---- */
  on('GET', '/reports', ({ user, query }) => {
    requireRole(user, 'QL', 'LD', 'NS');
    const reportPeriods = db.periods.filter(p => ['evaluating', 'closed'].includes(p.status)).sort((a, b) => b.start.localeCompare(a.start));
    const p = query.periodId ? period(query.periodId) : reportPeriods.find(x => x.status === 'closed') || reportPeriods[0];
    const scopeIds = user.role === 'QL' ? new Set(subordinates(user).map(e => e.id)) : null;
    const level = K.UNIT_LEVELS[query.level] ? query.level : 'phong_ban';
    const recordsOf = pid => {
      let list = recordsFor(pid);
      if (scopeIds) list = list.filter(r => r.employeeId && scopeIds.has(r.employeeId));
      if (query.deptId) list = list.filter(r => inUnit(r.deptId, query.deptId));
      return list;
    };
    const scope = user.role === 'QL' ? 'Nhân viên dưới quyền' : 'Toàn tổ chức';
    if (!p) return { periods: reportPeriods, scope, level, empty: true };
    const base = recordsOf(p.id);
    const rows = query.grade ? base.filter(r => r.grade === query.grade) : base;
    const type = query.type || 'distribution';
    const avg = arr => (arr.length ? K.round(arr.reduce((n, r) => n + r.score, 0) / arr.length, 2) : 0);
    const units = unitStats(base, p, level);
    const quota = { levels: p.quotaLevels || [], grades: p.grades.map(g => ({ code: g.code, label: g.label, maxRatio: g.maxRatio ?? null })) };
    const total = base.length || 1;
    const overall = p.grades.map(g => Math.round((base.filter(r => r.grade === g.code).length / total) * 100));
    let chart;
    if (type === 'distribution' || type === 'quota') {
      chart = {
        title: type === 'quota' ? 'Tỷ lệ xếp loại thực tế so với giới hạn tối đa (%)' : 'Phân bố xếp loại (%)',
        labels: p.grades.map(g => g.code), values: overall, percent: true,
        limits: type === 'quota' ? p.grades.map(g => g.maxRatio ?? null) : undefined,
      };
    } else if (type === 'department') {
      chart = { title: `Điểm trung bình theo ${K.UNIT_LEVELS[level].toLowerCase()}`, labels: units.map(u => u.name), values: units.map(u => u.avg) };
    } else if (type === 'period') {
      const closed = db.periods.filter(x => ['evaluating', 'closed'].includes(x.status)).sort((a, b) => a.start.localeCompare(b.start));
      chart = { title: 'Điểm trung bình giữa các kỳ', labels: closed.map(x => x.name), values: closed.map(x => avg(recordsOf(x.id))) };
    } else {
      const top = [...rows].sort((a, b) => b.score - a.score).slice(0, 8);
      chart = { title: 'Điểm tổng theo nhân viên (top 8)', labels: top.map(r => r.name.split(' ').slice(-2).join(' ')), values: top.map(r => r.score) };
    }
    return {
      periods: reportPeriods, period: p, scope, type, level, chart, units, quota,
      violations: quotaViolations(p, base),
      rows: rows.map(r => ({ ...r, deptName: dept(r.deptId)?.name, deptPath: unitPath(r.deptId) })).sort((a, b) => b.score - a.score),
      grades: p.grades, empty: rows.length === 0,
    };
  });

  /* ---- Danh mục: Cơ cấu (Khối / Trung tâm / Phòng ban) & Vị trí ---- */
  function validateUnit(b, selfId) {
    const order = K.UNIT_LEVEL_ORDER;
    const level = K.UNIT_LEVELS[b.level] ? b.level : null;
    if (!level) fail(400, 'Vui lòng chọn cấp cơ cấu (Khối / Trung tâm / Phòng ban).');
    if (selfId && db.departments.some(c => c.parentId === selfId && order.indexOf(c.level) <= order.indexOf(level))) {
      fail(409, 'Đơn vị đang có đơn vị con thuộc cấp không hợp lệ với cấp mới.');
    }
    if (level === 'khoi') {
      if (b.parentId) fail(400, 'Khối là cấp cao nhất, không có đơn vị cha.');
      return { level, parentId: null };
    }
    const parent = unitById(b.parentId);
    if (!parent) fail(400, 'Vui lòng chọn đơn vị cha.');
    if (order.indexOf(parent.level) >= order.indexOf(level)) fail(400, 'Đơn vị cha phải thuộc cấp cao hơn.');
    if (selfId && unitChain(parent.id).some(u => u.id === selfId)) fail(400, 'Không thể chọn đơn vị con làm đơn vị cha.');
    return { level, parentId: parent.id };
  }
  function simpleCatalog(resource, list, label, usedBy) {
    const isUnit = resource === 'departments';
    on('GET', `/${resource}`, ({ user, query }) => {
      requireUser(user);
      let items = db[list];
      const q = (query.q || '').toLowerCase();
      if (q) items = items.filter(x => x.name.toLowerCase().includes(q) || x.code.toLowerCase().includes(q));
      if (query.status) items = items.filter(x => x.status === query.status);
      if (isUnit && query.level) items = items.filter(x => x.level === query.level);
      if (isUnit) items = [...items].sort((a, b) => unitPath(a.id).localeCompare(unitPath(b.id), 'vi'));
      return {
        items: items.map(x => isUnit
          ? {
            ...x, depth: unitChain(x.id).length - 1, path: unitPath(x.id), levelLabel: K.UNIT_LEVELS[x.level],
            parentName: x.parentId ? unitById(x.parentId)?.name : null,
            employeeCount: db.employees.filter(e => inUnit(e.deptId, x.id)).length,
          }
          : { ...x, employeeCount: db.employees.filter(e => e[usedBy] === x.id).length }),
      };
    });
    const validate = (b, selfId) => {
      const code = String(b.code || '').trim().toUpperCase();
      const name = String(b.name || '').trim();
      if (!code) fail(400, `Vui lòng nhập mã ${label}.`);
      if (!name) fail(400, `Vui lòng nhập tên ${label}.`);
      if (db[list].some(x => x.code === code && x.id !== selfId)) fail(409, `Mã ${label} đã tồn tại.`);
      const extra = isUnit ? validateUnit(b, selfId) : {};
      return { code, name, desc: String(b.desc || '').trim(), status: b.status === 'inactive' ? 'inactive' : 'active', ...extra };
    };
    on('POST', `/${resource}`, ({ user, body }) => {
      requireRole(user, 'NS');
      const item = { id: nextId(resource[0]), ...validate(body) };
      db[list].push(item);
      return item;
    });
    on('PUT', `/${resource}/:id`, ({ user, params, body }) => {
      requireRole(user, 'NS');
      const item = db[list].find(x => x.id === params.id) || fail(404, 'Không tìm thấy bản ghi.');
      Object.assign(item, validate(body, item.id));
      return item;
    });
    on('PATCH', `/${resource}/:id/status`, ({ user, params, body }) => {
      requireRole(user, 'NS');
      const item = db[list].find(x => x.id === params.id) || fail(404, 'Không tìm thấy bản ghi.');
      item.status = body.status === 'inactive' ? 'inactive' : 'active';
      return item;
    });
    on('DELETE', `/${resource}/:id`, ({ user, params }) => {
      requireRole(user, 'NS');
      if (isUnit && db.departments.some(x => x.parentId === params.id)) {
        fail(409, 'Không thể xóa: đơn vị đang có đơn vị con. Hãy chuyển đơn vị con sang nơi khác hoặc Ngừng hoạt động.', 'HAS_CHILDREN');
      }
      if (db.employees.some(e => e[usedBy] === params.id)) {
        fail(409, `Không thể xóa: ${label} đang được sử dụng. Hãy chuyển sang Ngừng hoạt động.`, 'IN_USE');
      }
      db[list] = db[list].filter(x => x.id !== params.id);
      return { ok: true };
    });
  }
  simpleCatalog('departments', 'departments', 'đơn vị', 'deptId');
  simpleCatalog('positions', 'positions', 'vị trí', 'posId');

  /* ---- Danh mục: Nhân viên ---- */
  on('GET', '/employees', ({ user, query }) => {
    requireUser(user);
    let items = db.employees;
    const q = (query.q || '').toLowerCase();
    if (q) items = items.filter(e => e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q));
    if (query.deptId) items = items.filter(e => inUnit(e.deptId, query.deptId));
    if (query.status) items = items.filter(e => e.status === query.status);
    if (query.withoutAccount) items = items.filter(e => !db.accounts.some(a => a.employeeId === e.id));
    return { items: items.map(e => ({ ...empInfo(e), hasKpi: hasKpiData(e.id), hasAccount: db.accounts.some(a => a.employeeId === e.id) })) };
  });
  function validateEmployee(b, selfId) {
    const code = String(b.code || '').trim().toUpperCase();
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    if (!code) fail(400, 'Vui lòng nhập mã nhân viên.');
    if (db.employees.some(e => e.code === code && e.id !== selfId)) fail(409, 'Mã nhân viên đã tồn tại.');
    if (!name) fail(400, 'Vui lòng nhập họ và tên.');
    if (!validEmail(email)) fail(400, 'Email công việc không hợp lệ.');
    if (db.employees.some(e => e.email === email && e.id !== selfId)) fail(409, 'Email đã được sử dụng trong hệ thống.');
    const d = dept(b.deptId);
    if (!d || d.status !== 'active') fail(400, 'Phòng ban không hợp lệ hoặc đã ngừng hoạt động.');
    const p = pos(b.posId);
    if (!p || p.status !== 'active') fail(400, 'Vị trí không hợp lệ hoặc đã ngừng hoạt động.');
    if (b.managerId && (!emp(b.managerId) || b.managerId === selfId)) fail(400, 'Quản lý trực tiếp không hợp lệ.');
    return { code, name, email, deptId: b.deptId, posId: b.posId, status: b.status === 'inactive' ? 'inactive' : 'active' };
  }
  on('POST', '/employees', ({ user, body }) => {
    requireRole(user, 'NS');
    const e = { id: nextId('e'), ...validateEmployee(body), managerId: body.managerId || null, nextManagerId: null };
    db.employees.push(e);
    return empInfo(e);
  });
  on('PUT', '/employees/:id', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const e = emp(params.id) || fail(404, 'Không tìm thấy nhân viên.');
    const data = validateEmployee({ ...body, code: e.code }, e.id);
    Object.assign(e, data);
    let message = 'Đã lưu thay đổi.';
    const newMgr = body.managerId || null;
    if (newMgr !== e.managerId) {
      e.nextManagerId = newMgr;
      message = 'Đã lưu. Thay đổi quản lý trực tiếp có hiệu lực từ kỳ kế tiếp.';
    } else {
      e.nextManagerId = null;
    }
    return { employee: empInfo(e), message };
  });
  on('PATCH', '/employees/:id/status', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const e = emp(params.id) || fail(404, 'Không tìm thấy nhân viên.');
    e.status = body.status === 'inactive' ? 'inactive' : 'active';
    return empInfo(e);
  });
  on('DELETE', '/employees/:id', ({ user, params }) => {
    requireRole(user, 'NS');
    if (hasKpiData(params.id)) fail(409, 'Nhân viên đã có dữ liệu KPI, không thể xóa. Hãy chuyển trạng thái sang Ngừng hoạt động để bảo toàn lịch sử.', 'HAS_KPI');
    if (db.accounts.some(a => a.employeeId === params.id)) fail(409, 'Nhân viên đang có tài khoản đăng nhập. Hãy khóa tài khoản và chuyển sang Ngừng hoạt động.');
    if (db.employees.some(e => e.managerId === params.id)) fail(409, 'Nhân viên đang là quản lý trực tiếp của người khác.');
    db.employees = db.employees.filter(e => e.id !== params.id);
    return { ok: true };
  });

  /* ---- Tài khoản ---- */
  on('GET', '/accounts', ({ user, query }) => {
    requireRole(user, 'NS');
    let items = db.accounts.map(accountView);
    const q = (query.q || '').toLowerCase();
    if (q) items = items.filter(a => a.username.includes(q) || (a.employeeName || '').toLowerCase().includes(q));
    if (query.status) items = items.filter(a => a.status === query.status);
    if (query.role) items = items.filter(a => a.role === query.role);
    return { items, currentAccountId: user.accountId };
  });
  on('POST', '/accounts', ({ user, body }) => {
    requireRole(user, 'NS');
    const username = String(body.username || '').trim().toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(username)) fail(400, 'Tên đăng nhập 3–30 ký tự, gồm chữ thường, số, dấu chấm hoặc gạch dưới.');
    if (db.accounts.some(a => a.username === username)) fail(409, 'Tên đăng nhập đã tồn tại.');
    if (!emp(body.employeeId)) fail(400, 'Vui lòng chọn nhân viên.');
    if (db.accounts.some(a => a.employeeId === body.employeeId)) fail(409, 'Nhân viên đã có tài khoản đăng nhập.');
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(body.password || '')) fail(400, 'Mật khẩu tối thiểu 8 ký tự, gồm chữ và số.');
    if (!K.ROLES[body.role]) fail(400, 'Vai trò không hợp lệ.');
    const a = { id: nextId('a'), username, employeeId: body.employeeId, role: body.role, status: body.status === 'locked' ? 'locked' : 'active', password: body.password, mustChange: true };
    db.accounts.push(a);
    return accountView(a);
  });
  on('PUT', '/accounts/:id', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const a = db.accounts.find(x => x.id === params.id) || fail(404, 'Không tìm thấy tài khoản.');
    if (!K.ROLES[body.role]) fail(400, 'Vai trò không hợp lệ.');
    const status = body.status === 'locked' ? 'locked' : 'active';
    if (a.id === user.accountId && (body.role !== a.role || status !== a.status)) fail(409, 'Không tự khóa hoặc đổi vai trò tài khoản đang đăng nhập.');
    a.role = body.role;
    a.status = status;
    return accountView(a);
  });
  on('PATCH', '/accounts/:id/status', ({ user, params, body }) => {
    requireRole(user, 'NS');
    const a = db.accounts.find(x => x.id === params.id) || fail(404, 'Không tìm thấy tài khoản.');
    if (a.id === user.accountId) fail(409, 'Không tự khóa tài khoản đang đăng nhập.');
    a.status = body.status === 'locked' ? 'locked' : 'active';
    return accountView(a);
  });
  on('POST', '/accounts/:id/reset-password', ({ user, params }) => {
    requireRole(user, 'NS');
    const a = db.accounts.find(x => x.id === params.id) || fail(404, 'Không tìm thấy tài khoản.');
    a.password = 'kpi12345';
    a.mustChange = true;
    return { ok: true, message: `Đã đặt lại mật khẩu cho ${a.username}. Người dùng bắt buộc đổi mật khẩu ở lần đăng nhập kế tiếp.` };
  });

  window.MockServer = {
    handle,
    reset() { localStorage.removeItem(STORE_KEY); load(); },
  };
})();
