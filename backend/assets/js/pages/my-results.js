/* Kết quả đánh giá — điểm và xếp loại của nhân viên */
App.page('my-results', {
  title: 'Kết quả đánh giá',
  async render(el, ctx) {
    const { esc, loading, periodOptions, badge, emptyRow, callout } = UI;
    const K = window.KPI;
    loading(el);
    const d = await API.myResults(ctx.query.periodId);

    const head = `
      <div class="page-head">
        <div><h1>Kết quả đánh giá</h1><div class="sub">Điểm và xếp loại của bạn</div></div>
        <div class="page-actions">
          <div class="field" style="width:240px"><label>Kỳ đánh giá</label>
            <select class="select" id="period" ${d.periods.length ? '' : 'disabled'}>${periodOptions(d.periods, d.period?.id)}</select></div>
        </div>
      </div>`;

    if (!d.period) { el.innerHTML = head + `<div class="card">${callout('info', 'Chưa có kỳ nào ở trạng thái Đang đánh giá hoặc Đã đóng.')}</div>`; return; }
    if (!d.hasKpi) {
      el.innerHTML = head + `<div class="card"><div class="loading">${badge('Chưa có KPI', 'mu')}<div class="small muted" style="margin-top:8px">Bạn không được giao KPI trong kỳ ${esc(d.period.name)}.</div></div></div>`;
    } else {
      const groupStat = (label, ok) => `<div class="stat"><div class="label">${label}</div><div style="margin-top:10px">${ok ? badge('Đã đánh giá', 'ok') : badge('Đang chờ đánh giá', 'wa')}</div></div>`;
      el.innerHTML = head + `
        ${d.notEvaluated ? callout('wa', `Kỳ đã đóng khi bạn chưa có đủ điểm — ghi nhận <b>Không đánh giá</b>.`) + '<div style="height:14px"></div>' : ''}
        ${!d.complete && !d.notEvaluated ? callout('wa', `Đang chờ đánh giá — còn thiếu nhóm: <b>${esc(d.missingGroups.join(', '))}</b>. Điểm tổng và xếp loại sẽ hiển thị khi đủ hai nhóm.`) + '<div style="height:14px"></div>' : ''}
        <div class="grid grid-4" style="margin-bottom:14px">
          <div class="stat"><div class="label">Điểm tổng</div><div class="value">${d.complete ? esc(d.score.toFixed(2)) : '—'}</div></div>
          <div class="stat"><div class="label">Xếp loại</div><div class="value">${d.complete ? esc(d.grade) : '—'} ${d.complete && d.gradeLabel ? `<span class="small muted" style="font-weight:500">${esc(d.gradeLabel)}</span>` : ''}</div></div>
          ${groupStat('Nhóm chuyên môn', d.groups.CM)}
          ${groupStat('Nhóm nhân sự', d.groups.NS)}
        </div>
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Chỉ tiêu</th><th>Nhóm</th><th>Nhân viên báo cáo</th><th>Người đánh giá xác nhận</th><th>Điểm</th><th>Nhận xét</th></tr></thead>
              <tbody>
                ${d.items.length ? d.items.map(i => `
                  <tr>
                    <td>${esc(i.name)}</td>
                    <td>${esc(K.GROUPS[i.group])}</td>
                    <td>${esc(K.formatValue(i.reported, i.unit))}</td>
                    <td>${i.confirmed === null ? '<span class="muted">Chờ đánh giá</span>' : esc(K.formatValue(i.confirmed, i.unit))}</td>
                    <td>${i.score ?? '—'}</td>
                    <td>${esc(i.comment || '—')}</td>
                  </tr>`).join('') : emptyRow(6)}
              </tbody>
            </table>
          </div>
        </div>`;
    }
    el.querySelector('#period').onchange = e => ctx.navigate('my-results', { periodId: e.target.value });
  },
});
