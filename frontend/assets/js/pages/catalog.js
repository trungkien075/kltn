/* Danh mục và tài khoản — phòng ban, vị trí, nhân viên, tài khoản và vai trò (Bộ phận nhân sự) */
App.page('catalog', {
  title: 'Danh mục và tài khoản',
  async render(el, ctx) {
    const { esc, loading, options, badge, emptyRow, callout, modal, confirm, toast, run } = UI;
    const K = window.KPI;
    const TABS = [
      { id: 'departments', label: 'Phòng ban' },
      { id: 'positions', label: 'Vị trí' },
      { id: 'employees', label: 'Nhân viên' },
      { id: 'accounts', label: 'Tài khoản' },
    ];
    const tab = TABS.some(t => t.id === ctx.query.tab) ? ctx.query.tab : 'employees';
    const statusBadge = s => (s === 'active' ? badge('Hoạt động', 'ok') : s === 'locked' ? badge('Bị khóa', 'er') : badge('Ngừng', 'mu'));
    const subtitle = tab === 'accounts' ? 'Gán vai trò: Nhân viên, Người quản lý, Bộ phận nhân sự, Ban lãnh đạo' : 'Phòng ban, vị trí, nhân viên, tài khoản và vai trò';
    const NOTES = {
      departments: 'Mã phòng ban phải duy nhất. Phòng ban đang có nhân viên không thể xóa — chuyển sang Ngừng hoạt động.',
      positions: 'Mã vị trí phải duy nhất. Vị trí đang được gán cho nhân viên không thể xóa — chuyển sang Ngừng hoạt động.',
      employees: 'Đổi quản lý trực tiếp có hiệu lực từ kỳ kế tiếp. Xóa bản ghi đã có dữ liệu KPI: từ chối, gợi ý ngừng hoạt động.',
      accounts: 'Không tự khóa hoặc đổi vai trò tài khoản đang đăng nhập. Đặt lại mật khẩu: bắt buộc đổi ở lần đăng nhập kế tiếp.',
    };

    loading(el);
    let [depts, positions] = await Promise.all([API.list('departments'), API.list('positions')]);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Quản lý danh mục và tài khoản</h1><div class="sub">${esc(subtitle)}</div></div>
        <div class="page-actions"><button class="btn btn-primary" id="btnAdd">+ Thêm mới</button></div>
      </div>
      <div class="tabs">${TABS.map(t => `<button data-tab="${t.id}" class="${t.id === tab ? 'active' : ''}">${t.label}</button>`).join('')}</div>
      <div class="card">
        <div class="filters" style="margin-bottom:14px">
          <div class="field"><label>Tìm theo tên</label><input class="input" id="q" placeholder="Nhập tên..."></div>
          ${tab === 'employees' ? `<div class="field"><label>Phòng ban</label><select class="select" id="fDept">${options(depts.items, '', { placeholder: 'Mọi phòng ban' })}</select></div>` : ''}
          ${tab === 'accounts' ? `<div class="field"><label>Vai trò</label><select class="select" id="fRole">${options(Object.entries(K.ROLES).map(([id, name]) => ({ id, name })), '', { placeholder: 'Mọi vai trò' })}</select></div>` : ''}
          <div class="field"><label>Trạng thái</label><select class="select" id="fStatus">${tab === 'accounts'
            ? options([{ id: 'active', name: 'Hoạt động' }, { id: 'locked', name: 'Bị khóa' }], '', { placeholder: 'Mọi trạng thái' })
            : options([{ id: 'active', name: 'Hoạt động' }, { id: 'inactive', name: 'Ngừng' }], '', { placeholder: 'Mọi trạng thái' })}</select></div>
        </div>
        <div id="box"></div>
      </div>
      <div class="note">${esc(NOTES[tab])}</div>`;

    el.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => ctx.navigate('catalog', { tab: b.dataset.tab }); });
    const box = el.querySelector('#box');
    let items = [];
    let currentAccountId = null;
    let timer;

    async function load() {
      loading(box);
      const params = { q: el.querySelector('#q').value.trim(), status: el.querySelector('#fStatus').value };
      if (tab === 'employees') params.deptId = el.querySelector('#fDept').value;
      if (tab === 'accounts') params.role = el.querySelector('#fRole').value;
      const d = await API.list(tab, params);
      if (!ctx.isCurrent()) return;
      items = d.items;
      if (tab === 'departments') depts = d;
      currentAccountId = d.currentAccountId || null;
      draw();
    }

    function draw() {
      let head, rows;
      if (tab === 'departments' || tab === 'positions') {
        head = `<th>Mã</th><th>Tên ${tab === 'departments' ? 'phòng ban' : 'vị trí'}</th><th>Mô tả</th><th>Số NV</th><th>Trạng thái</th><th>Thao tác</th>`;
        rows = items.map(x => `<tr>
          <td><b>${esc(x.code)}</b></td><td>${esc(x.name)}</td><td class="muted">${esc(x.desc || '—')}</td><td>${x.employeeCount}</td><td>${statusBadge(x.status)}</td>
          <td><div class="actions">
            <button class="btn btn-sm" data-edit="${x.id}">Sửa</button>
            <button class="btn btn-sm" data-toggle="${x.id}">${x.status === 'active' ? 'Ngừng' : 'Kích hoạt'}</button>
            <button class="btn btn-sm btn-danger" data-del="${x.id}">Xóa</button></div></td></tr>`);
      } else if (tab === 'employees') {
        head = '<th>Mã NV</th><th>Họ tên</th><th>Phòng ban</th><th>Vị trí</th><th>Quản lý trực tiếp</th><th>Trạng thái</th><th>Thao tác</th>';
        rows = items.map(x => `<tr>
          <td>${esc(x.code)}</td><td>${esc(x.name)}</td><td>${esc(x.deptName)}</td><td>${esc(x.positionName)}</td>
          <td>${esc(x.managerName || '—')}${x.nextManagerName ? `<div class="small text-wa">Từ kỳ sau: ${esc(x.nextManagerName)}</div>` : ''}</td>
          <td>${statusBadge(x.status)}</td>
          <td><div class="actions">
            <button class="btn btn-sm" data-edit="${x.id}">Sửa</button>
            <button class="btn btn-sm" data-toggle="${x.id}">${x.status === 'active' ? 'Ngừng' : 'Kích hoạt'}</button>
            <button class="btn btn-sm btn-danger" data-del="${x.id}">Xóa</button></div></td></tr>`);
      } else {
        head = '<th>Tên đăng nhập</th><th>Nhân viên</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th>';
        rows = items.map(x => `<tr>
          <td><b>${esc(x.username)}</b>${x.id === currentAccountId ? ' <span class="small muted">(bạn)</span>' : ''}</td><td>${esc(x.employeeName)}</td><td>${esc(x.roleLabel)}</td><td>${statusBadge(x.status)}</td>
          <td><div class="actions">
            <button class="btn btn-sm" data-edit="${x.id}">Sửa</button>
            <button class="btn btn-sm" data-reset="${x.id}">Đặt lại MK</button>
            <button class="btn btn-sm ${x.status === 'active' ? 'btn-danger' : ''}" data-lock="${x.id}" ${x.id === currentAccountId ? 'disabled title="Không tự khóa tài khoản đang đăng nhập"' : ''}>${x.status === 'active' ? 'Khóa' : 'Mở khóa'}</button></div></td></tr>`);
      }
      const cols = (head.match(/<th>/g) || []).length;
      box.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr>${head}</tr></thead><tbody>${rows.length ? rows.join('') : emptyRow(cols)}</tbody></table></div>`;

      box.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => openForm(items.find(x => x.id === b.dataset.edit)); });
      box.querySelectorAll('[data-toggle]').forEach(b => {
        b.onclick = () => run(b, async () => {
          const x = items.find(i => i.id === b.dataset.toggle);
          await API.setStatus(tab, x.id, x.status === 'active' ? 'inactive' : 'active');
          toast(x.status === 'active' ? 'Đã chuyển sang Ngừng hoạt động.' : 'Đã kích hoạt lại.', 'ok');
          await load();
        });
      });
      box.querySelectorAll('[data-del]').forEach(b => {
        b.onclick = async () => {
          const x = items.find(i => i.id === b.dataset.del);
          const ok = await confirm({ title: 'Xóa bản ghi?', message: `Xóa <b>${esc(x.name)}</b> khỏi danh mục? Thao tác không thể hoàn tác.`, confirmLabel: 'Xóa', danger: true });
          if (!ok) return;
          await run(b, async () => { await API.remove(tab, x.id); toast('Đã xóa.', 'ok'); await load(); });
        };
      });
      box.querySelectorAll('[data-lock]').forEach(b => {
        b.onclick = async () => {
          const x = items.find(i => i.id === b.dataset.lock);
          const locking = x.status === 'active';
          const ok = await confirm({
            title: locking ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?',
            message: locking ? `Tài khoản <b>${esc(x.username)}</b> (${esc(x.employeeName)}) sẽ không thể đăng nhập cho đến khi được mở khóa.` : `Cho phép tài khoản <b>${esc(x.username)}</b> đăng nhập trở lại.`,
            confirmLabel: locking ? 'Khóa' : 'Mở khóa', danger: locking,
          });
          if (!ok) return;
          await run(b, async () => { await API.setStatus('accounts', x.id, locking ? 'locked' : 'active'); toast(locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', 'ok'); await load(); });
        };
      });
      box.querySelectorAll('[data-reset]').forEach(b => { b.onclick = () => openReset(items.find(x => x.id === b.dataset.reset)); });
    }

    /* ---------- Biểu mẫu ---------- */
    async function openForm(x) {
      if (tab === 'departments' || tab === 'positions') return openSimple(x);
      if (tab === 'employees') return openEmployee(x);
      return openAccount(x);
    }

    function openSimple(x) {
      const isDept = tab === 'departments';
      const word = isDept ? 'phòng ban' : 'vị trí';
      const v = x || { code: '', name: '', desc: '', status: 'active' };
      modal({
        title: `${x ? 'Cập nhật' : 'Thêm'} ${word}`,
        sub: `Danh mục và tài khoản / ${isDept ? 'Phòng ban' : 'Vị trí'}`,
        body: `
          <div class="form-grid">
            <div class="field"><label>Mã ${word} <span class="req">*</span></label><input class="input" name="code" value="${esc(v.code)}" maxlength="20" ${x ? 'readonly' : ''}></div>
            <div class="field"><label>Trạng thái <span class="req">*</span></label><select class="select" name="status">${options([{ id: 'active', name: 'Hoạt động' }, { id: 'inactive', name: 'Ngừng hoạt động' }], v.status)}</select></div>
            <div class="field full"><label>Tên ${word} <span class="req">*</span></label><input class="input" name="name" value="${esc(v.name)}" maxlength="120"></div>
            <div class="field full"><label>Mô tả</label><textarea class="textarea" name="desc" maxlength="500">${esc(v.desc || '')}</textarea></div>
          </div>
          ${callout('info', isDept ? 'Mã phòng ban phải duy nhất. Phòng ban Hoạt động có thể được chọn khi thêm hoặc cập nhật nhân viên.' : 'Mã vị trí phải duy nhất. Vị trí Hoạt động có thể được gán cho nhân viên và sử dụng khi thiết lập bộ KPI theo vị trí.')}`,
        actions: [
          { label: 'Hủy' },
          {
            label: x ? 'Lưu thay đổi' : `Thêm ${word}`, kind: 'primary',
            onClick: async m => {
              const f = UI.formValues(m.el);
              if (!f.code || !f.name) { m.showError(`Vui lòng nhập mã và tên ${word}.`); return false; }
              if (x) await API.update(tab, x.id, f); else await API.create(tab, f);
              toast(x ? 'Đã lưu thay đổi.' : `Đã thêm ${word}.`, 'ok');
              await load();
            },
          },
        ],
      });
    }

    async function openEmployee(x) {
      const all = (await API.list('employees')).items;
      const activeDepts = depts.items.filter(d => d.status === 'active' || (x && d.id === x.deptId));
      const activePos = positions.items.filter(p => p.status === 'active' || (x && p.id === x.posId));
      const managers = all.filter(e => e.status === 'active' && (!x || e.id !== x.id));
      const nextCode = 'NV' + String(Math.max(0, ...all.map(e => parseInt(e.code.replace(/\D/g, ''), 10) || 0)) + 1).padStart(3, '0');
      const v = x ? { ...x, managerId: x.nextManagerId || x.managerId } : { code: nextCode, name: '', email: '', deptId: '', posId: '', managerId: '', status: 'active' };
      const m = modal({
        title: x ? 'Cập nhật nhân viên' : 'Thêm nhân viên',
        sub: x ? `${esc(x.name)} · ${esc(x.deptName)} · ${esc(x.positionName)}` : 'Danh mục và tài khoản / Nhân viên',
        body: `
          <div class="form-grid">
            <div class="field"><label>Mã nhân viên <span class="req">*</span>${x ? ' <span class="badge badge-mu">Chỉ xem</span>' : ''}</label><input class="input" name="code" value="${esc(v.code)}" ${x ? 'readonly' : ''}></div>
            <div class="field"><label>Họ và tên <span class="req">*</span></label><input class="input" name="name" value="${esc(v.name)}"></div>
            <div class="field full"><label>Email công việc <span class="req">*</span></label><input class="input" name="email" type="email" value="${esc(v.email)}" placeholder="ten@cmc.com.vn"><span class="hint">Email duy nhất trong hệ thống.</span></div>
            <div class="field"><label>Phòng ban <span class="req">*</span></label><select class="select" name="deptId">${options(activeDepts, v.deptId, { placeholder: 'Chọn phòng ban' })}</select></div>
            <div class="field"><label>Vị trí <span class="req">*</span></label><select class="select" name="posId">${options(activePos, v.posId, { placeholder: 'Chọn vị trí' })}</select></div>
            <div class="field"><label>Quản lý trực tiếp <span class="req">*</span></label><select class="select" name="managerId">${options(managers, v.managerId, { placeholder: '— Không có —' })}</select></div>
            <div class="field"><label>Trạng thái <span class="req">*</span></label><select class="select" name="status">${options([{ id: 'active', name: 'Hoạt động' }, { id: 'inactive', name: 'Ngừng hoạt động' }], v.status)}</select></div>
          </div>
          <div id="mgrWarn"></div>
          ${x ? callout('info', 'Nhân viên đã có dữ liệu KPI không thể xóa. Nếu không còn làm việc, hãy chuyển trạng thái sang Ngừng hoạt động để bảo toàn lịch sử.')
            : callout('info', 'Nhân viên được thêm vào danh mục để xây dựng và giao KPI. Tài khoản đăng nhập được tạo riêng tại tab Tài khoản.')}`,
        actions: [
          { label: 'Hủy' },
          {
            label: x ? 'Lưu thay đổi' : 'Thêm nhân viên', kind: 'primary',
            onClick: async mm => {
              const f = UI.formValues(mm.el);
              if (!f.code || !f.name || !f.email || !f.deptId || !f.posId) { mm.showError('Vui lòng nhập đủ các thông tin bắt buộc.'); return false; }
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) { mm.showError('Email công việc không hợp lệ.'); return false; }
              if (x) { const r = await API.update('employees', x.id, f); toast(r.message, 'ok'); }
              else { await API.create('employees', f); toast('Đã thêm nhân viên.', 'ok'); }
              await load();
            },
          },
        ],
      });
      if (x) {
        const sel = m.$('[name=managerId]');
        const upd = () => {
          m.$('#mgrWarn').innerHTML = sel.value !== (x.managerId || '')
            ? callout('wa', 'Thay đổi quản lý trực tiếp chỉ có hiệu lực từ kỳ kế tiếp. Người quản lý của kỳ hiện tại và dữ liệu KPI đã giao được giữ nguyên.') : '';
        };
        sel.onchange = upd;
        upd();
      }
    }

    function suggestUsername(name) {
      return (name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
        .toLowerCase().split(/\s+/).filter(Boolean).map(w => w[0]).join('');
    }

    async function openAccount(x) {
      const isSelf = x && x.id === currentAccountId;
      const roleList = Object.entries(K.ROLES).map(([id, name]) => ({ id, name }));
      const statusList = [{ id: 'active', name: 'Hoạt động' }, { id: 'locked', name: 'Bị khóa' }];
      if (x) {
        modal({
          title: 'Cập nhật tài khoản', sub: `${esc(x.username)} · ${esc(x.employeeName)}`,
          body: `
            <div class="form-grid">
              <div class="field"><label>Tên đăng nhập <span class="badge badge-mu">Chỉ xem</span></label><input class="input" value="${esc(x.username)}" readonly></div>
              <div class="field"><label>Nhân viên</label><input class="input" value="${esc(x.employeeName)}" readonly></div>
              <div class="field full"><label>Phòng ban / Vị trí</label><input class="input" value="${esc(x.deptName || '')} · ${esc(x.positionName || '')}" readonly></div>
              <div class="field"><label>Vai trò <span class="req">*</span></label><select class="select" name="role" ${isSelf ? 'disabled' : ''}>${options(roleList, x.role)}</select></div>
              <div class="field"><label>Trạng thái <span class="req">*</span></label><select class="select" name="status" ${isSelf ? 'disabled' : ''}>${options(statusList, x.status)}</select></div>
            </div>
            <div class="small muted">Vai trò có thể cấp: ${Object.values(K.ROLES).join(', ')}.</div>
            ${isSelf ? callout('wa', 'Không được tự khóa hoặc đổi vai trò tài khoản đang đăng nhập.') : ''}
            ${callout('info', 'Mật khẩu không hiển thị trong biểu mẫu này. Dùng chức năng Đặt lại mật khẩu nếu nhân viên cần khôi phục quyền truy cập.')}`,
          actions: [
            { label: 'Hủy' },
            {
              label: 'Lưu thay đổi', kind: 'primary',
              onClick: async m => {
                if (isSelf) return true;
                await API.update('accounts', x.id, { role: m.$('[name=role]').value, status: m.$('[name=status]').value });
                toast('Đã lưu thay đổi tài khoản.', 'ok');
                await load();
              },
            },
          ],
        });
        return;
      }
      const free = (await API.list('employees', { withoutAccount: 1, status: 'active' })).items;
      const m = modal({
        title: 'Thêm tài khoản', sub: 'Cấp quyền truy cập hệ thống KPI CMC TS',
        body: `
          <div class="form-grid">
            <div class="field full"><label>Nhân viên <span class="req">*</span></label>
              <select class="select" name="employeeId">${options(free.map(e => ({ id: e.id, name: `${e.code} · ${e.name} · ${e.deptName}` })), '', { placeholder: 'Chọn nhân viên' })}</select>
              <span class="hint">Chỉ chọn nhân viên chưa có tài khoản đăng nhập.</span></div>
            <div class="field"><label>Tên đăng nhập <span class="req">*</span></label><input class="input" name="username" autocomplete="off"></div>
            <div class="field"><label>Mật khẩu ban đầu <span class="req">*</span></label><input class="input" name="password" type="password" autocomplete="new-password"><span class="hint">Tối thiểu 8 ký tự, gồm chữ và số.</span></div>
            <div class="field"><label>Vai trò <span class="req">*</span></label><select class="select" name="role">${options(roleList, 'NV')}</select></div>
            <div class="field"><label>Trạng thái <span class="req">*</span></label><select class="select" name="status">${options(statusList, 'active')}</select></div>
          </div>
          ${callout('ok', 'Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên (luôn áp dụng).', '✓')}
          ${callout('info', 'Thông tin đăng nhập ban đầu cần được bàn giao qua kênh nội bộ an toàn. Không chia sẻ mật khẩu trong ghi chú hoặc thông báo công khai.')}`,
        actions: [
          { label: 'Hủy' },
          {
            label: 'Tạo tài khoản', kind: 'primary',
            onClick: async mm => {
              const f = UI.formValues(mm.el);
              f.password = mm.$('[name=password]').value;
              if (!f.employeeId || !f.username || !f.password) { mm.showError('Vui lòng nhập đủ các thông tin bắt buộc.'); return false; }
              if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(f.password)) { mm.showError('Mật khẩu tối thiểu 8 ký tự, gồm chữ và số.'); return false; }
              await API.create('accounts', f);
              toast('Đã tạo tài khoản.', 'ok');
              await load();
            },
          },
        ],
      });
      m.$('[name=employeeId]').onchange = e => {
        const emp = free.find(x2 => x2.id === e.target.value);
        const u = m.$('[name=username]');
        if (emp && !u.dataset.touched) u.value = suggestUsername(emp.name);
      };
      m.$('[name=username]').oninput = e => { e.target.dataset.touched = '1'; };
    }

    function openReset(x) {
      modal({
        title: 'Đặt lại mật khẩu?', sub: 'Xác nhận khôi phục quyền truy cập cho nhân viên', size: 'sm',
        footNote: 'Chỉ thực hiện khi đã xác minh yêu cầu.',
        body: `
          <div class="grid grid-2 checkbox-box small">
            <div><div class="muted">Tên đăng nhập</div><b>${esc(x.username)}</b></div>
            <div><div class="muted">Nhân viên</div><b>${esc(x.employeeName)}</b></div>
          </div>
          <div>Bạn có chắc muốn đặt lại mật khẩu của tài khoản này? Mật khẩu hiện tại sẽ không còn sử dụng được sau khi xác nhận.</div>
          ${callout('wa', 'Mật khẩu mới không hiển thị tại đây. Bộ phận nhân sự bàn giao thông tin khôi phục qua kênh nội bộ an toàn sau khi đặt lại.')}
          ${callout('ok', 'Bắt buộc đổi mật khẩu ở lần đăng nhập tiếp theo.', '✓')}
          <div class="small muted">Thao tác không thay đổi vai trò ${esc(x.roleLabel)}, trạng thái ${x.status === 'active' ? 'Hoạt động' : 'Bị khóa'} hoặc dữ liệu KPI của ${esc(x.employeeName)}.</div>`,
        actions: [
          { label: 'Hủy' },
          { label: 'Đặt lại mật khẩu', kind: 'primary', onClick: async () => { const r = await API.resetPassword(x.id); toast(r.message, 'ok'); await load(); } },
        ],
      });
    }

    el.querySelector('#btnAdd').onclick = () => openForm(null);
    el.querySelector('#q').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 300); };
    el.querySelectorAll('#fStatus, #fDept, #fRole').forEach(s => { s.onchange = load; });
    await load();
  },
});