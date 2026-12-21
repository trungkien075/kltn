/* Giao KPI — giao bộ KPI hoàn chỉnh cho nhân viên dưới quyền */
App.page('assign-kpi', {
  title: 'Giao KPI',
  async render(el, ctx) {
    const { esc, loading, periodOptions, statusBadge, emptyRow, callout, modal, toast } = UI;
    const K = window.KPI;
    loading(el);
    const { list, selected } = await App.loadPeriods(null, ctx.query.periodId);
    const period = ctx.query.periodId ? selected : (list.find(p => p.status === 'prep') || selected);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Giao KPI</h1><div class="sub">Giao bộ KPI hoàn chỉnh cho nhân viên dưới quyền</div></div>
        <div class="page-actions">
          <div class="field" style="width:240px"><label>Kỳ đánh giá</label><select class="select" id="period">${periodOptions(list, period?.id)}</select></div>
        </div>
      </div>
      <div class="card" id="box"></div>
      <div class="note">Nhân viên đã giao: cảnh báo trùng. Chưa Hoàn chỉnh: chuyển sang Xây dựng KPI. Ngoài phạm vi dưới quyền: từ chối.</div>`;
    el.querySelector('#period').onchange = e => ctx.navigate('assign-kpi', { periodId: e.target.value });
    const box = el.querySelector('#box');
    if (!period) { box.innerHTML = callout('info', 'Chưa có kỳ đánh giá.'); return; }

    let items = [];
    const chosen = new Set();

    async function load() {
      loading(box);
      const d = await API.assignments(period.id);
      if (!ctx.isCurrent()) return;
      items = d.items;
      chosen.clear();
      draw();
    }

    function draw() {
      const isPrep = period.status === 'prep';
      const action = it => {
        const go = `#/build-kpi?periodId=${encodeURIComponent(period.id)}&employeeId=${encodeURIComponent(it.employeeId)}`;
        if (it.setStatus === 'complete') return `<a class="btn btn-sm" href="${go}">Xem lại</a>`;
        if (it.setStatus === 'draft') return `<a class="btn btn-sm" href="${go}">Hoàn chỉnh KPI</a>`;
        if (it.setStatus === 'none') return `<a class="btn btn-sm" href="${go}">Xây dựng KPI</a>`;
        return `<a class="btn btn-sm" href="${go}">Xem</a>`;
      };
      box.innerHTML = `
        ${isPrep ? '' : `<div style="margin-bottom:12px">${callout('info', `Kỳ đang ở trạng thái ${esc(K.PERIOD_STATUS[period.status].label)} — chỉ giao KPI khi kỳ ở trạng thái Chuẩn bị.`)}</div>`}
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th style="width:36px"><input type="checkbox" id="chkAll" ${isPrep ? '' : 'disabled'}></th><th>Nhân viên</th><th>Vị trí</th><th>Trạng thái bộ KPI</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${items.length ? items.map(it => {
                const ok = isPrep && it.setStatus === 'complete';
                return `<tr>
                  <td><input type="checkbox" data-id="${esc(it.employeeId)}" ${ok ? '' : 'disabled'} ${chosen.has(it.employeeId) ? 'checked' : ''}
                    title="${it.setStatus === 'assigned' ? 'Đã giao trong kỳ này' : it.setStatus !== 'complete' ? 'Bộ KPI chưa Hoàn chỉnh' : ''}"></td>
                  <td>${esc(it.name)}</td>
                  <td>${esc(it.positionName)}</td>
                  <td>${statusBadge(K.SET_STATUS, it.setStatus)}</td>
                  <td>${action(it)}</td>
                </tr>`;
              }).join('') : emptyRow(5, 'Không có nhân viên dưới quyền.')}
            </tbody>
          </table>
        </div>
        <div class="row between" style="margin-top:16px">
          <div id="selInfo" class="muted"></div>
          <button class="btn btn-primary" id="btnAssign">Giao KPI</button>
        </div>`;

      const updateInfo = () => {
        box.querySelector('#selInfo').textContent = chosen.size ? `Đã chọn ${chosen.size} nhân viên hợp lệ.` : 'Chọn nhân viên có bộ KPI Hoàn chỉnh để giao.';
        box.querySelector('#btnAssign').disabled = !chosen.size;
      };
      box.querySelectorAll('input[data-id]').forEach(c => {
        c.onchange = () => { c.checked ? chosen.add(c.dataset.id) : chosen.delete(c.dataset.id); updateInfo(); };
      });
      const all = box.querySelector('#chkAll');
      all.onchange = () => {
        box.querySelectorAll('input[data-id]:not(:disabled)').forEach(c => { c.checked = all.checked; all.checked ? chosen.add(c.dataset.id) : chosen.delete(c.dataset.id); });
        updateInfo();
      };
      box.querySelector('#btnAssign').onclick = openConfirm;
      updateInfo();
    }

    function openConfirm() {
      const sel = items.filter(i => chosen.has(i.employeeId));
      const names = sel.map(s => s.name).join(' và ');
      const m = modal({
        title: 'Xác nhận giao KPI',
        sub: 'Kiểm tra danh sách trước khi giao bộ KPI cho nhân viên',
        footNote: `${sel.length} nhân viên hợp lệ được chọn.`,
        body: `
          <div class="grid grid-2 checkbox-box small">
            <div><div class="muted">Kỳ đánh giá</div><b>${esc(UI.periodLabel(period))}</b></div>
            <div><div class="muted">Người quản lý</div><b>${esc(ctx.user.name)}</b></div>
          </div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Nhân viên</th><th>Vị trí</th><th>Bộ KPI</th><th>Trọng số</th></tr></thead>
            <tbody>${sel.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.positionName)}</td><td>${statusBadge(K.SET_STATUS, s.setStatus)}</td><td>${s.totalWeight}%</td></tr>`).join('')}</tbody>
          </table></div>
          ${callout('ok', `${sel.length === 1 ? 'Nhân viên' : `Cả ${sel.length} nhân viên`} thuộc phạm vi quản lý, có bộ KPI Hoàn chỉnh và chưa được giao KPI trong kỳ này.`)}
          ${callout('wa', 'Sau khi giao, bộ KPI sẽ khóa sửa chỉ tiêu, mục tiêu, trọng số và thang mức đánh giá. Không giao trùng cho nhân viên đã được giao trong cùng kỳ.')}
          <label class="check checkbox-box"><input type="checkbox" id="agree"> <span>Tôi đã rà soát bộ KPI của ${esc(names)}, đồng ý giao cho kỳ ${esc(period.name)}.</span></label>`,
        actions: [
          { label: 'Hủy' },
          {
            label: `Giao KPI cho ${sel.length} nhân viên`, kind: 'primary', id: 'btnDoAssign',
            onClick: async () => {
              const r = await API.assignKpi(period.id, sel.map(s => s.employeeId));
              toast(r.message, 'ok');
              await load();
            },
          },
        ],
      });
      const btn = m.$('#btnDoAssign');
      btn.disabled = true;
      m.$('#agree').onchange = e => { btn.disabled = !e.target.checked; };
    }

    await load();
  },
});
