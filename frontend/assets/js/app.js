/**
 * Khung ứng dụng: kiểm tra đăng nhập, menu theo vai trò, thanh trên, router theo hash (#/...).
 * Mỗi trang đăng ký qua App.page(path, { title, roles, render(el, ctx) }).
 */
(function () {
  const { esc, $, toast } = window.UI;

  const MENU = [
    { path: 'home', label: 'Trang chủ', roles: ['NV', 'QL', 'LD', 'NS'] },
    { path: 'my-kpi', label: 'KPI của tôi', roles: ['NV', 'QL', 'NS'] },
    { path: 'my-results', label: 'Kết quả đánh giá', roles: ['NV', 'QL', 'NS'] },
    { path: 'build-kpi', label: 'Xây dựng KPI', roles: ['QL', 'LD', 'NS'] },
    { path: 'assign-kpi', label: 'Giao KPI', roles: ['QL', 'LD', 'NS'] },
    { path: 'progress', label: 'Theo dõi tiến độ', roles: ['QL', 'LD', 'NS'] },
    { path: 'evaluate', label: 'Đánh giá KPI', roles: ['QL', 'LD', 'NS'] },
    { path: 'reports', label: 'Báo cáo, thống kê', roles: ['QL', 'LD', 'NS'] },
    { path: 'catalog', label: 'Danh mục và tài khoản', roles: ['NS'] },
    { path: 'periods', label: 'Quản lý kỳ đánh giá', roles: ['NS'] },
  ];

  const pages = {};
  let user = null;

  function page(path, def) { pages[path] = def; }

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    return { path: path || 'home', query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  function navigate(path, query) {
    const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
    location.hash = `#/${path}${qs}`;
  }

  function renderShell() {
    document.body.innerHTML = `
      <div class="app">
        <aside class="sidebar">
          <div class="brand">KPI · CMC TS</div>
          <nav class="nav" id="nav"></nav>
        </aside>
        <div class="main">
          <header class="topbar">
            <div class="topbar-title" id="pageTitle"></div>
            <div class="topbar-right">
              <span class="role">Vai trò: ${esc(user.roleLabel)}</span>
              <div class="dropdown">
                <button class="btn btn-sm" id="btnNotif">Thông báo</button>
                <div class="dropdown-menu hidden" id="notifMenu"></div>
              </div>
              <button class="btn btn-sm" id="btnUser" title="${esc(user.username)}">${esc(user.name)}</button>
              <button class="btn btn-sm" id="btnLogout">Đăng xuất</button>
            </div>
          </header>
          <main class="content" id="view"></main>
        </div>
      </div>`;
    $('#nav').innerHTML = MENU.filter(m => m.roles.includes(user.role))
      .map(m => `<a href="#/${m.path}" data-path="${m.path}">${esc(m.label)}</a>`).join('');
    $('#btnLogout').onclick = logout;
    $('#btnNotif').onclick = toggleNotifications;
    document.addEventListener('click', e => {
      if (!e.target.closest('.dropdown')) $('#notifMenu')?.classList.add('hidden');
    });
    loadNotifications();
  }

  let notifItems = [];
  async function loadNotifications() {
    try {
      const data = await API.notifications();
      notifItems = data.items || [];
      $('#btnNotif').textContent = `Thông báo (${data.unread})`;
    } catch { /* bỏ qua */ }
  }
  async function toggleNotifications() {
    const menu = $('#notifMenu');
    if (!menu.classList.contains('hidden')) { menu.classList.add('hidden'); return; }
    menu.innerHTML = notifItems.length
      ? notifItems.map(n => `<div class="item ${n.read ? '' : 'unread'}"><span>${esc(n.text)}</span><span class="time">${esc(n.time)}</span></div>`).join('')
      : '<div class="item muted">Không có thông báo.</div>';
    menu.classList.remove('hidden');
    try { await API.markNotificationsRead(); $('#btnNotif').textContent = 'Thông báo (0)'; notifItems.forEach(n => { n.read = true; }); } catch { /* bỏ qua */ }
  }

  /** Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên hoặc sau khi được đặt lại. */
  function forceChangePassword() {
    window.UI.modal({
      title: 'Đổi mật khẩu', size: 'sm', dismissible: false,
      sub: 'Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng hệ thống.',
      body: `
        <div class="field"><label>Mật khẩu hiện tại <span class="req">*</span></label><input class="input" type="password" name="oldPassword" autocomplete="current-password"></div>
        <div class="field"><label>Mật khẩu mới <span class="req">*</span></label><input class="input" type="password" name="newPassword" autocomplete="new-password"><span class="hint">Tối thiểu 8 ký tự, gồm chữ và số.</span></div>
        <div class="field"><label>Nhập lại mật khẩu mới <span class="req">*</span></label><input class="input" type="password" name="confirm" autocomplete="new-password"></div>`,
      actions: [
        { label: 'Đăng xuất', onClick: () => { logout(); return false; } },
        {
          label: 'Đổi mật khẩu', kind: 'primary',
          onClick: async m => {
            const o = m.$('[name=oldPassword]').value, n = m.$('[name=newPassword]').value, c = m.$('[name=confirm]').value;
            if (!o || !n) { m.showError('Vui lòng nhập đủ thông tin.'); return false; }
            if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(n)) { m.showError('Mật khẩu mới tối thiểu 8 ký tự, gồm chữ và số.'); return false; }
            if (n !== c) { m.showError('Mật khẩu nhập lại không khớp.'); return false; }
            await API.changePassword(o, n);
            user.mustChangePassword = false;
            API.Auth.save(API.Auth.getToken(), user);
            toast('Đã đổi mật khẩu.', 'ok');
          },
        },
      ],
    });
  }

  async function logout() {
    try { await API.logout(); } catch { /* vẫn đăng xuất phía client */ }
    API.Auth.clear();
    location.href = 'login.html';
  }

  let renderToken = 0;
  async function route() {
    const { path, query } = parseHash();
    const menuItem = MENU.find(m => m.path === path);
    const def = pages[path];
    const view = $('#view');
    if (!def || !menuItem || !menuItem.roles.includes(user.role)) {
      if (path !== 'home') { navigate('home'); return; }
    }
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.path === path));
    $('#pageTitle').textContent = def.title;
    document.title = `${def.title} · KPI CMC TS`;
    const token = ++renderToken;
    view.innerHTML = '';
    window.scrollTo(0, 0);
    try {
      await def.render(view, { user, query, navigate, isCurrent: () => token === renderToken, refreshNotifications: loadNotifications });
    } catch (err) {
      console.error(err);
      if (token === renderToken) view.innerHTML = window.UI.errorBlock(err);
    }
  }

  /** Lấy danh sách kỳ và chọn kỳ mặc định. */
  async function loadPeriods(filter, preferredId) {
    const data = await API.periods();
    const list = filter ? data.items.filter(filter) : data.items;
    const selected = list.find(p => p.id === preferredId) || list.find(p => p.id === data.currentId) || list[0] || null;
    return { list, selected, currentId: data.currentId };
  }

  function start() {
    user = API.Auth.getUser();
    if (!API.Auth.getToken() || !user) { location.href = 'login.html'; return; }
    renderShell();
    window.addEventListener('hashchange', route);
    route();
    if (user.mustChangePassword) forceChangePassword();
    if (APP_CONFIG.USE_MOCK) console.info('[KPI] Đang chạy với dữ liệu mẫu (APP_CONFIG.USE_MOCK = true). Gọi MockServer.reset() để khôi phục dữ liệu ban đầu.');
  }

  window.App = { page, start, navigate, loadPeriods, toast, getUser: () => user };
})();
