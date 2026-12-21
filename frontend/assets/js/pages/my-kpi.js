/* KPI của tôi — xem KPI được giao và cập nhật kết quả lũy kế */
App.page('my-kpi', {
  title: 'KPI của tôi',
  async render(el, ctx) {
    const { esc, loading, periodOptions, statusBadge, emptyRow, callout, fmtDate, modal, toast, todayIso, badge, run } = UI;
    const K = window.KPI;
    loading(el);
    const { list, selected } = await App.loadPeriods(null, ctx.query.periodId);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>KPI của tôi</h1><div class="sub">Xem KPI được giao và cập nhật kết quả lũy kế</div></div>
        <div class="page-actions">
          <div class="field" style="width:240px"><label>Kỳ đánh giá</label>
            <select class="select" id="period">${periodOptions(list, selected?.id)}</select></div>
        </div>
      </div>
      <div class="card" id="box"></div>
      <div class="note">Chỉ cập nhật được khi kỳ ở trạng thái Đang thực hiện. Chưa được giao: hiển thị "Chưa có KPI". Cập nhật đủ tất cả chỉ tiêu mới được Nộp kết quả.</div>`;

    el.querySelector('#period').onchange = e => ctx.navigate('my-kpi', { periodId: e.target.value });
    const box = el.querySelector('#box');
    if (!selected) { box.innerHTML = callout('info', 'Chưa có kỳ đánh giá.'); return; }

    async function load() {
      loading(box);
      const d = await API.myKpis(selected.id);
      if (!ctx.isCurrent()) return;
      if (!d.assigned) {
        box.innerHTML = `<div class="loading">${UI.badge('Chưa có KPI', 'mu')}<div class="small muted" style="margin-top:8px">Bạn chưa được giao KPI trong kỳ ${esc(selected.name)}.</div></div>`;
        return;
      }
      const w = K.checkWeights(d.indicators, d.period);
      const done = d.indicators.filter(i => i.result !== null && i.result !== undefined).length;
      const total = d.indicators.length;
      const submitBar = `
        <div class="checkbox-box row between" style="margin-bottom:12px">
          <div>
            <b>Nộp kết quả kỳ: ${d.submitted ? badge('Đã nộp', 'ok') : badge('Chưa nộp', 'wa')}</b>
            <div class="small muted">Đã cập nhật ${done}/${total} chỉ tiêu${d.submitted ? ` · Nộp ngày ${esc(fmtDate(d.submittedAt))}`
              : done < total ? ' — cập nhật đủ tất cả chỉ tiêu mới nộp được.' : ' — đã đủ, bấm Nộp kết quả để gửi người đánh giá.'}</div>
          </div>
          <div class="row">
            ${d.submitted
              ? `<button class="btn" id="btnUnsubmit" ${d.canUnsubmit ? '' : 'disabled'}>Hủy nộp</button>`
              : `<button class="btn btn-primary" id="btnSubmit" ${d.canSubmit ? '' : 'disabled'}>Nộp kết quả</button>`}
          </div>
        </div>`;
      box.innerHTML = `
        ${d.lockReason ? `<div style="margin-bottom:12px">${callout('info', esc(d.lockReason))}</div>` : ''}
        ${submitBar}
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Chỉ tiêu</th><th>Nhóm</th><th>Mục tiêu</th><th>Trọng số</th><th>Kết quả hiện tại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${d.indicators.length ? d.indicators.map(i => `
                <tr>
                  <td>${esc(i.name)}</td>
                  <td>${esc(K.GROUPS[i.group])}</td>
                  <td class="nowrap">${esc(K.formatTarget(i))}</td>
                  <td>${i.weight}%</td>
                  <td class="nowrap">${esc(K.formatValue(i.result, i.unit))}</td>
                  <td>${statusBadge(K.IND_STATUS, i.status)}</td>
                  <td><button class="btn btn-sm" data-upd="${esc(i.id)}" ${d.canUpdate ? '' : 'disabled'}>Cập nhật</button></td>
                </tr>`).join('') : emptyRow(7, 'Chưa có KPI')}
            </tbody>
          </table>
        </div>
        <div style="margin-top:14px"><b>Tổng trọng số: ${w.total}%</b> <span class="muted">(Chuyên môn ${w.cm}% · Nhân sự ${w.ns}%)</span></div>`;

      box.querySelectorAll('[data-upd]').forEach(btn => {
        btn.onclick = () => openUpdate(d.period, d.indicators.find(i => i.id === btn.dataset.upd));
      });
      const bs = box.querySelector('#btnSubmit');
      if (bs) bs.onclick = async () => {
        const ok = await UI.confirm({
          title: 'Nộp kết quả KPI kỳ này?',
          message: `Bạn đã cập nhật đủ <b>${total}/${total}</b> Chỉ tiêu của kỳ <b>${esc(selected.name)}</b>Sau khi nộp, người quản lý được thông báo và bạn không thể cập nhật thêm cho đến khi hủy nộp.`,
          confirmLabel: 'Nộp kết quả',
        });
        if (!ok) return;
        await run(bs, async () => { const r = await API.submitMyKpis(selected.id); toast(r.message, 'ok'); await load(); });
      };
      const bu = box.querySelector('#btnUnsubmit');
      if (bu) bu.onclick = async () => {
        const ok = await UI.confirm({ title: 'Hủy nộp kết quả?', message: 'Bạn sẽ cập nhật lại được các chỉ tiêu và cần nộp lại sau khi hoàn tất.', confirmLabel: 'Hủy nộp', danger: true });
        if (!ok) return;
        await run(bu, async () => { const r = await API.unsubmitMyKpis(selected.id); toast(r.message, 'ok'); await load(); });
      };
    }

    function openUpdate(p, ind) {
      const defDate = todayIso() > p.updateDeadline ? p.updateDeadline : todayIso() < p.start ? p.start : todayIso();
      const history = [...(ind.history || [])].reverse();
      const m = modal({
        title: 'Cập nhật kết quả KPI',
        sub: `${esc(p.name)} – ${K.PERIOD_STATUS[p.status].label} · Hạn cập nhật: ${fmtDate(p.updateDeadline)}`,
        body: `
          <div class="checkbox-box">
            <div style="font-weight:600;margin-bottom:6px">${esc(ind.name)}</div>
            <div class="grid grid-4 small">
              <div><div class="muted">Mục tiêu</div><b>${esc(K.formatTarget(ind))}</b></div>
              <div><div class="muted">Kết quả hiện tại</div><b>${esc(K.formatValue(ind.result, ind.unit))}</b></div>
              <div><div class="muted">Nhóm</div><b>${esc(K.GROUPS[ind.group])}</b></div>
              <div><div class="muted">Trọng số</div><b>${ind.weight}%</b></div>
            </div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Kết quả lũy kế mới <span class="req">*</span></label>
              <input class="input" name="value" type="number" min="0" step="any" value="${ind.result ?? ''}">
              <span class="hint" id="equiv">Đơn vị: ${esc(ind.unit)}</span></div>
            <div class="field"><label>Ngày cập nhật <span class="req">*</span></label>
              <input class="input" name="date" type="date" min="${p.start}" max="${p.updateDeadline}" value="${defDate}"></div>
          </div>
          <div id="replaceNote"></div>
          <div class="field"><label>Ghi chú / Minh chứng</label>
            <textarea class="textarea" name="note" placeholder="VD: Doanh thu đã nghiệm thu đến ngày ... theo biên bản đối soát"></textarea></div>
          <div class="field"><label>Liên kết minh chứng</label>
            <input class="input" name="evidenceUrl" type="url" placeholder="https://"></div>
          ${callout('info', 'Chỉ cập nhật kết quả khi kỳ ở trạng thái Đang thực hiện và chưa quá hạn. Khi chuyển sang Đang đánh giá hoặc Đã đóng, kết quả sẽ được khóa.')}
          ${history.length ? `
            <div>
              <div class="card-title" style="margin-bottom:6px">Lịch sử cập nhật</div>
              <div class="table-wrap"><table class="table">
                <thead><tr><th>Ngày</th><th>Kết quả lũy kế</th><th>Ghi chú</th></tr></thead>
                <tbody>${history.map(h => `<tr><td>${fmtDate(h.date)}</td><td>${esc(K.formatValue(h.value, ind.unit))}</td><td>${esc(h.note || '—')}</td></tr>`).join('')}</tbody>
              </table></div>
            </div>` : ''}`,
        actions: [
          { label: 'Hủy' },
          {
            label: 'Lưu kết quả', kind: 'primary',
            onClick: async mm => {
              const v = UI.formValues(mm.el);
              if (v.value === '' || isNaN(Number(v.value)) || Number(v.value) < 0) { mm.showError('Kết quả lũy kế phải là số không âm.'); return false; }
              if (!v.date) { mm.showError('Vui lòng chọn ngày cập nhật.'); return false; }
              if (v.evidenceUrl && !/^https?:\/\//i.test(v.evidenceUrl)) { mm.showError('Liên kết minh chứng phải bắt đầu bằng http:// hoặc https://'); return false; }
              await API.updateMyResult(ind.id, { value: Number(v.value), date: v.date, note: v.note, evidenceUrl: v.evidenceUrl });
              toast('Đã lưu kết quả KPI.', 'ok');
              load();
            },
          },
        ],
      });
      const input = m.$('[name=value]');
      const refresh = () => {
        const val = input.value;
        const r = K.achievement(ind, val);
        m.$('#equiv').textContent = `Đơn vị: ${ind.unit}` + (r !== null ? ` · Tương đương ${Math.round(r * 100)}% mục tiêu` : '');
        m.$('#replaceNote').innerHTML = val !== '' && ind.result !== null && ind.result !== undefined
          ? callout('info', `Nhập tổng kết quả lũy kế tính đến ngày cập nhật. Giá trị <b>${esc(K.formatValue(val, ind.unit))}</b> sẽ thay thế <b>${esc(K.formatValue(ind.result, ind.unit))}</b> hiện tại, không cộng thêm vào kết quả cũ.`)
          : '';
      };
      input.addEventListener('input', refresh);
      refresh();
    }

    await load();
  },
});
