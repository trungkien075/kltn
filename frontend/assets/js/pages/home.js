/* Trang chủ — tổng quan theo vai trò */
App.page('home', {
  title: 'Trang chủ',
  async render(el, { user }) {
    const { esc, loading, lifecycle, fmtDate, emptyRow } = UI;
    loading(el);
    const d = await API.dashboard();
    const p = d.period;
    el.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Xin chào, ${esc(user.name)}</h1>
          <div class="sub">Vai trò: ${esc(user.roleLabel)} · Kỳ ${esc(p.name)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Vòng đời kỳ đánh giá</div>
        ${lifecycle(p.status)}
        <div class="small muted" style="margin-top:10px">Hạn cập nhật: ${fmtDate(p.updateDeadline)} · Hạn đánh giá: ${fmtDate(p.evalDeadline)}</div>
      </div>

      <div class="grid grid-4" style="margin-bottom:14px">
        ${d.stats.map(s => `<div class="stat"><div class="label">${esc(s.label)}</div><div class="value">${esc(s.value)}</div></div>`).join('')}
      </div>

      <div class="card">
        <div class="card-title">Thông báo gần đây</div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nội dung</th><th style="width:140px">Thời gian</th></tr></thead>
            <tbody>
              ${d.notifications.length
                ? d.notifications.map(n => `<tr><td>${esc(n.text)}</td><td>${esc(n.time)}</td></tr>`).join('')
                : emptyRow(2, 'Chưa có thông báo.')}
            </tbody>
          </table>
        </div>
      </div>`;
  },
});
