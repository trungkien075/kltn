/* Theo dõi tiến độ — tình trạng thực hiện KPI của nhân viên trong kỳ */
App.page('progress', {
  title: 'Theo dõi tiến độ',
  async render(el, ctx) {
    const { esc, loading, periodOptions, options, statusBadge, emptyRow, callout, modal, fmtShort, fmtDate } = UI;
    const K = window.KPI;
    loading(el);
    const [{ list, selected }, depts] = await Promise.all([
      App.loadPeriods(p => p.status !== 'prep', ctx.query.periodId),
      API.list('departments'),
    ]);
    const statusOpts = [
      { id: 'risk', name: 'Có nguy cơ không đạt' }, { id: 'doing', name: 'Đang thực hiện' }, { id: 'none', name: 'Chưa cập nhật' },
    ];

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Theo dõi tiến độ KPI</h1><div class="sub">Tình trạng thực hiện của nhân viên trong kỳ</div></div>
        <div class="page-actions">
          <div class="field" style="width:240px"><label>Kỳ đánh giá</label><select class="select" id="period">${periodOptions(list, selected?.id)}</select></div>
        </div>
      </div>
      <div class="card">
        <div class="filters">
          <div class="field"><label>Tìm nhân viên</label><input class="input" id="q" placeholder="Nhập tên..."></div>
          <div class="field"><label>Phòng ban</label><select class="select" id="dept">${options(depts.items, '', { placeholder: 'Tất cả' })}</select></div>
          <div class="field"><label>Trạng thái</label><select class="select" id="status">${options(statusOpts, '', { placeholder: 'Mọi trạng thái' })}</select></div>
          <div class="field"><label>Nộp KPI</label><select class="select" id="submitted">${options([{ id: 'yes', name: 'Đã nộp' }, { id: 'no', name: 'Chưa nộp' }], '', { placeholder: 'Tất cả' })}</select></div>
        </div>
      </div>
      <div class="card" id="box"></div>
      <div class="note">Không có dữ liệu trong phạm vi: hiển thị trạng thái rỗng. Bấm Chi tiết: xem từng chỉ tiêu và lịch sử cập nhật.</div>`;

    el.querySelector('#period').onchange = e => ctx.navigate('progress', { periodId: e.target.value });
    const box = el.querySelector('#box');
    if (!selected) { box.innerHTML = callout('info', 'Chưa có kỳ đang thực hiện.'); return; }

    let timer;
    async function load() {
      loading(box);
      const d = await API.progress({
        periodId: selected.id,
        q: el.querySelector('#q').value.trim(),
        deptId: el.querySelector('#dept').value,
        status: el.querySelector('#status').value,
        submitted: el.querySelector('#submitted').value,
      });
      if (!ctx.isCurrent()) return;
      box.innerHTML = `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Chỉ tiêu đã cập nhật</th><th style="width:180px">Tiến độ</th><th>Cập nhật gần nhất</th><th>Trạng thái</th><th>Nộp KPI</th><th></th></tr></thead>
            <tbody>
              ${d.items.length ? d.items.map(r => {
                const pct = r.total ? Math.round((r.updated / r.total) * 100) : 0;
                return `<tr>
                  <td>${esc(r.name)}</td>
                  <td>${esc(r.deptName || '')}</td>
                  <td>${r.updated}/${r.total}</td>
                  <td><div class="stat" style="padding:0;border:none"><div class="bar" style="margin:0"><span style="width:${pct}%"></span></div></div></td>
                  <td>${fmtShort(r.lastUpdate)}</td>
                  <td>${statusBadge(K.IND_STATUS, r.status)}</td>
                  <td>${r.submitted ? UI.badge('Đã nộp', 'ok') : UI.badge('Chưa nộp', 'wa')}</td>
                  <td><button class="btn btn-sm" data-detail="${esc(r.employeeId)}">Chi tiết</button></td>
                </tr>`;
              }).join('') : emptyRow(8, 'Không có dữ liệu trong phạm vi.')}
            </tbody>
          </table>
        </div>`;
      box.querySelectorAll('[data-detail]').forEach(b => { b.onclick = () => openDetail(b.dataset.detail); });
    }

    async function openDetail(employeeId) {
      const d = await API.progressDetail(selected.id, employeeId);
      const history = d.indicators.flatMap(i => (i.history || []).map(h => ({ ...h, name: i.name, unit: i.unit })))
        .sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
      modal({
        title: d.employee.name, size: 'lg', footNote: '',
        sub: `${esc(d.employee.positionName)} · ${esc(d.employee.deptName || d.employee.deptPath || '')} / ${esc(UI.periodLabel(d.period))}`,
        body: `
          ${d.submitted ? callout('ok', `Nhân viên đã nộp kết quả kỳ này ngày ${esc(fmtDate(d.submittedAt))}.`) : callout('info', 'Nhân viên chưa nộp kết quả kỳ này.')}
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Chỉ tiêu</th><th>Mục tiêu</th><th>Trọng số</th><th>Kết quả hiện tại</th><th>% mục tiêu</th><th>Trạng thái</th></tr></thead>
            <tbody>${d.indicators.map(i => {
              const r = K.achievement(i, i.result);
              return `<tr><td>${esc(i.name)}</td><td>${esc(K.formatTarget(i))}</td><td>${i.weight}%</td><td>${esc(K.formatValue(i.result, i.unit))}</td><td>${r === null ? '—' : Math.round(r * 100) + '%'}</td><td>${statusBadge(K.IND_STATUS, i.status)}</td></tr>`;
            }).join('')}</tbody>
          </table></div>
          <div>
            <div class="card-title" style="margin-bottom:6px">Lịch sử cập nhật</div>
            <div class="table-wrap"><table class="table">
              <thead><tr><th>Ngày</th><th>Chỉ tiêu</th><th>Kết quả lũy kế</th><th>Ghi chú</th><th>Minh chứng</th></tr></thead>
              <tbody>${history.length ? history.map(h => `<tr><td>${fmtDate(h.date)}</td><td>${esc(h.name)}</td><td>${esc(K.formatValue(h.value, h.unit))}</td><td>${esc(h.note || '—')}</td><td>${h.evidenceUrl ? `<a href="${esc(h.evidenceUrl)}" target="_blank" rel="noopener">Mở</a>` : '—'}</td></tr>`).join('') : emptyRow(5, 'Chưa có lần cập nhật nào.')}</tbody>
            </table></div>
          </div>`,
        actions: [{ label: 'Đóng' }],
      });
    }

    el.querySelector('#q').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 300); };
    el.querySelector('#dept').onchange = load;
    el.querySelector('#status').onchange = load;
    el.querySelector('#submitted').onchange = load;
    await load();
  },
});