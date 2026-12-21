/* Xây dựng KPI — thiết lập chỉ tiêu, trọng số, mục tiêu và thang mức đánh giá */
App.page('build-kpi', {
  title: 'Xây dựng KPI',
  async render(el, ctx) {
    const { esc, loading, periodOptions, options, statusBadge, badge, emptyRow, callout, modal, confirm, toast, run } = UI;
    const K = window.KPI;
    const user = ctx.user;
    loading(el);
    const { list, selected } = await App.loadPeriods(null, ctx.query.periodId || undefined);
    // Mặc định chọn kỳ đang Chuẩn bị nếu không chỉ định
    let period = ctx.query.periodId ? selected : (list.find(p => p.status === 'prep') || selected);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Xây dựng KPI</h1><div class="sub">Thiết lập chỉ tiêu, trọng số, mục tiêu và thang mức đánh giá</div></div>
        <div class="page-actions">
          <button class="btn" id="btnInit">Khởi tạo từ mẫu / kỳ trước</button>
          <button class="btn btn-primary" id="btnAdd">+ Thêm chỉ tiêu</button>
        </div>
      </div>
      <div class="card" style="display:inline-block;max-width:100%">
        <div class="row" style="align-items:flex-end">
          <div class="field" style="width:200px"><label>Kỳ đánh giá</label><select class="select" id="period">${periodOptions(list, period?.id)}</select></div>
          <div class="field" style="width:200px"><label>Nhân viên</label><select class="select" id="employee"></select></div>
          <div id="setBadge" style="padding-bottom:5px"></div>
        </div>
      </div>
      <div id="body"></div>
      <div class="note">Không lưu hoàn chỉnh khi tổng trọng số sai (BR01, BR02); bộ KPI đã giao thì khóa sửa (BR08).</div>`;

    const body = el.querySelector('#body');
    const empSel = el.querySelector('#employee');
    let data = null; // { employees, set }

    el.querySelector('#period').onchange = e => ctx.navigate('build-kpi', { periodId: e.target.value });
    empSel.onchange = e => ctx.navigate('build-kpi', { periodId: period.id, employeeId: e.target.value });

    async function load(employeeId) {
      loading(body);
      data = await API.kpiSet(period.id, employeeId);
      if (!ctx.isCurrent()) return;
      empSel.innerHTML = options(data.employees.map(e => ({ id: e.id, name: `${e.name} – ${e.positionName}` })), data.set?.employee.id);
      draw();
    }

    function draw() {
      const s = data.set;
      if (!s) {
        el.querySelector('#setBadge').innerHTML = '';
        body.innerHTML = `<div class="card">${callout('info', 'Không có nhân viên dưới quyền để xây dựng KPI.')}</div>`;
        setToolbar(true);
        return;
      }
      el.querySelector('#setBadge').innerHTML = statusBadge(K.SET_STATUS, s.status);
      const w = K.checkWeights(s.indicators, s.period);
      const canEdit = ind => !s.locked && (!ind.hrManaged || user.role === 'NS');
      const pct = (v, need) => Math.min(100, need ? (v / need) * 100 : 0);
      body.innerHTML = `
        ${s.lockReason ? `<div style="margin-bottom:14px">${callout('info', esc(s.lockReason))}</div>` : ''}
        <div class="grid grid-2" style="margin-bottom:14px">
          <div class="stat"><div class="label">Nhóm chuyên môn (cần ${w.needCm}%)</div><div class="value ${w.cmOk ? '' : 'text-er'}">${w.cm}%</div>
            <div class="bar"><span class="${w.cm > w.needCm ? 'over' : ''}" style="width:${pct(w.cm, w.needCm)}%"></span></div></div>
          <div class="stat"><div class="label">Nhóm nhân sự (cần ${w.needNs}%)</div><div class="value ${w.nsOk ? '' : 'text-er'}">${w.ns}%</div>
            <div class="bar"><span class="${w.ns > w.needNs ? 'over' : ''}" style="width:${pct(w.ns, w.needNs)}%"></span></div></div>
        </div>
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Chỉ tiêu</th><th>Nhóm</th><th>Đơn vị</th><th>Mục tiêu</th><th>Trọng số</th><th>Thang mức</th><th>Thao tác</th></tr></thead>
              <tbody>
                ${s.indicators.length ? s.indicators.map(i => `
                  <tr>
                    <td>${esc(i.name)}</td>
                    <td>${esc(K.GROUPS[i.group])}</td>
                    <td>${esc(i.unit)}</td>
                    <td class="nowrap">${i.direction === 'down' ? '≤ ' : ''}${esc(i.target)}</td>
                    <td>${i.weight}%</td>
                    <td>${i.levels} mức</td>
                    <td>${canEdit(i)
                      ? `<div class="actions"><button class="btn btn-sm" data-edit="${esc(i.id)}">Sửa</button><button class="btn btn-sm btn-danger" data-del="${esc(i.id)}">Xóa</button></div>`
                      : i.hrManaged ? '<span class="muted small">Do Bộ phận nhân sự</span>' : '<span class="muted small">Đã khóa</span>'}</td>
                  </tr>`).join('') : emptyRow(7, 'Chưa có chỉ tiêu. Bấm "+ Thêm chỉ tiêu" hoặc khởi tạo từ mẫu.')}
              </tbody>
            </table>
          </div>
          <div class="row between" style="margin-top:18px">
            <div class="row"><b>Tổng trọng số: ${w.total}%</b> ${w.ok ? badge('Hợp lệ', 'ok') : badge('Cần cân chỉnh', 'wa')}</div>
            <div class="row">
              <button class="btn" id="btnDraft" ${s.locked ? 'disabled' : ''}>Lưu nháp</button>
              <button class="btn" id="btnTpl" ${s.locked ? 'disabled' : ''}>Lưu thành mẫu</button>
              <button class="btn btn-primary" id="btnComplete" ${s.locked ? 'disabled' : ''}>Lưu hoàn chỉnh</button>
            </div>
          </div>
        </div>`;
      setToolbar(s.locked);

      body.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => openIndicator(s.indicators.find(i => i.id === b.dataset.edit)); });
      body.querySelectorAll('[data-del]').forEach(b => {
        b.onclick = async () => {
          const ind = s.indicators.find(i => i.id === b.dataset.del);
          const ok = await confirm({ title: 'Xóa chỉ tiêu?', message: `Xóa chỉ tiêu <b>${esc(ind.name)}</b> khỏi bộ KPI của ${esc(s.employee.name)}? Bộ KPI sẽ trở về trạng thái Nháp.`, confirmLabel: 'Xóa', danger: true });
          if (!ok) return;
          await run(b, async () => { await API.deleteIndicator(s.id, ind.id); toast('Đã xóa chỉ tiêu.', 'ok'); await load(s.employee.id); });
        };
      });
      const save = (btn, mode) => run(btn, async () => {
        if (mode === 'complete' && !w.ok) {
          throw new Error(`Không thể lưu hoàn chỉnh: Chuyên môn ${w.cm}%/${w.needCm}%, Nhân sự ${w.ns}%/${w.needNs}%, Tổng ${w.total}%/100% (BR01, BR02).`);
        }
        const r = await API.saveKpiSet(s.id, mode);
        toast(r.message, 'ok');
        data.set = r.set;
        draw();
      });
      body.querySelector('#btnDraft').onclick = e => save(e.currentTarget, 'draft');
      body.querySelector('#btnTpl').onclick = e => save(e.currentTarget, 'template');
      body.querySelector('#btnComplete').onclick = e => save(e.currentTarget, 'complete');
    }

    function setToolbar(locked) {
      el.querySelector('#btnAdd').disabled = locked;
      el.querySelector('#btnInit').disabled = locked;
    }

    /* ---------- Modal thêm / sửa chỉ tiêu ---------- */
    function openIndicator(ind) {
      const s = data.set;
      const isEdit = !!ind;
      const v = ind || { name: '', group: 'CM', unit: '%', direction: 'up', target: '', weight: '', levels: 5 };
      const groupOpts = Object.entries(K.GROUPS).map(([k, l]) =>
        `<option value="${k}" ${v.group === k ? 'selected' : ''} ${k === 'NS' && user.role !== 'NS' ? 'disabled' : ''}>${l}${k === 'NS' && user.role !== 'NS' ? ' (do Bộ phận nhân sự)' : ''}</option>`).join('');
      const m = modal({
        title: isEdit ? 'Cập nhật chỉ tiêu KPI' : 'Thêm chỉ tiêu KPI',
        sub: `${esc(s.employee.name)} · ${esc(s.employee.positionName)} / ${esc(UI.periodLabel(s.period))}`,
        size: 'lg',
        body: `
          <div class="form-grid">
            <div class="field"><label>Tên chỉ tiêu <span class="req">*</span></label><input class="input" name="name" value="${esc(v.name)}" maxlength="150"></div>
            <div class="field"><label>Nhóm chỉ tiêu <span class="req">*</span></label><select class="select" name="group">${groupOpts}</select></div>
            <div class="field"><label>Đơn vị <span class="req">*</span></label><select class="select" name="unit">${options(K.UNITS, v.unit)}</select></div>
            <div class="field"><label>Hướng đánh giá <span class="req">*</span></label><select class="select" name="direction">${options(Object.entries(K.DIRECTIONS).map(([id, name]) => ({ id, name })), v.direction)}</select></div>
          </div>
          <div class="form-grid cols-3">
            <div class="field"><label>Mục tiêu <span class="req">*</span></label><input class="input" name="target" type="number" min="0" step="any" value="${esc(v.target)}"></div>
            <div class="field"><label>Trọng số (%) <span class="req">*</span></label><input class="input" name="weight" type="number" min="1" max="100" step="1" value="${esc(v.weight)}"></div>
            <div class="field"><label>Thang mức đánh giá <span class="req">*</span></label><select class="select" name="levels">${options([{ id: 5, name: '5 mức' }, { id: 3, name: '3 mức' }], v.levels)}</select></div>
          </div>
          <div id="scale"></div>
          <div id="wcheck"></div>
          ${isEdit ? callout('info', 'Chỉ được sửa trước khi giao. Bộ KPI đã giao sẽ khóa sửa chỉ tiêu, mục tiêu, trọng số và thang mức đánh giá.') : ''}`,
        actions: [
          { label: 'Hủy' },
          {
            label: isEdit ? 'Lưu thay đổi' : 'Thêm vào bản nháp', kind: 'primary',
            onClick: async mm => {
              const f = read(mm);
              const err = validate(f);
              if (err) { mm.showError(err); return false; }
              if (isEdit) await API.updateIndicator(s.id, ind.id, f);
              else await API.addIndicator(s.id, f);
              toast(isEdit ? 'Đã lưu thay đổi chỉ tiêu.' : 'Đã thêm chỉ tiêu vào bản nháp.', 'ok');
              await load(s.employee.id);
            },
          },
        ],
      });
      const read = mm => {
        const f = UI.formValues(mm.el);
        return { ...f, target: f.target === '' ? '' : Number(f.target), weight: f.weight === '' ? '' : Number(f.weight), levels: Number(f.levels) };
      };
      const validate = f => {
        if (!f.name) return 'Vui lòng nhập tên chỉ tiêu.';
        if (f.target === '' || isNaN(f.target) || f.target < 0) return 'Mục tiêu phải là số không âm.';
        if (!Number.isInteger(f.weight) || f.weight < 1 || f.weight > 100) return 'Trọng số phải là số nguyên từ 1 đến 100.';
        if (s.indicators.some(i => i.name.toLowerCase() === f.name.toLowerCase() && (!ind || i.id !== ind.id))) return 'Chỉ tiêu đã tồn tại trong bộ KPI.';
        return null;
      };
      const refresh = () => {
        const f = read(m);
        const rows = K.scaleRows(f);
        m.$('#scale').innerHTML = `
          <div class="card-title" style="margin-bottom:6px">Thang mức đánh giá · ${esc(f.name || 'Chỉ tiêu mới')}</div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Mức đánh giá</th><th>Tỷ lệ đạt mục tiêu</th><th>Kết quả (${esc(f.unit)})</th><th>Điểm</th></tr></thead>
            <tbody>${rows.map(r => `<tr><td>${r.level} · ${esc(r.label)}</td><td>${esc(r.pct)}</td><td>${f.target === '' ? '—' : esc(r.abs)}</td><td>${r.score}</td></tr>`).join('')}</tbody>
          </table></div>`;
        const others = s.indicators.filter(i => !ind || i.id !== ind.id);
        const after = K.checkWeights([...others, { group: f.group, weight: Number(f.weight) || 0 }], s.period);
        m.$('#wcheck').innerHTML = `
          <div class="checkbox-box">
            <div class="row between"><b>Kiểm tra trọng số sau khi ${isEdit ? 'sửa' : 'thêm'}</b>${after.ok ? badge('Hợp lệ', 'ok') : badge('Cần cân chỉnh', 'wa')}</div>
            <div class="small" style="margin-top:4px">Chuyên môn: ${after.cm}% / ${after.needCm}% · Nhân sự: ${after.ns}% / ${after.needNs}% · Tổng: ${after.total}% / 100%</div>
          </div>
          ${after.ok ? '' : `<div style="margin-top:10px">${callout('wa', (after.cm > after.needCm
            ? `Nhóm chuyên môn vượt ${after.cm - after.needCm}%. `
            : after.cm < after.needCm ? `Nhóm chuyên môn còn thiếu ${after.needCm - after.cm}%. ` : '') +
            `Chỉ tiêu vẫn được lưu vào bản nháp; cần cân chỉnh trọng số trước khi lưu hoàn chỉnh (${after.needCm}% chuyên môn, ${after.needNs}% nhân sự).`)}</div>`}`;
      };
      m.$$('input, select').forEach(x => x.addEventListener('input', refresh));
      refresh();
    }

    /* ---------- Khởi tạo từ mẫu / kỳ trước ---------- */
    el.querySelector('#btnInit').onclick = () => {
      const s = data.set;
      if (!s) return;
      modal({
        title: 'Khởi tạo bộ KPI', size: 'sm', footNote: '',
        sub: `${esc(s.employee.name)} · ${esc(s.employee.positionName)}`,
        body: `
          <label class="check"><input type="radio" name="src" value="template" checked> <span><b>Mẫu theo vị trí</b><br><span class="small muted">Dùng bộ KPI mẫu của vị trí ${esc(s.employee.positionName)}</span></span></label>
          <label class="check"><input type="radio" name="src" value="previous"> <span><b>Bộ KPI kỳ trước</b><br><span class="small muted">Sao chép chỉ tiêu chuyên môn đã giao ở kỳ liền trước</span></span></label>
          ${s.indicators.some(i => !i.hrManaged) ? callout('wa', 'Các chỉ tiêu chuyên môn hiện tại sẽ được thay thế. Chỉ tiêu nhóm Nhân sự được giữ nguyên.') : ''}`,
        actions: [
          { label: 'Hủy' },
          {
            label: 'Khởi tạo', kind: 'primary',
            onClick: async mm => {
              const src = mm.$('input[name=src]:checked').value;
              const r = await API.initKpiSet(s.id, src);
              toast(r.message, 'ok');
              data.set = r.set;
              draw();
            },
          },
        ],
      });
    };
    el.querySelector('#btnAdd').onclick = () => data.set && openIndicator(null);

    if (!period) { body.innerHTML = callout('info', 'Chưa có kỳ đánh giá.'); return; }
    await load(ctx.query.employeeId);
  },
});
