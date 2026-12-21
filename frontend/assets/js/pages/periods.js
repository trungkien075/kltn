/* Quản lý kỳ đánh giá — tạo và điều hành kỳ theo vòng đời (Bộ phận nhân sự) */
App.page('periods', {
  title: 'Quản lý kỳ đánh giá',
  async render(el, ctx) {
    const { esc, loading, options, statusBadge, emptyRow, callout, modal, toast, run, lifecycle, fmtDate, fmtShort } = UI;
    const K = window.KPI;
    loading(el);
    let data = await API.periods();
    let selId = ctx.query.periodId || data.currentId;

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Quản lý kỳ đánh giá</h1><div class="sub">Tạo và điều hành kỳ theo vòng đời</div></div>
        <div class="page-actions"><button class="btn btn-primary" id="btnCreate">+ Tạo kỳ mới</button></div>
      </div>
      <div class="card" id="current"></div>
      <div class="card"><div class="card-title">Danh sách kỳ</div><div id="list"></div></div>
      <div class="note">Bắt đầu kỳ: cảnh báo nhân viên chưa được giao KPI. Đóng kỳ khi còn nhân viên chưa có điểm: cảnh báo, đánh dấu "Không đánh giá". Kỳ đã chạy: khóa sửa tỷ trọng và bảng xếp loại.</div>`;

    const cur = el.querySelector('#current');
    const listBox = el.querySelector('#list');

    async function reload() {
      data = await API.periods();
      draw();
    }

    function draw() {
      const p = data.items.find(x => x.id === selId) || data.items[0];
      if (!p) { cur.innerHTML = callout('info', 'Chưa có kỳ đánh giá. Bấm "+ Tạo kỳ mới".'); listBox.innerHTML = ''; return; }
      selId = p.id;
      const next = { prep: { to: 'running', label: 'Bắt đầu kỳ' }, running: { to: 'evaluating', label: 'Chuyển sang đánh giá' } }[p.status];
      cur.innerHTML = `
        <div class="row" style="margin-bottom:10px"><h3 style="font-size:16px">${esc(p.name)}</h3>${statusBadge(K.PERIOD_STATUS, p.status)}
          <span class="small muted">${fmtDate(p.start)} – ${fmtDate(p.end)} · Hạn cập nhật ${fmtDate(p.updateDeadline)} · Hạn đánh giá ${fmtDate(p.evalDeadline)}</span></div>
        ${lifecycle(p.status)}
        <div class="row" style="margin-top:12px">
          ${next ? `<button class="btn btn-primary" id="btnNext">${next.label}</button>` : ''}
          <button class="btn" id="btnClose" ${p.status === 'evaluating' ? '' : 'disabled'}>Đóng kỳ</button>
          <button class="btn" id="btnDeadline" ${p.status === 'closed' ? 'disabled' : ''}>Sửa hạn</button>
        </div>`;
      listBox.innerHTML = `
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Kỳ</th><th>Loại</th><th>Thời gian</th><th>Hạn cập nhật</th><th>Hạn đánh giá</th><th>Tỷ trọng nhân sự</th><th>Trạng thái</th></tr></thead>
          <tbody>${data.items.length ? data.items.map(x => `
            <tr class="clickable ${x.id === selId ? 'selected' : ''}" data-id="${esc(x.id)}">
              <td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${fmtShort(x.start)} – ${fmtShort(x.end)}</td>
              <td>${fmtShort(x.updateDeadline)}</td><td>${fmtShort(x.evalDeadline)}</td><td>${x.hrRatio}%</td>
              <td>${statusBadge(K.PERIOD_STATUS, x.status)}</td></tr>`).join('') : emptyRow(7)}</tbody>
        </table></div>`;
      listBox.querySelectorAll('[data-id]').forEach(tr => { tr.onclick = () => { selId = tr.dataset.id; draw(); }; });
      if (next) cur.querySelector('#btnNext').onclick = e => (next.to === 'running' ? startPeriod(e.currentTarget, p) : toEvaluating(e.currentTarget, p));
      cur.querySelector('#btnClose').onclick = () => closePeriod(p);
      cur.querySelector('#btnDeadline').onclick = () => editDeadlines(p);
    }

    /* ---------- Bắt đầu / chuyển trạng thái ---------- */
    async function startPeriod(btn, p) {
      const pre = await run(btn, () => API.startPreview(p.id));
      if (!pre) return;
      modal({
        title: `Bắt đầu kỳ ${p.name}?`, size: 'sm', footNote: '',
        body: `
          <div>Kỳ sẽ chuyển sang trạng thái <b>Đang thực hiện</b>. Nhân viên được giao KPI có thể cập nhật kết quả đến ${fmtDate(p.updateDeadline)}. Tỷ trọng và bảng xếp loại sẽ bị khóa sửa.</div>
          ${pre.unassigned.length ? `
            ${callout('wa', `Còn <b>${pre.unassigned.length}</b> nhân viên chưa được giao KPI trong kỳ này.`)}
            <div class="table-wrap"><table class="table"><thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Quản lý</th></tr></thead>
            <tbody>${pre.unassigned.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.deptName)}</td><td>${esc(u.managerName || '—')}</td></tr>`).join('')}</tbody></table></div>`
            : callout('ok', 'Tất cả nhân viên đã được giao KPI.')}`,
        actions: [
          { label: 'Hủy' },
          { label: 'Bắt đầu kỳ', kind: 'primary', onClick: async () => { await API.transitionPeriod(p.id, 'running'); toast(`Kỳ ${p.name} đã bắt đầu.`, 'ok'); await reload(); } },
        ],
      });
    }
    async function toEvaluating(btn, p) {
      const pre = await run(btn, () => API.evalPreview(p.id));
      if (!pre) return;
      modal({
        title: 'Chuyển sang đánh giá?', size: 'sm', footNote: '',
        body: `
          <div>Kỳ <b>${esc(p.name)}</b> sẽ chuyển sang <b>Đang đánh giá</b>. Nhân viên không thể cập nhật kết quả nữa; người quản lý và Bộ phận nhân sự bắt đầu đánh giá đến ${fmtDate(p.evalDeadline)}.</div>
          ${pre.unsubmitted.length ? `
            ${callout('wa', `Còn <b>${pre.unsubmitted.length}</b>/${pre.total} nhân viên chưa nộp kết quả KPI. Người đánh giá sẽ chấm theo các lần cập nhật gần nhất của họ.`)}
            <div class="table-wrap"><table class="table"><thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Đã cập nhật</th></tr></thead>
            <tbody>${pre.unsubmitted.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.deptName || u.deptPath || '—')}</td><td>${u.updated}/${u.total}</td></tr>`).join('')}</tbody></table></div>`
            : callout('ok', 'Tất cả nhân viên đã nộp kết quả KPI.')}`,
        actions: [
          { label: 'Hủy' },
          { label: 'Chuyển sang đánh giá', kind: 'primary', onClick: async () => { await API.transitionPeriod(p.id, 'evaluating'); toast('Đã chuyển kỳ sang Đang đánh giá.', 'ok'); await reload(); } },
        ],
      });
    }

    /* ---------- Đóng kỳ ---------- */
    async function closePeriod(p) {
      const pre = await API.closePreview(p.id);
      const m = modal({
        title: 'Xác nhận đóng kỳ đánh giá?', sub: `${esc(p.name)} · ${K.PERIOD_STATUS[p.status].label}`,
        footNote: 'Vui lòng rà soát trước khi xác nhận.',
        body: `
          <div class="grid grid-4 checkbox-box small">
            <div><div class="muted">Phạm vi kỳ</div><b>${fmtShort(p.start)} – ${fmtDate(p.end)}</b></div>
            <div><div class="muted">Đã có điểm</div><b>${pre.scored} / ${pre.total} nhân viên</b></div>
            <div><div class="muted">Chưa có điểm</div><b class="${pre.unscored.length ? 'text-er' : ''}">${pre.unscored.length} nhân viên</b></div>
            <div><div class="muted">Sau khi đóng</div><b>Đã đóng</b></div>
          </div>
          ${pre.unscored.length ? `
            ${callout('wa', `Còn ${pre.unscored.length} nhân viên chưa có điểm. Nếu tiếp tục đóng kỳ, các nhân viên này sẽ được đánh dấu <b>Không đánh giá</b>, không được mặc định tính điểm 0.`)}
            <div class="table-wrap"><table class="table"><thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Khi đóng kỳ</th></tr></thead>
              <tbody>${pre.unscored.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.deptName)}</td><td>${UI.badge('Không đánh giá', 'mu')}</td></tr>`).join('')}</tbody></table></div>` : callout('ok', 'Tất cả nhân viên đã có điểm.')}
          ${callout('er', 'Đóng kỳ sẽ chốt kết quả và chuyển trạng thái sang Đã đóng. Sau đó không thể cập nhật kết quả hoặc sửa điểm đánh giá trong kỳ này.')}
          <label class="check checkbox-box"><input type="checkbox" id="agree"> <span>Tôi đã rà soát danh sách${pre.unscored.length ? ` và hiểu rằng ${pre.unscored.length} nhân viên chưa có điểm sẽ được ghi nhận là Không đánh giá` : ''}.</span></label>
          ${pre.unscored.length ? '<div class="small muted">Nếu cần bổ sung điểm, chọn Hủy để quay lại hoàn tất đánh giá trước khi đóng kỳ.</div>' : ''}`,
        actions: [
          { label: 'Hủy' },
          { label: 'Đóng kỳ', kind: 'danger', id: 'btnDoClose', onClick: async () => { await API.closePeriod(p.id); toast(`Đã đóng kỳ ${p.name}.`, 'ok'); await reload(); } },
        ],
      });
      const b = m.$('#btnDoClose');
      b.disabled = true;
      m.$('#agree').onchange = e => { b.disabled = !e.target.checked; };
    }

    /* ---------- Sửa hạn ---------- */
    function gradeTable(grades, editable) {
      return `<div class="table-wrap"><table class="table">
        <thead><tr><th>Mã</th><th>Xếp loại</th><th>Khoảng điểm tổng hợp</th></tr></thead>
        <tbody>${grades.map((g, i) => `<tr>
          <td>${editable ? `<input class="input" style="min-width:50px;width:60px" data-g="code" data-i="${i}" value="${esc(g.code)}">` : esc(g.code)}</td>
          <td>${editable ? `<input class="input" data-g="label" data-i="${i}" value="${esc(g.label)}">` : esc(g.label)}</td>
          <td>${editable
            ? `<div class="row" style="flex-wrap:nowrap"><input class="input" style="min-width:70px;width:80px" type="number" step="0.1" min="1" max="5" data-g="min" data-i="${i}" value="${g.min}"> <span class="muted nowrap">≤ Điểm ${i === 0 ? '≤' : '<'} ${g.max}</span></div>`
            : `${String(g.min).replace('.', ',')} ≤ Điểm ${i === 0 ? '≤' : '<'} ${String(g.max).replace('.', ',')}`}</td>
        </tr>`).join('')}</tbody></table></div>`;
    }

    function editDeadlines(p) {
      const m = modal({
        title: 'Sửa hạn kỳ đánh giá', sub: `${esc(p.name)} · ${K.PERIOD_STATUS[p.status].label}`,
        body: `
          <div class="grid grid-4 checkbox-box small">
            <div><div class="muted">Phạm vi kỳ <span class="badge badge-mu">Không thay đổi</span></div><b>${fmtShort(p.start)} – ${fmtDate(p.end)}</b></div>
            <div><div class="muted">Hạn cập nhật hiện tại</div><b>${fmtDate(p.updateDeadline)}</b></div>
            <div><div class="muted">Hạn đánh giá hiện tại</div><b>${fmtDate(p.evalDeadline)}</b></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Hạn cập nhật mới <span class="req">*</span></label><input class="input" type="date" name="updateDeadline" min="${p.start}" max="${p.end}" value="${p.updateDeadline}"></div>
            <div class="field"><label>Hạn đánh giá mới <span class="req">*</span></label><input class="input" type="date" name="evalDeadline" min="${p.start}" max="${p.end}" value="${p.evalDeadline}"></div>
          </div>
          <div id="dl"></div>
          ${p.status !== 'prep' ? `
            <div class="card-title" style="margin:0">Cấu hình đã khóa khi kỳ bắt đầu</div>
            <div class="form-grid">
              <div class="field"><label>Tỷ trọng chuyên môn <span class="badge badge-mu">Chỉ xem</span></label><input class="input" value="${p.profRatio}%" readonly></div>
              <div class="field"><label>Tỷ trọng nhân sự <span class="badge badge-mu">Chỉ xem</span></label><input class="input" value="${p.hrRatio}%" readonly></div>
            </div>
            <div class="small muted">Bảng xếp loại <span class="badge badge-mu">Chỉ xem</span></div>
            ${gradeTable(p.grades, false)}
            ${callout('info', 'Kỳ đã chạy: chỉ được sửa hạn. Không thể thay đổi tỷ trọng chuyên môn / nhân sự hoặc bảng xếp loại.')}` : ''}`,
        actions: [
          { label: 'Hủy' },
          {
            label: 'Lưu hạn mới', kind: 'primary',
            onClick: async mm => {
              const f = UI.formValues(mm.el);
              const err = checkDeadlines(p.start, p.end, f.updateDeadline, f.evalDeadline);
              if (err) { mm.showError(err); return false; }
              await API.updateDeadlines(p.id, f);
              toast('Đã lưu hạn mới.', 'ok');
              await reload();
            },
          },
        ],
      });
      const upd = () => {
        const f = UI.formValues(m.el);
        const err = checkDeadlines(p.start, p.end, f.updateDeadline, f.evalDeadline);
        m.$('#dl').innerHTML = err ? callout('er', esc(err))
          : callout('info', `Hạn mới hợp lệ: ${fmtShort(f.updateDeadline)} ≤ ${fmtShort(f.evalDeadline)} ≤ ${fmtDate(p.end)}. Việc đổi hạn không làm thay đổi dữ liệu kết quả đã cập nhật.`);
      };
      m.$$('input[type=date]').forEach(i => { i.oninput = upd; });
      upd();
    }

    function checkDeadlines(start, end, upd, ev) {
      if (!start || !end) return 'Vui lòng nhập ngày bắt đầu và ngày kết thúc.';
      if (start >= end) return 'Ngày bắt đầu phải trước ngày kết thúc.';
      if (!upd || !ev) return 'Vui lòng nhập hạn cập nhật và hạn đánh giá.';
      if (upd < start || upd > end) return 'Hạn cập nhật phải nằm trong kỳ.';
      if (ev < upd) return 'Hạn đánh giá phải sau hoặc bằng hạn cập nhật.';
      if (ev > end) return 'Hạn đánh giá không được sau ngày kết thúc kỳ.';
      return null;
    }

    /* ---------- Tạo kỳ mới ---------- */
    function suggestNext() {
      const last = [...data.items].sort((a, b) => b.end.localeCompare(a.end))[0];
      const startD = last ? new Date(last.end + 'T00:00:00') : new Date();
      startD.setDate(startD.getDate() + 1);
      const y = startD.getFullYear();
      const q = Math.floor(startD.getMonth() / 3) + 1;
      const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const s = new Date(y, (q - 1) * 3, 1);
      const e = new Date(y, q * 3, 0);
      return {
        name: `Quý ${q}/${y}`, type: 'Quý', start: iso(s), end: iso(e),
        updateDeadline: iso(new Date(y, q * 3 - 1, 15)), evalDeadline: iso(new Date(y, q * 3 - 1, 25)),
      };
    }

    function openCreate() {
      const s = suggestNext();
      const grades = K.DEFAULT_GRADES.map(g => ({ code: g.code, label: g.label, min: g.min, max: g.max }));
      const m = modal({
        title: 'Tạo kỳ đánh giá', sub: 'Thiết lập kỳ mới · Trạng thái ban đầu: Chuẩn bị', size: 'lg',
        body: `
          <div class="form-grid">
            <div class="field"><label>Tên kỳ <span class="req">*</span></label><input class="input" name="name" value="${esc(s.name)}"></div>
            <div class="field"><label>Loại kỳ <span class="req">*</span></label><select class="select" name="type">${options(['Quý', 'Tháng', '6 tháng', 'Năm'], s.type)}</select></div>
            <div class="field"><label>Ngày bắt đầu <span class="req">*</span></label><input class="input" type="date" name="start" value="${s.start}"></div>
            <div class="field"><label>Ngày kết thúc <span class="req">*</span></label><input class="input" type="date" name="end" value="${s.end}"></div>
            <div class="field"><label>Hạn cập nhật kết quả <span class="req">*</span></label><input class="input" type="date" name="updateDeadline" value="${s.updateDeadline}"></div>
            <div class="field"><label>Hạn đánh giá <span class="req">*</span></label><input class="input" type="date" name="evalDeadline" value="${s.evalDeadline}"></div>
            <div class="field"><label>Tỷ trọng chuyên môn (%) <span class="req">*</span></label><input class="input" type="number" min="0" max="100" name="profRatio" value="90"></div>
            <div class="field"><label>Tỷ trọng nhân sự (%) <span class="req">*</span></label><input class="input" type="number" min="0" max="100" name="hrRatio" value="10"></div>
          </div>
          <div class="card-title" style="margin:0">Bảng xếp loại <span class="small muted" style="font-weight:400">· Thang điểm tổng hợp từ 1 đến 5</span></div>
          <div id="grades">${gradeTable(grades, true)}</div>
          <div id="chk"></div>
          ${callout('info', 'Kỳ được tạo ở trạng thái Chuẩn bị. Khi kỳ bắt đầu chạy, tỷ trọng và bảng xếp loại sẽ khóa sửa.')}`,
        actions: [
          { label: 'Hủy' },
          {
            label: 'Tạo kỳ đánh giá', kind: 'primary',
            onClick: async mm => {
              const f = collect(mm);
              const err = validate(f);
              if (err) { mm.showError(err); return false; }
              const p = await API.createPeriod(f);
              selId = p.id;
              toast(`Đã tạo kỳ ${p.name}.`, 'ok');
              await reload();
            },
          },
        ],
      });
      const collect = mm => {
        const f = UI.formValues(mm.$('.form-grid'));
        mm.$$('[data-g]').forEach(inp => {
          const g = grades[Number(inp.dataset.i)];
          const key = inp.dataset.g;
          g[key] = key === 'min' ? Number(inp.value) : inp.value.trim();
        });
        grades.forEach((g, i) => { g.max = i === 0 ? 5 : grades[i - 1].min; });
        return { ...f, profRatio: Number(f.profRatio), hrRatio: Number(f.hrRatio), grades: grades.map(g => ({ ...g })) };
      };
      const validate = f => {
        if (!f.name) return 'Vui lòng nhập tên kỳ.';
        const d = checkDeadlines(f.start, f.end, f.updateDeadline, f.evalDeadline);
        if (d) return d;
        if (f.profRatio + f.hrRatio !== 100) return `Tỷ trọng không hợp lệ: ${f.profRatio}% + ${f.hrRatio}% = ${f.profRatio + f.hrRatio}% (cần 100%).`;
        for (let i = 0; i < f.grades.length; i++) {
          const g = f.grades[i];
          if (!g.code || !g.label) return 'Bảng xếp loại: nhập đủ mã và tên xếp loại.';
          if (isNaN(g.min) || g.min < 1 || g.min > 5) return 'Bảng xếp loại: điểm tối thiểu phải từ 1 đến 5.';
          if (i > 0 && g.min >= f.grades[i - 1].min) return 'Bảng xếp loại: các khoảng điểm phải giảm dần và không chồng lấn.';
        }
        if (f.grades[f.grades.length - 1].min !== 1) return 'Bảng xếp loại: mức thấp nhất phải bắt đầu từ 1 điểm.';
        return null;
      };
      const upd = () => {
        const f = collect(m);
        const err = validate(f);
        m.$$('[data-g="min"]').forEach((inp, i) => { inp.nextElementSibling.textContent = `≤ Điểm ${i === 0 ? '≤' : '<'} ${f.grades[i].max}`; });
        m.$('#chk').innerHTML = err ? callout('er', esc(err))
          : callout('ok', `Tỷ trọng hợp lệ: ${f.profRatio}% + ${f.hrRatio}% = 100%. Các mốc ngày nằm trong kỳ; hạn cập nhật ${fmtShort(f.updateDeadline)} trước hạn đánh giá ${fmtShort(f.evalDeadline)} và ngày kết thúc ${fmtDate(f.end)}.`, '✓');
      };
      m.$('[name=profRatio]').addEventListener('input', () => { const v = Number(m.$('[name=profRatio]').value); if (!isNaN(v)) m.$('[name=hrRatio]').value = 100 - v; });
      m.$$('input, select').forEach(i => i.addEventListener('input', upd));
      upd();
    }

    el.querySelector('#btnCreate').onclick = openCreate;
    draw();
  },
});