/* Đánh giá KPI — xác nhận hoặc điều chỉnh kết quả nhân viên báo cáo */
App.page('evaluate', {
  title: 'Đánh giá KPI',
  async render(el, ctx) {
    const { esc, loading, periodOptions, statusBadge, emptyRow, callout, modal, confirm, toast, run, fmtDate } = UI;
    const K = window.KPI;
    loading(el);
    const { list, selected } = await App.loadPeriods(p => p.status !== 'prep', ctx.query.periodId);
    const period = ctx.query.periodId ? selected : (list.find(p => p.status === 'evaluating') || selected);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Đánh giá KPI</h1><div class="sub">Xác nhận hoặc điều chỉnh kết quả nhân viên báo cáo</div></div>
        <div class="page-actions">
          <div class="field" style="width:240px"><label>Kỳ đánh giá</label><select class="select" id="period">${periodOptions(list, period?.id)}</select></div>
        </div>
      </div>
      <div id="periodNote"></div>
      <div class="split">
        <div class="card"><div class="card-title">Danh sách nhân viên</div><div id="list"></div></div>
        <div class="card" id="detail"></div>
      </div>`;
    el.querySelector('#period').onchange = e => ctx.navigate('evaluate', { periodId: e.target.value });
    if (!period) { el.querySelector('#list').innerHTML = callout('info', 'Chưa có kỳ đánh giá.'); return; }

    const listBox = el.querySelector('#list');
    const detail = el.querySelector('#detail');
    let rows = [];
    let current = ctx.query.employeeId || null;

    async function loadList() {
      loading(listBox);
      const d = await API.evaluations(period.id);
      if (!ctx.isCurrent()) return;
      rows = d.items;
      if (!d.editable) {
        el.querySelector('#periodNote').innerHTML = `<div style="margin-bottom:14px">${callout('info', `Kỳ ${esc(period.name)} đang ở trạng thái <b>${esc(K.PERIOD_STATUS[period.status].label)}</b> — chỉ xem; nhập đánh giá khi kỳ ở trạng thái Đang đánh giá.`)}</div>`;
      }
      if (!current || !rows.some(r => r.employeeId === current)) current = rows[0]?.employeeId || null;
      drawList();
      if (current) loadDetail(current); else detail.innerHTML = callout('info', 'Không có nhân viên được giao KPI trong kỳ.');
    }

    function drawList() {
      listBox.innerHTML = `
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Nhân viên</th><th>Trạng thái</th></tr></thead>
          <tbody>${rows.length ? rows.map(r => `
            <tr class="clickable ${r.employeeId === current ? 'selected' : ''}" data-emp="${esc(r.employeeId)}">
              <td>${esc(r.name)}<div class="small muted">${esc(r.deptName || r.deptPath || '')}</div></td><td>${statusBadge(K.EVAL_STATUS, r.status)}${r.submitted ? '' : '<div class="small text-wa">Chưa nộp</div>'}</td>
            </tr>`).join('') : emptyRow(2)}</tbody>
        </table></div>`;
      listBox.querySelectorAll('[data-emp]').forEach(tr => {
        tr.onclick = () => { current = tr.dataset.emp; drawList(); loadDetail(current); };
      });
    }

    async function loadDetail(employeeId) {
      loading(detail);
      const d = await API.evaluation(period.id, employeeId);
      if (!ctx.isCurrent() || current !== employeeId) return;
      const locked = d.locked;
      detail.innerHTML = `
        <div class="row between" style="margin-bottom:10px">
          <div><div class="card-title" style="margin:0">${esc(d.employee.name)} – Nhóm ${esc(d.groupLabel.toLowerCase())}</div><div class="small muted">${esc(d.employee.deptName || d.employee.deptPath || '')}</div></div>
          ${statusBadge(K.EVAL_STATUS, d.status)}
        </div>
        ${d.lockReason && period.status === 'evaluating' ? `<div style="margin-bottom:10px">${callout('ok', esc(d.lockReason))}</div>` : ''}
        <div style="margin-bottom:10px">${d.submitted ? callout('ok', `Nhân viên đã nộp kết quả ngày ${esc(fmtDate(d.submittedAt))}.`) : callout('wa', 'Nhân viên chưa nộp kết quả kỳ này — số liệu hiển thị là các lần cập nhật gần nhất.')}</div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Chỉ tiêu</th><th>Mục tiêu</th><th>Báo cáo</th><th>Quyết định</th><th>Kết quả điều chỉnh</th><th>Nhận xét</th></tr></thead>
          <tbody>${d.items.length ? d.items.map(i => `
            <tr data-id="${esc(i.id)}">
              <td>${esc(i.name)}</td>
              <td class="nowrap">${esc(K.formatTarget(i))}</td>
              <td class="nowrap">${i.result === null ? '<span class="text-er">Chưa báo cáo</span>' : esc(K.formatValue(i.result, i.unit))}</td>
              <td><select class="select" name="decision" ${locked ? 'disabled' : ''}>
                <option value="keep" ${i.evaluation.decision === 'keep' ? 'selected' : ''}>Giữ nguyên</option>
                <option value="adjust" ${i.evaluation.decision === 'adjust' ? 'selected' : ''}>Điều chỉnh</option></select></td>
              <td><input class="input" name="adjusted" type="number" step="any" min="0" value="${i.evaluation.adjusted ?? ''}" ${locked || i.evaluation.decision === 'keep' ? 'readonly' : ''}></td>
              <td><input class="input" name="comment" value="${esc(i.evaluation.comment || '')}" placeholder="—" ${locked ? 'readonly' : ''}></td>
            </tr>`).join('') : emptyRow(6, 'Không có chỉ tiêu thuộc nhóm này.')}</tbody>
        </table></div>
        <div class="note">Thiếu kết quả của bất kỳ chỉ tiêu nào thì không cho hoàn tất đánh giá. Chọn "Điều chỉnh" thì cần nhập kết quả và nhận xét lý do.</div>
        <div class="row between" style="margin-top:18px">
          <button class="btn" id="btnHistory">Xem lịch sử cập nhật</button>
          <div class="row">
            <button class="btn" id="btnDraft" ${locked ? 'disabled' : ''}>Lưu tạm</button>
            <button class="btn btn-primary" id="btnFinish" ${locked ? 'disabled' : ''}>Hoàn tất đánh giá</button>
          </div>
        </div>`;

      detail.querySelectorAll('tr[data-id]').forEach(tr => {
        const ind = d.items.find(i => i.id === tr.dataset.id);
        const dec = tr.querySelector('[name=decision]');
        const adj = tr.querySelector('[name=adjusted]');
        dec.onchange = () => {
          if (dec.value === 'keep') { adj.value = ind.result ?? ''; adj.readOnly = true; }
          else { adj.readOnly = false; adj.focus(); }
        };
      });

      const collect = () => Array.from(detail.querySelectorAll('tr[data-id]')).map(tr => ({
        id: tr.dataset.id,
        decision: tr.querySelector('[name=decision]').value,
        adjusted: tr.querySelector('[name=adjusted]').value,
        comment: tr.querySelector('[name=comment]').value.trim(),
      }));
      const save = async (btn, finalize) => run(btn, async () => {
        const items = collect();
        if (finalize) {
          const errs = [];
          items.forEach(it => {
            const ind = d.items.find(i => i.id === it.id);
            if (ind.result === null) errs.push(`"${ind.name}" chưa có kết quả báo cáo`);
            else if (it.decision === 'adjust' && (it.adjusted === '' || Number(it.adjusted) < 0)) errs.push(`"${ind.name}" chưa nhập kết quả điều chỉnh`);
            else if (it.decision === 'adjust' && !it.comment) errs.push(`"${ind.name}" cần nhận xét lý do điều chỉnh`);
          });
          if (errs.length) throw new Error('Không thể hoàn tất đánh giá: ' + errs.join('; ') + '.');
          const ok = await confirm({
            title: 'Hoàn tất đánh giá?',
            message: `Xác nhận hoàn tất đánh giá nhóm ${esc(d.groupLabel.toLowerCase())} của <b>${esc(d.employee.name)}</b>. Sau khi hoàn tất, kết quả nhóm này sẽ bị khóa.`,
            confirmLabel: 'Hoàn tất đánh giá',
          });
          if (!ok) return;
        }
        const r = await API.saveEvaluation(period.id, employeeId, items, finalize);
        toast(r.message, 'ok');
        const row = rows.find(x => x.employeeId === employeeId);
        if (row) row.status = r.status;
        drawList();
        if (finalize) loadDetail(employeeId);
      });
      detail.querySelector('#btnDraft').onclick = e => save(e.currentTarget, false);
      detail.querySelector('#btnFinish').onclick = e => save(e.currentTarget, true);
      detail.querySelector('#btnHistory').onclick = () => {
        const hist = d.items.flatMap(i => (i.history || []).map(h => ({ ...h, name: i.name, unit: i.unit })))
          .sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
        modal({
          title: 'Lịch sử cập nhật', sub: `${esc(d.employee.name)} · Nhóm ${esc(d.groupLabel.toLowerCase())}`, size: 'lg', footNote: '',
          body: `<div class="table-wrap"><table class="table">
            <thead><tr><th>Ngày</th><th>Chỉ tiêu</th><th>Kết quả lũy kế</th><th>Ghi chú</th><th>Minh chứng</th></tr></thead>
            <tbody>${hist.length ? hist.map(h => `<tr><td>${fmtDate(h.date)}</td><td>${esc(h.name)}</td><td>${esc(K.formatValue(h.value, h.unit))}</td><td>${esc(h.note || '—')}</td><td>${h.evidenceUrl ? `<a href="${esc(h.evidenceUrl)}" target="_blank" rel="noopener">Mở</a>` : '—'}</td></tr>`).join('') : emptyRow(5, 'Chưa có lần cập nhật nào.')}</tbody>
          </table></div>`,
          actions: [{ label: 'Đóng' }],
        });
      };
    }

    await loadList();
  },
});