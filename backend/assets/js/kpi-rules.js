/**
 * Quy tắc nghiệp vụ dùng chung (hiển thị & kiểm tra phía client).
 * Backend vẫn là nơi kiểm tra cuối cùng; các hàm ở đây giúp giao diện phản hồi ngay.
 */
(function () {
  const PERIOD_STATUS = {
    prep: { label: 'Chuẩn bị', badge: 'mu' },
    running: { label: 'Đang thực hiện', badge: 'pr' },
    evaluating: { label: 'Đang đánh giá', badge: 'wa' },
    closed: { label: 'Đã đóng', badge: 'mu' },
  };
  const PERIOD_ORDER = ['prep', 'running', 'evaluating', 'closed'];

  const ROLES = {
    NV: 'Nhân viên',
    QL: 'Người quản lý',
    NS: 'Bộ phận nhân sự',
    LD: 'Ban lãnh đạo',
  };

  const GROUPS = { CM: 'Chuyên môn', NS: 'Nhân sự' };
  const DIRECTIONS = { up: 'Càng cao càng tốt', down: 'Càng thấp càng tốt' };
  const UNITS = ['tỷ đồng', 'triệu đồng', '%', 'bug', 'dự án', 'tài liệu', 'test case', 'giờ', 'lần', 'điểm'];

  const SET_STATUS = {
    none: { label: 'Chưa có', badge: 'mu' },
    draft: { label: 'Nháp', badge: 'wa' },
    complete: { label: 'Hoàn chỉnh', badge: 'ok' },
    assigned: { label: 'Đã giao', badge: 'pr' },
  };

  const IND_STATUS = {
    none: { label: 'Chưa cập nhật', badge: 'mu' },
    risk: { label: 'Có nguy cơ không đạt', badge: 'er' },
    doing: { label: 'Đang thực hiện', badge: 'pr' },
    reached: { label: 'Đã đạt', badge: 'ok' },
  };

  const EVAL_STATUS = {
    todo: { label: 'Chưa đánh giá', badge: 'mu' },
    doing: { label: 'Đang làm', badge: 'wa' },
    waiting: { label: 'Chờ nhóm còn lại', badge: 'pr' },
    done: { label: 'Đã xong', badge: 'ok' },
  };

  const DEFAULT_GRADES = [
    { code: 'A', label: 'Xuất sắc', min: 4.5, max: 5, maxRatio: 30 },
    { code: 'B', label: 'Tốt', min: 3.5, max: 4.5, maxRatio: 60 },
    { code: 'C', label: 'Đạt yêu cầu', min: 2.5, max: 3.5 },
    { code: 'D', label: 'Cần cải thiện', min: 1.5, max: 2.5 },
    { code: 'E', label: 'Không đạt', min: 1, max: 1.5 },
  ];

  /** Thang mức: ngưỡng theo tỷ lệ đạt mục tiêu. */
  const SCALES = {
    5: [
      { level: 1, label: 'Không đạt', from: null, to: 0.6, score: 1 },
      { level: 2, label: 'Cần cải thiện', from: 0.6, to: 0.8, score: 2 },
      { level: 3, label: 'Đạt yêu cầu', from: 0.8, to: 1.0, score: 3 },
      { level: 4, label: 'Tốt', from: 1.0, to: 1.2, score: 4 },
      { level: 5, label: 'Xuất sắc', from: 1.2, to: null, score: 5 },
    ],
    3: [
      { level: 1, label: 'Không đạt', from: null, to: 0.8, score: 1 },
      { level: 2, label: 'Đạt yêu cầu', from: 0.8, to: 1.0, score: 3 },
      { level: 3, label: 'Đạt mục tiêu', from: 1.0, to: null, score: 5 },
    ],
  };

  /* Cơ cấu tổ chức: Khối > Trung tâm > Phòng ban */
  const UNIT_LEVELS = { khoi: 'Khối', trung_tam: 'Trung tâm', phong_ban: 'Phòng ban' };
  const UNIT_LEVEL_ORDER = ['khoi', 'trung_tam', 'phong_ban'];
  /* Cấp cơ cấu mặc định áp dụng giới hạn tỷ lệ xếp loại; đơn vị dưới ngưỡng này chỉ mang tính tham khảo */
  const DEFAULT_QUOTA_LEVELS = ['khoi', 'trung_tam', 'phong_ban'];
  const QUOTA_MIN_SIZE = 3;

  const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
  const num = v => (v === null || v === undefined || v === '' ? null : Number(v));

  /** Tỷ lệ đạt mục tiêu (1 = đạt đúng mục tiêu). */
  function achievement(ind, value) {
    const v = num(value);
    const t = num(ind.target);
    if (v === null || !t) return null;
    if (ind.direction === 'down') return v <= 0 ? 2 : t / v;
    return v / t;
  }

  function scoreOf(ind, value) {
    const r = achievement(ind, value);
    if (r === null) return null;
    const lv = SCALES[ind.levels || 5].find(l => (l.from === null || r >= l.from) && (l.to === null || r < l.to));
    return lv ? lv.score : null;
  }

  /** Bảng thang mức để hiển thị: tỷ lệ % và giá trị tuyệt đối. */
  function scaleRows(ind) {
    const t = num(ind.target);
    const fmt = n => String(round(n, 2)).replace('.', ',');
    return SCALES[ind.levels || 5].map(l => {
      const pct =
        l.from === null ? `< ${l.to * 100}%` :
        l.to === null ? `≥ ${l.from * 100}%` :
        `${l.from * 100}% đến < ${l.to * 100}%`;
      let abs = '—';
      if (t) {
        if (ind.direction === 'down') {
          const a = l.from === null ? null : t / l.from;
          const b = l.to === null ? null : t / l.to;
          abs = a === null ? `> ${fmt(b)}` : b === null ? `≤ ${fmt(a)}` : `> ${fmt(b)} đến ≤ ${fmt(a)}`;
        } else {
          abs = l.from === null ? `< ${fmt(l.to * t)}` : l.to === null ? `≥ ${fmt(l.from * t)}` : `${fmt(l.from * t)} đến < ${fmt(l.to * t)}`;
        }
      }
      return { ...l, pct, abs };
    });
  }

  function indicatorStatus(ind) {
    if (num(ind.result) === null) return 'none';
    const r = achievement(ind, ind.result);
    if (r >= 1) return 'reached';
    if (r < 0.6) return 'risk';
    return 'doing';
  }

  function totalScore(indicators, getValue) {
    let sum = 0;
    for (const ind of indicators) {
      const s = scoreOf(ind, getValue(ind));
      if (s === null) return null;
      sum += (s * Number(ind.weight)) / 100;
    }
    return round(sum, 2);
  }

  function gradeOf(score, grades) {
    if (score === null || score === undefined) return null;
    const list = grades || DEFAULT_GRADES;
    const sorted = [...list].sort((a, b) => b.min - a.min);
    return sorted.find(g => score >= g.min) || sorted[sorted.length - 1];
  }

  /** Kiểm tra trọng số theo nhóm (BR01, BR02). */
  function checkWeights(indicators, period) {
    const cm = indicators.filter(i => i.group === 'CM').reduce((s, i) => s + Number(i.weight || 0), 0);
    const ns = indicators.filter(i => i.group === 'NS').reduce((s, i) => s + Number(i.weight || 0), 0);
    const needCm = period ? period.profRatio : 90;
    const needNs = period ? period.hrRatio : 10;
    return {
      cm, ns, total: cm + ns, needCm, needNs,
      cmOk: cm === needCm, nsOk: ns === needNs, totalOk: cm + ns === 100,
      ok: cm === needCm && ns === needNs && cm + ns === 100,
    };
  }

  function formatValue(v, unit) {
    if (v === null || v === undefined || v === '') return '—';
    const s = String(v);
    if (unit === 'tỷ đồng') return `${s} tỷ`;
    if (unit === 'triệu đồng') return `${s} triệu`;
    if (unit === '%') return `${s}%`;
    return s;
  }
  function formatTarget(ind) {
    const base = formatValue(ind.target, ind.unit);
    return ind.direction === 'down' ? `≤ ${base}` : base;
  }

  window.KPI = {
    PERIOD_STATUS, PERIOD_ORDER, ROLES, GROUPS, DIRECTIONS, UNITS, SET_STATUS, IND_STATUS, EVAL_STATUS,
    DEFAULT_GRADES, DEFAULT_QUOTA_LEVELS, UNIT_LEVELS, UNIT_LEVEL_ORDER, QUOTA_MIN_SIZE, SCALES, round, achievement, scoreOf, scaleRows, indicatorStatus, totalScore,
    gradeOf, checkWeights, formatValue, formatTarget,
  };
})();
