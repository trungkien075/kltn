/**
 * Lớp kết nối API — mọi trang chỉ gọi qua window.API.
 * Toàn bộ request đi qua hàm request() dùng fetch(). Khi APP_CONFIG.USE_MOCK = true,
 * request được chuyển sang MockServer.handle() với cùng (method, path, body) nên
 * khi có backend chỉ cần đổi cờ, không phải sửa trang.
 *
 * Quy ước response backend: JSON. Lỗi trả về HTTP 4xx/5xx với body { message, code }.
 */
(function () {
  const cfg = window.APP_CONFIG;

  class ApiError extends Error {
    constructor(message, status, code, data) {
      super(message);
      this.status = status;
      this.code = code;
      this.data = data;
    }
  }

  const Auth = {
    getToken: () => localStorage.getItem(cfg.TOKEN_KEY),
    getUser: () => {
      try { return JSON.parse(localStorage.getItem(cfg.USER_KEY)); } catch { return null; }
    },
    save(token, user) {
      localStorage.setItem(cfg.TOKEN_KEY, token);
      localStorage.setItem(cfg.USER_KEY, JSON.stringify(user));
    },
    clear() {
      localStorage.removeItem(cfg.TOKEN_KEY);
      localStorage.removeItem(cfg.USER_KEY);
    },
  };

  function buildQuery(params) {
    if (!params) return '';
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    return q ? `?${q}` : '';
  }

  async function viaMock(method, path, body) {
    await new Promise(r => setTimeout(r, cfg.MOCK_DELAY_MS));
    try {
      // clone để trang không sửa trực tiếp dữ liệu trong mock
      return JSON.parse(JSON.stringify(window.MockServer.handle(method, path, body, Auth.getUser()) ?? null));
    } catch (e) {
      if (e && e.status) throw new ApiError(e.message, e.status, e.code, e.data);
      throw e;
    }
  }

  async function request(method, path, { params, body } = {}) {
    const fullPath = path + buildQuery(params);
    if (cfg.USE_MOCK) return viaMock(method, fullPath, body);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.REQUEST_TIMEOUT_MS);
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = Auth.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await fetch(cfg.API_BASE_URL + fullPath, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (cfg.MOCK_FALLBACK && window.MockServer) {
        console.warn(`[API] Không kết nối được ${cfg.API_BASE_URL}, dùng dữ liệu mẫu cho ${method} ${fullPath}`);
        return viaMock(method, fullPath, body);
      }
      throw new ApiError('Không kết nối được máy chủ. Vui lòng thử lại.', 0, 'NETWORK');
    }
    clearTimeout(timer);

    if (res.status === 401 && path !== '/auth/login') {
      Auth.clear();
      if (!location.pathname.endsWith('login.html')) location.href = 'login.html';
      throw new ApiError('Phiên đăng nhập đã hết hạn.', 401, 'UNAUTHORIZED');
    }

    const text = await res.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    if (!res.ok) {
      const msg = (data && data.message) || `Lỗi ${res.status}`;
      throw new ApiError(msg, res.status, data && data.code, data);
    }
    return data;
  }

  const get = (p, params) => request('GET', p, { params });
  const post = (p, body) => request('POST', p, { body: body ?? {} });
  const put = (p, body) => request('PUT', p, { body });
  const patch = (p, body) => request('PATCH', p, { body });
  const del = p => request('DELETE', p);

  window.API = {
    ApiError,
    Auth,
    request,

    /* ---- Xác thực ---- */
    login: (username, password) => post('/auth/login', { username, password }),
    logout: () => post('/auth/logout'),
    me: () => get('/auth/me'),
    changePassword: (oldPassword, newPassword) => post('/auth/change-password', { oldPassword, newPassword }),

    /* ---- Chung ---- */
    dashboard: periodId => get('/dashboard', { periodId }),
    notifications: () => get('/notifications'),
    markNotificationsRead: () => post('/notifications/read-all'),

    /* ---- Kỳ đánh giá (UC quản lý kỳ) ---- */
    periods: () => get('/periods'),
    createPeriod: data => post('/periods', data),
    updateDeadlines: (id, data) => put(`/periods/${id}/deadlines`, data),
    startPreview: id => get(`/periods/${id}/start-preview`),
    transitionPeriod:(id, to) => post(`/periods/${id}/transition`, { to }),
    evalPreview: id => get(`/periods/${id}/eval-preview`), // nhân viên chưa nộp KPI
    closePreview: id => get(`/periods/${id}/close-preview`),
    closePeriod: id => post(`/periods/${id}/close`, { confirm: true }),

    /* ---- Nhân viên: KPI của tôi & Kết quả ---- */
    myKpis: periodId => get('/my-kpis', { periodId }),
    updateMyResult: (indicatorId, data) => post(`/my-kpis/${indicatorId}/results`, data),
    myResults: periodId => get('/my-results', { periodId }),
    submitMyKpis: periodId => post('/my-kpis/submit', { periodId }),     // nhân viên nộp kết quả cả kỳ
    unsubmitMyKpis: periodId => post('/my-kpis/unsubmit', { periodId }), // hủy nộp (khi kỳ còn Đang thực hiện)

    /* ---- Xây dựng KPI ---- */
    kpiSet: (periodId, employeeId) => get('/kpi-sets', { periodId, employeeId }),
    addIndicator: (setId, data) => post(`/kpi-sets/${setId}/indicators`, data),
    updateIndicator: (setId, indId, data) => put(`/kpi-sets/${setId}/indicators/${indId}`, data),
    deleteIndicator: (setId, indId) => del(`/kpi-sets/${setId}/indicators/${indId}`),
    saveKpiSet: (setId, mode) => post(`/kpi-sets/${setId}/save`, { mode }), // draft | template | complete
    initKpiSet: (setId, source) => post(`/kpi-sets/${setId}/init`, { source }), // template | previous

    /* ---- Giao KPI ---- */
    assignments: periodId => get('/assignments', { periodId }),
    assignKpi: (periodId, employeeIds) => post('/assignments', { periodId, employeeIds }),

    /* ---- Theo dõi tiến độ ---- */
    progress: params => get('/progress', params),
    progressDetail: (periodId, employeeId) => get(`/progress/${employeeId}`, { periodId }),

    /* ---- Đánh giá ---- */
    evaluations: periodId => get('/evaluations', { periodId }),
    evaluationQuota: periodId => get('/evaluations/quota', { periodId }), // tỷ lệ xếp loại theo Khối/Trung tâm/Phòng ban
    evaluation: (periodId, employeeId) => get(`/evaluations/${employeeId}`, { periodId }),
    saveEvaluation: (periodId, employeeId, items, finalize) =>
      put(`/evaluations/${employeeId}`, { periodId, items, finalize }),

    /* ---- Báo cáo ---- */
    report: params => get('/reports', params),

    /* ---- Danh mục & tài khoản ---- */
    list: (resource, params) => get(`/${resource}`, params), // departments | positions | employees | accounts
    create: (resource, data) => post(`/${resource}`, data),
    update: (resource, id, data) => put(`/${resource}/${id}`, data),
    remove: (resource, id) => del(`/${resource}/${id}`),
    setStatus: (resource, id, status) => patch(`/${resource}/${id}/status`, { status }),
    resetPassword: id => post(`/accounts/${id}/reset-password`),
  };
})();
