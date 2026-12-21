/* Báo cáo, thống kê KPI */
App.page('reports', {
  title: 'Báo cáo, thống kê',
  async render(el, ctx) {
    const { esc, loading, periodOptions, options, emptyRow, callout, quotaTable, unitOptions } = UI;
    const K = window.KPI;
    loading(el);
    const q = ctx.query;
    const [d, depts] = await Promise.all([
      API.report({ periodId: q.periodId, type: q.type, level: q.level, deptId: q.deptId, grade: q.grade }),
      API.list('departments'),
    ]);

    const hasQuota = Boolean(d.quota && Array.isArray(d.quota.grades) && Array.isArray(d.units));
    const types = [
      { id: 'distribution', name: 'Phân bố xếp loại' },
      ...(hasQuota ? [{ id: 'quota', name: 'Tỷ lệ xếp loại so với giới hạn' }] : []),
      { id: 'department', name: 'Theo phòng ban' },
      { id: 'employee', name: 'Theo nhân viên' },
      { id: 'period', name: 'So sánh giữa các kỳ' },
    ];
    const levelOpts = (K.UNIT_LEVEL_ORDER || []).map(id => ({ id, name: K.UNIT_LEVELS[id] }));
    const gradeBadge = code => {
      const kind = { A: 'ok', B: 'pr', C: 'wa', D: 'er', E: 'er' }[code] || 'mu';
      return `<span class="badge badge-${kind}">${esc(code || '—')}</span>`;
    };

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Báo cáo, thống kê KPI</h1>
          <div class="sub">Phạm vi: ${esc(d.scope === 'Toàn tổ chức' ? 'toàn tổ chức' : 'nhân viên dưới quyền')} (Người quản lý chỉ xem nhân viên dưới quyền)</div></div>
        <div class="page-actions"><button class="btn" id="btnPdf">Xuất PDF</button></div>
      </div>
      <div class="card">
        <div class="filters">
          <div class="field"><label>Kỳ đánh giá</label><select class="select" id="f-period">${periodOptions(d.periods || [], d.period?.id)}</select></div>
          <div class="field"><label>Loại báo cáo</label><select class="select" id="f-type">${options(types, d.type || 'distribution')}</select></div>
          ${hasQuota ? `<div class="field"><label>Cấp cơ cấu</label><select class="select" id="f-level">${options(levelOpts, d.level || 'phong_ban')}</select></div>` : ''}
          <div class="field"><label>Phòng ban</label><select class="select" id="f-dept">${unitOptions(depts.items || [], q.deptId || '', 'Toàn tổ chức')}</select></div>
          <div class="field"><label>Xếp loại</label><select class="select" id="f-grade">${options((d.grades || []).map(g => ({ id: g.code, name: `${g.code} – ${g.label}` })), q.grade || '', { placeholder: 'Mọi xếp loại' })}</select></div>
        </div>
      </div>
      <div id="out"></div>
      <div class="note">Đổi "Loại báo cáo" để xem phân bố xếp loại, điểm trung bình theo phòng ban, theo nhân viên hoặc so sánh giữa các kỳ. Không có dữ liệu: hiển thị trạng thái rỗng.</div>`;

    const go = () => ctx.navigate('reports', {
      periodId: el.querySelector('#f-period').value,
      type: el.querySelector('#f-type').value,
      level: el.querySelector('#f-level')?.value || '',
      deptId: el.querySelector('#f-dept').value,
      grade: el.querySelector('#f-grade').value,
    });
    el.querySelectorAll('.filters select').forEach(s => { s.onchange = go; });
    el.querySelector('#btnPdf').onclick = () => window.print();

    const out = el.querySelector('#out');
    if (!d.period || (d.empty && d.type !== 'period')) {
      out.innerHTML = `<div class="card">${callout('info', 'Không có dữ liệu báo cáo cho bộ lọc đã chọn.')}</div>`;
      return;
    }

    const c = d.chart || { title: '', labels: [], values: [] };
    const values = c.values || [];
    const labels = c.labels || [];
    const isPercent = Boolean(c.percent) || d.type === 'distribution';
    const H = 140;
    const scale = isPercent ? 100 : Math.max(...values, 0.0001);
    const grades = d.grades || [];
    const rows = d.rows || [];

    let summaryCard = '';
    if (hasQuota) {
      const level = d.level || 'phong_ban';
      const violations = d.violations || [];
      const limitText = d.quota.grades.filter(g => g.maxRatio !== null).map(g => `${g.code} ≤ ${g.maxRatio}%`).join(', ');
      summaryCard = `
        <div class="card">
          <div class="row between" style="margin-bottom:10px">
            <div>
              <div class="card-title" style="margin:0">Xếp loại theo cơ cấu · cấp ${esc((K.UNIT_LEVELS[level] || level).toLowerCase())}</div>
              <div class="small muted">Giới hạn tỷ lệ: ${esc(limitText || 'không đặt')} · Áp dụng cho: ${esc((d.quota.levels || []).map(l => K.UNIT_LEVELS[l] || l).join(', ') || 'không áp dụng')}</div>
            </div>
          </div>
          ${violations.length ? `<div style="margin-bottom:10px">${callout('wa', `Có <b>${violations.length}</b> đơn vị vượt tỷ lệ xếp loại tối đa: ${violations.slice(0, 6).map(u => `${esc(u.unitName)} (${u.items.map(i => `${esc(i.code)} ${i.ratio}% &gt; ${i.max}%`).join(', ')})`).join('; ')}${violations.length > 6 ? '…' : ''}.`)}</div>` : ''}
          ${quotaTable(d.units, d.quota.grades)}
        </div>`;
    } else {
      const deptAvg = d.deptAvg || [];
      const deptRows = deptAvg.map(dep => {
        const inDept = rows.filter(r => r.deptName === dep.deptName);
        const cells = grades.map(g => {
          const cnt = inDept.filter(r => r.grade === g.code).length;
          const pct = dep.count ? Math.round((cnt * 100) / dep.count) : 0;
          return `<td>${pct}% <span class="muted">(${cnt})</span></td>`;
        }).join('');
        return `<tr><td>${esc(dep.deptName)}</td><td>${dep.count}</td><td><b>${Number(dep.avg).toFixed(2)}</b></td>${cells}</tr>`;
      }).join('');

      summaryCard = `
        <div class="card">
          <div class="card-title">Tổng hợp theo phòng ban</div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Phòng ban</th><th>Số NV</th><th>Điểm TB</th>${grades.map(g => `<th>${esc(g.code)}</th>`).join('')}</tr></thead>
            <tbody>${deptRows || emptyRow(3 + grades.length)}</tbody>
          </table></div>
        </div>`;
    }

    out.innerHTML = `
      <div class="card">
        <div class="card-title">${esc(c.title)}</div>
        ${values.length ? `<div class="bars">${values.map((v, i) => {
          const lim = c.limits && c.limits[i] !== null && c.limits[i] !== undefined ? c.limits[i] : null;
          return `<div class="col"><div class="val">${esc(v)}${isPercent ? '%' : ''}</div>
            <div class="track" style="height:${H}px"><div class="b" style="height:${Math.max(2, (v / scale) * H)}px"></div>${lim !== null ? `<div class="lim" style="bottom:${(lim / scale) * H}px" title="Tối đa ${lim}%"></div>` : ''}</div>
            <div class="lbl">${esc(labels[i])}${lim !== null ? `<div class="small muted">≤ ${lim}%</div>` : ''}</div></div>`;
        }).join('')}</div>${c.limits ? '<div class="small muted" style="text-align:center;margin-top:8px">Đường nét đứt đỏ: tỷ lệ tối đa cho phép của xếp loại.</div>' : ''}`
          : callout('info', 'Không có dữ liệu.')}
      </div>
      ${summaryCard}
      <div class="card">
        <div class="row between"><div class="card-title">Chi tiết</div><button class="btn btn-sm" id="btnCsv">Xuất CSV</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Điểm tổng</th><th>Xếp loại</th></tr></thead>
          <tbody>${rows.length ? rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.deptPath || r.deptName)}</td><td>${r.score != null ? Number(r.score).toFixed(2) : '—'}</td><td>${gradeBadge(r.grade)}</td></tr>`).join('') : emptyRow(4)}</tbody>
        </table></div>
      </div>`;

    out.querySelector('#btnCsv').onclick = () => {
      const lines = [['Nhân viên', 'Phòng ban', 'Điểm tổng', 'Xếp loại'], ...rows.map(r => [r.name, r.deptPath || r.deptName, r.score, r.grade])]
        .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
      const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bao-cao-kpi-${d.period.name.replace(/[^\w]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    };
  },
});