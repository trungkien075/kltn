/**
 * Tiện ích giao diện dùng chung: escape, badge, định dạng ngày, modal, toast, xác nhận.
 */
(function () {
  const K = window.KPI;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function badge(text, kind = 'mu') { return `<span class="badge badge-${kind}">${esc(text)}</span>`; }
  function statusBadge(map, key) { const s = map[key] || { label: key, badge: 'mu' }; return badge(s.label, s.badge); }

  function fmtDate(iso) { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; }
  function fmtShort(iso) { if (!iso) return '—'; const [, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}`; }
  function fmtNum(n) { return n === null || n === undefined || n === '' ? '—' : String(n); }
  function todayIso() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

  function periodLabel(p) { return `${p.name} – ${K.PERIOD_STATUS[p.status].label}`; }
  function periodOptions(periods, selectedId) {
    return periods.map(p => `<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${esc(periodLabel(p))}</option>`).join('');
  }
  function options(list, selected, { value = 'id', label = 'name', placeholder } = {}) {
    const ph = placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '';
    return ph + list.map(x => {
      const v = typeof x === 'object' ? x[value] : x;
      const l = typeof x === 'object' ? x[label] : x;
      return `<option value="${esc(v)}" ${String(v) === String(selected ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
    }).join('');
  }

  function levelBadge(level) {
    return badge(K.UNIT_LEVELS[level] || '—', { khoi: 'pr', trung_tam: 'wa', phong_ban: 'mu' }[level] || 'mu');
  }
  /** Danh sách đơn vị (Khối > Trung tâm > Phòng ban) dạng cây thụt lề; units đã sắp theo đường dẫn. */
  function unitOptions(units, selected, placeholder) {
    const byId = Object.fromEntries(units.map(u => [u.id, u]));
    const depth = u => { let d = 0, c = u; while (c && c.parentId && byId[c.parentId] && d < 5) { d++; c = byId[c.parentId]; } return d; };
    const ph = placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '';
    return ph + units.map(u =>
      `<option value="${esc(u.id)}" ${String(u.id) === String(selected ?? '') ? 'selected' : ''}>${'\u00a0\u00a0'.repeat(depth(u))}${esc(K.UNIT_LEVELS[u.level] || '')} · ${esc(u.name)}</option>`).join('');
  }
  /** Bảng tỷ lệ xếp loại theo đơn vị, tô đỏ ô vượt giới hạn tối đa của kỳ. */
  function quotaTable(units, grades) {
    const head = grades.map(g => `<th>${esc(g.code)}${g.maxRatio != null ? `<div class="small muted" style="font-weight:400">tối đa ${g.maxRatio}%</div>` : ''}</th>`).join('');
    const status = u => !u.quotaOn ? badge('Không áp dụng', 'mu')
      : !u.applicable ? badge(`< ${K.QUOTA_MIN_SIZE} người`, 'mu')
      : u.over.length ? badge(`Vượt: ${u.over.join(', ')}`, 'er') : badge('Đạt giới hạn', 'ok');
    const rows = units.map(u => `<tr>
      <td>${esc(u.name)}<div class="small muted">${esc(u.path)}</div></td>
      <td>${levelBadge(u.level)}</td><td>${u.count}</td><td>${Number(u.avg).toFixed(2)}</td>
      ${grades.map(g => { const over = u.over.includes(g.code); return `<td class="${over ? 'text-er' : ''}" style="${over ? 'font-weight:700' : ''}">${u.ratios[g.code]}%<span class="small muted"> (${u.counts[g.code]})</span></td>`; }).join('')}
      <td>${status(u)}</td></tr>`).join('');
    return `<div class="table-wrap"><table class="table"><thead><tr><th>Đơn vị</th><th>Cấp</th><th>Số NV có điểm</th><th>Điểm TB</th>${head}<th>Kiểm tra giới hạn</th></tr></thead>
      <tbody>${rows || emptyRow(5 + grades.length, 'Chưa có dữ liệu xếp loại trong phạm vi.')}</tbody></table></div>`;
  }

  function lifecycle(status) {
    const idx = K.PERIOD_ORDER.indexOf(status);
    return `<div class="lifecycle">${K.PERIOD_ORDER.map((s, i) =>
      `<div class="step ${i < idx ? 'done' : i === idx ? 'current' : ''}">${K.PERIOD_STATUS[s].label}</div>`).join('')}</div>`;
  }

  function loading(el, text = 'Đang tải dữ liệu...') { el.innerHTML = `<div class="loading"><span class="spinner"></span>${esc(text)}</div>`; }
  function errorBlock(err) {
    return `<div class="callout callout-er"><span class="ico">!</span><div>${esc(err && err.message ? err.message : 'Đã có lỗi xảy ra.')}</div></div>`;
  }
  function emptyRow(colspan, text = 'Không có dữ liệu.') { return `<tr><td class="empty" colspan="${colspan}">${esc(text)}</td></tr>`; }
  function callout(kind, html, ico) {
    const icons = { info: 'i', wa: '!', er: '!', ok: '✓' };
    return `<div class="callout callout-${kind}"><span class="ico">${ico || icons[kind]}</span><div>${html}</div></div>`;
  }

  /* ---------- Toast ---------- */
  function toast(message, type = '') {
    let stack = $('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; document.body.appendChild(stack); }
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = message;
    stack.appendChild(t);
    setTimeout(() => t.remove(), type === 'er' ? 6000 : 3500);
  }

  /* ---------- Modal ---------- */
  /**
   * modal({ title, sub, body, size, footNote, actions:[{label, kind, id, onClick}] })
   * onClick(ctx) có thể trả Promise; trả false để giữ modal mở.
   */
  function modal({ title, sub = '', body = '', size = '', footNote = '<span class="req">*</span> Thông tin bắt buộc', actions = [], dismissible = true }) {
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `
      <div class="modal ${size}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div><h2>${esc(title)}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
          <button class="btn icon-btn" data-close aria-label="Đóng">×</button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          <div class="left">${footNote || ''}</div>
          <div class="right">${actions.map((a, i) => `<button class="btn ${a.kind ? 'btn-' + a.kind : ''}" data-act="${i}" ${a.id ? `id="${a.id}"` : ''}>${esc(a.label)}</button>`).join('')}</div>
        </div>
      </div>`;
    document.body.appendChild(back);
    const ctx = {
      el: back,
      $: s => back.querySelector(s),
      $$: s => Array.from(back.querySelectorAll(s)),
      close() { back.remove(); document.removeEventListener('keydown', onKey); },
      showError(msg) {
        let box = back.querySelector('.modal-error');
        if (!box) { box = document.createElement('div'); box.className = 'modal-error'; back.querySelector('.modal-body').prepend(box); }
        box.innerHTML = msg ? callout('er', esc(msg)) : '';
        if (msg) box.scrollIntoView({ block: 'nearest' });
      },
    };
    const onKey = e => { if (e.key === 'Escape' && dismissible) ctx.close(); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('mousedown', e => { if (e.target === back && dismissible) ctx.close(); });
    if (dismissible) back.querySelector('[data-close]').onclick = () => ctx.close();
    else back.querySelector('[data-close]').classList.add('hidden');
    actions.forEach((a, i) => {
      const btn = back.querySelector(`[data-act="${i}"]`);
      btn.onclick = async () => {
        if (!a.onClick) return ctx.close();
        btn.disabled = true;
        try {
          const r = await a.onClick(ctx);
          if (r !== false) ctx.close();
        } catch (err) {
          ctx.showError(err.message || 'Đã có lỗi xảy ra.');
        } finally {
          btn.disabled = false;
        }
      };
    });
    setTimeout(() => { const f = back.querySelector('.modal-body input:not([readonly]):not([type=checkbox]), .modal-body select'); if (f) f.focus(); }, 30);
    return ctx;
  }

  function confirm({ title, message, confirmLabel = 'Xác nhận', danger = false, size = 'sm' }) {
    return new Promise(resolve => {
      const m = modal({
        title, size, body: message, footNote: '',
        actions: [
          { label: 'Hủy', onClick: () => { resolve(false); } },
          { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: () => { resolve(true); } },
        ],
      });
      m.el.querySelector('[data-close]').addEventListener('click', () => resolve(false));
    });
  }

  /** Bọc thao tác async trên nút: khóa nút, hiện toast lỗi. */
  async function run(btn, fn) {
    if (btn) btn.disabled = true;
    try { return await fn(); }
    catch (err) { toast(err.message || 'Đã có lỗi xảy ra.', 'er'); return undefined; }
    finally { if (btn) btn.disabled = false; }
  }

  function formValues(root) {
    const data = {};
    $$('[name]', root).forEach(el => {
      if (el.type === 'checkbox') data[el.name] = el.checked;
      else data[el.name] = el.value.trim();
    });
    return data;
  }

  window.UI = {
    esc, $, $$, badge, statusBadge, fmtDate, fmtShort, fmtNum, todayIso, periodLabel, periodOptions, options,
    levelBadge, unitOptions, quotaTable, lifecycle, loading, errorBlock, emptyRow, callout, toast, modal, confirm, run, formValues,
  };
})();
