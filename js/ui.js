(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const PALETTE = [
    '#0F9D7A', '#5B5CE6', '#E54D60', '#F59E0B', '#0EA5E9',
    '#EC4899', '#8B5CF6', '#14B8A6', '#D97706', '#3B82F6', '#64748B'
  ];

  const EMOJI_CATS = ['🏠', '🛒', '💡', '🍽️', '🚗', '💊', '🎬', '🐾', '🛍️', '✈️', '📚', '🏋️', '👶', '🎁', '☕', '💼', '💻', '📈', '📦'];
  const EMOJI_AVATARS = ['🧑‍💻', '👩‍🎨', '👨', '👩', '🧑', '🧔', '👩‍🔬', '🧑‍🍳', '🦊', '🐱', '🐶', '🌟'];

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMonthLabel(ym) {
    const [y, m] = ym.split('-').map(Number);
    return `${MONTH_NAMES[m - 1]} ${y}`;
  }

  function formatDateGroupHeader(isoDate) {
    const today = Equilibra.Store.toISODate(new Date());
    const yestDate = new Date();
    yestDate.setDate(yestDate.getDate() - 1);
    const yesterday = Equilibra.Store.toISODate(yestDate);

    if (isoDate === today) return 'Hoy';
    if (isoDate === yesterday) return 'Ayer';

    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const weekday = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][dt.getDay()];
    const shortM = MONTH_NAMES[m - 1].slice(0, 3).toLowerCase();
    return `${weekday}, ${d} ${shortM} ${y}`;
  }

  function toast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2900);
  }

  function compressImageFile(file, maxDim = 820) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => reject(new Error('Imagen no válida'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
      reader.readAsDataURL(file);
    });
  }

  function buildTxRowHTML(tx, maps, fmt) {
    if(tx.groupId) return `<button type="button" class="tx-item" data-action="view-group" data-id="${escapeHTML(tx.groupId)}"><span class="tx-main"><strong class="tx-title">${escapeHTML(tx.title)}</strong><span class="tx-meta">${escapeHTML(tx.notes)} · ${tx.type==="income"?"Recibió":"Pagó"} ${escapeHTML(tx.groupPayer)}</span></span><span class="tx-right"><strong class="tx-amount">${escapeHTML(fmt(tx.amount))}</strong><span class="tx-sub-amount">Tu parte de ${escapeHTML(fmt(tx.groupTotal))}</span></span></button>`;
    const paidBy = maps.members[tx.paidById];
    const pm = maps.pms[tx.paymentMethodId];

    if (tx.type === 'settlement') {
      const toMember = maps.members[tx.toMemberId];
      return `
        <div class="tx-item" data-action="edit-tx" data-id="${escapeHTML(tx.id)}">
          <div class="tx-icon" style="background: var(--warning-soft); color: var(--warning);">🤝</div>
          <div class="tx-main">
            <div class="tx-title">${escapeHTML(tx.title || 'Liquidación de saldo')}</div>
            <div class="tx-meta">
              <span class="tx-badge is-settlement">${escapeHTML(paidBy?.name || '?')} → ${escapeHTML(toMember?.name || '?')}</span>
              ${pm ? `<span>${escapeHTML(pm.icon)} ${escapeHTML(pm.name)}</span>` : ''}
            </div>
          </div>
          <div class="tx-right">
            <div class="tx-amount num text-warning">${escapeHTML(fmt(tx.amount))}</div>
            <div class="tx-sub-amount">Liquidación</div>
          </div>
        </div>
      `;
    }

    const cat = maps.cats[tx.categoryId] || { icon: '📦', name: 'General', color: '#64748B' };
    const isIncome = tx.type === 'income';
    const splitLabel = isIncome
      ? 'Ingreso'
      : (tx.splitMode === 'personal'
        ? 'Personal'
        : (tx.splitMode === 'percentage'
          ? Object.entries(tx.splitValues || {})
              .filter(([id]) => Boolean(maps.members[id]))
              .map(([id, v]) => `${(maps.members[id].name || '').slice(0, 1)}:${v}%`)
              .join('/')
          : (tx.splitMode === 'exact' ? 'Montos' : '50/50')));

    return `
      <div class="tx-item" data-action="edit-tx" data-id="${escapeHTML(tx.id)}">
        <div class="tx-icon" style="background:${cat.color}20; color:${cat.color};">${escapeHTML(cat.icon)}</div>
        <div class="tx-main">
          <div class="tx-title">
            <span>${escapeHTML(tx.title)}</span>
            ${tx.receipt ? '<span title="Tiene comprobante adjunto">🧾</span>' : ''}
            ${tx.recurringId ? '<span title="Movimiento recurrente" style="font-size:12px;">🔁</span>' : ''}
          </div>
          <div class="tx-meta">
            <span>${escapeHTML(cat.name)}</span>
            <span>·</span>
            <span>${escapeHTML(paidBy?.avatar || '')} ${escapeHTML(paidBy?.name || '')}</span>
            <span class="tx-badge ${isIncome ? 'is-income' : (tx.splitMode === 'personal' ? '' : 'is-split')}">${escapeHTML(splitLabel)}</span>
            ${pm ? `<span>${escapeHTML(pm.icon)}</span>` : ''}
          </div>
        </div>
        <div class="tx-right">
          <div class="tx-amount num ${isIncome ? 'text-income' : ''}">${escapeHTML(isIncome ? fmt(tx.amount, { showPlus: true }) : '-' + fmt(tx.amount))}</div>
          ${tx.notes ? `<div class="tx-sub-amount">${escapeHTML(tx.notes.slice(0, 26))}${tx.notes.length > 26 ? '…' : ''}</div>` : ''}
        </div>
      </div>
    `;
  }

  function makeMaps(state) {
    return {
      members: Object.fromEntries(state.members.map((m) => [m.id, m])),
      cats: Object.fromEntries(state.categories.map((c) => [c.id, c])),
      pms: Object.fromEntries(state.paymentMethods.map((p) => [p.id, p]))
    };
  }

  /* ========================================================================
     UI Controller
     ======================================================================== */
  const UI = {
    filters: {
      search: '',
      type: 'all',
      memberId: 'all',
      categoryId: 'all',
      paymentMethodId: 'all',
      scope: 'all'
    },

    renderAll(appCtx) {
      const local = Equilibra.Store.getState();
      const state = appCtx.currentView === "ajustes" ? local : window.Groups?.withSharedExpenses(local) || local;
      const ym = appCtx.currentYM;

      // Sync theme & header texts
      document.documentElement.setAttribute('data-theme', state.settings.theme || 'light');
      const themeBtn = document.getElementById('btn-theme-toggle');
      if (themeBtn) themeBtn.textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';

      document.querySelectorAll('[data-bind="household-name"]').forEach((el) => {
        el.textContent = state.settings.householdName || 'Nuestro Hogar';
      });
      const monthLabelEl = document.getElementById('current-month-label');
      if (monthLabelEl) monthLabelEl.textContent = formatMonthLabel(ym);

      // Render active view (and keep lightweight sync)
      const view = appCtx.currentView;
      if (view === 'resumen') this.renderResumen(state, ym);
      else if (view === 'movimientos') this.renderMovimientos(state, ym);
      else if (view === 'presupuesto') this.renderPresupuesto(state, ym);
      else if (view === 'analisis') this.renderAnalisis(state, ym);
      else if (view === 'ajustes') this.renderAjustes(state, ym);
    },

    /* ------------------------- VIEW: RESUMEN ------------------------- */
    renderResumen(state, ym) {
      const el = document.getElementById('view-resumen');
      if (!el) return;
      const summary = Equilibra.Calc.computeMonthlySummary(state, ym);
      const fmt = (v, opt) => Equilibra.Store.formatMoney(v, opt);
      const maps = makeMaps(state);

      const groupCards=(window.Groups?.monthlyGroups(ym) || []).map(group=>{
        const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:group.currency});
        const amounts=(total,share)=>`<span>Total <b>${escapeHTML(money.format(total/100))}</b></span><span>Tu parte <b>${escapeHTML(money.format(share/100))}</b></span>`;
        const figures=group.error?'Sincronización pendiente':!group.loaded?'Cargando gastos…':
          `<small>Acumulado · ${group.count} movimientos</small>${amounts(group.total,group.share)}
          <small>${escapeHTML(formatMonthLabel(ym))} · ${group.monthCount} movimientos</small>${amounts(group.monthTotal,group.monthShare)}`;
        return `<button type="button" class="group-overview" data-action="view-group" data-id="${escapeHTML(group.id)}"><strong>${escapeHTML(group.name)}</strong>${figures}</button>`;
      }).join('');
      const sharedMonth=summary.monthTxs.reduce((sum,tx)=>sum+(tx.groupId&&tx.type==='expense'?tx.amount:0),0);
      // Settlement hero rows
      let settlementHTML = '';
      if (summary.balances.isSettled) {
        settlementHTML = `
          <div class="hero-settled">
            <div class="hero-settled-icon">✅</div>
            <div>
              <h2>¡Cuentas equilibradas!</h2>
              <p>No hay saldos pendientes entre miembros ${state.settings.balanceScope === 'all' ? 'en el historial acumulado' : 'en este mes'}.</p>
            </div>
          </div>
        `;
      } else {
        settlementHTML = summary.balances.settlements.map((s) => {
          const from = maps.members[s.fromId];
          const to = maps.members[s.toId];
          return `
            <div class="settlement-row">
              <div class="settlement-who">
                <span>${escapeHTML(from?.avatar || '')} <strong>${escapeHTML(from?.name || '')}</strong> debe a ${escapeHTML(to?.avatar || '')} <strong>${escapeHTML(to?.name || '')}</strong></span>
                <div class="settlement-amount num">${escapeHTML(fmt(s.amount))}</div>
              </div>
              <button type="button" class="btn-settle-hero"
                data-action="quick-settle"
                data-from="${escapeHTML(s.fromId)}"
                data-to="${escapeHTML(s.toId)}"
                data-amount="${s.amount.toFixed(2)}">
                Liquidar saldo
              </button>
            </div>
          `;
        }).join('');
      }

      // Budget progress bar class
      const budgetClass = summary.budgetPercent >= 100
        ? 'is-danger'
        : (summary.budgetPercent >= 75 ? 'is-warning' : '');

      // Members grid
      const membersHTML = Object.values(summary.balances.byMember).map((entry) => {
        const net = Equilibra.Calc.fromCents(entry.netCents);
        const netCls = entry.netCents > 1 ? 'is-pos' : (entry.netCents < -1 ? 'is-neg' : 'is-zero');
        const netText = entry.netCents > 1
          ? `Le deben ${fmt(net)}`
          : (entry.netCents < -1 ? `Debe ${fmt(Math.abs(net))}` : 'Al día');
        const monthEntry = summary.monthBalances.byMember[entry.member.id];
        return `
          <div class="member-stat-card">
            <div class="member-stat-top">
              <div class="member-identity">
                <span class="member-avatar" style="background:${entry.member.color}">${escapeHTML(entry.member.avatar)}</span>
                <span class="member-name">${escapeHTML(entry.member.name)}</span>
              </div>
              <span class="member-net num ${netCls}">${escapeHTML(netText)}</span>
            </div>
            <div class="member-stat-rows">
              <div>Pagó (mes)<strong class="num">${escapeHTML(fmt(Equilibra.Calc.fromCents(monthEntry.paidCents)))}</strong></div>
              <div>Su parte<strong class="num">${escapeHTML(fmt(Equilibra.Calc.fromCents(monthEntry.shareCents)))}</strong></div>
            </div>
          </div>
        `;
      }).join('');

      // Recent transactions
      const recent = [...summary.monthTxs]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 6);

      const recentHTML = recent.length > 0
        ? `<div class="tx-list">${recent.map((tx) => buildTxRowHTML(tx, maps, fmt)).join('')}</div>`
        : `
          <div class="empty-state">
            <div class="empty-state-icon">🧾</div>
            <h3>Sin movimientos en ${escapeHTML(formatMonthLabel(ym))}</h3>
            <p>Registra el primer gasto o ingreso del hogar para ver balances al instante.</p>
            <button type="button" class="btn btn-primary" data-action="open-new-tx">+ Nuevo movimiento</button>
          </div>
        `;

      el.innerHTML = `
        <div class="greeting-row">
          <div>
            <h1 class="greeting-title">Hola, ${escapeHTML(state.settings.householdName || 'Nuestro Hogar')}!</h1>
            <p class="greeting-sub">
              Presupuesto al <strong>${summary.budgetPercent}%</strong> en ${escapeHTML(formatMonthLabel(ym))} ⚡
            </p>
          </div>
          <div class="stat-badges-row">
            <div class="stat-badge is-cream">
              <span class="stat-badge-icon">💰</span>
              <div class="stat-badge-body">
                <div class="stat-badge-value num">${escapeHTML(fmt(summary.income, { compact: true }))}</div>
                <div class="stat-badge-label">Ingresos</div>
              </div>
            </div>
            <div class="stat-badge is-lavender">
              <span class="stat-badge-icon">💸</span>
              <div class="stat-badge-body">
                <div class="stat-badge-value num">${escapeHTML(fmt(summary.expense, { compact: true }))}</div>
                <div class="stat-badge-label">Gastos del mes</div>
              </div>
            </div>
            <div class="stat-badge is-mint">
              <span class="stat-badge-icon">🏦</span>
              <div class="stat-badge-body">
                <div class="stat-badge-value num">${escapeHTML(fmt(sharedMonth, { compact: true }))}</div>
                <div class="stat-badge-label">Mi parte del mes en compartidos</div>
              </div>
            </div>
            <div class="stat-badge is-volt">
              <span class="stat-badge-icon">⚡</span>
              <div class="stat-badge-body">
                <div class="stat-badge-value num">${summary.monthTxs.length}</div>
                <div class="stat-badge-label">Registros</div>
              </div>
            </div>
          </div>
        </div>

        <div class="dashboard-grid">
          <section id="monthly-shared-report"></section><section class="card"><div class="card-header"><h2 class="card-title">Mis grupos</h2><button class="btn btn-secondary btn-sm" data-action="share-expenses">Administrar</button></div><div class="group-overview-grid">${groupCards || '<p>Todavía no tienes grupos.</p>'}</div></section>
          <div class="card hero-card">
            <div class="hero-top">
              <span class="hero-badge">⚖️ Balance del hogar</span>
              <div class="scope-toggle" role="group" aria-label="Alcance del balance">
                <button type="button" class="${state.settings.balanceScope === 'month' ? 'is-active' : ''}" data-action="set-balance-scope" data-scope="month">Este mes</button>
                <button type="button" class="${state.settings.balanceScope === 'all' ? 'is-active' : ''}" data-action="set-balance-scope" data-scope="all">Acumulado</button>
              </div>
            </div>

            <div class="hero-settlement-box">${settlementHTML}</div>

            <div class="hero-kpis">
              <div class="hero-kpi">
                <span class="hero-kpi-label">Gastos del mes</span>
                <span class="hero-kpi-value num">${escapeHTML(fmt(summary.expense))}</span>
              </div>
              <div class="hero-kpi">
                <span class="hero-kpi-label">Ingresos</span>
                <span class="hero-kpi-value num">${escapeHTML(fmt(summary.income))}</span>
              </div>
              <div class="hero-kpi">
                <span class="hero-kpi-label">Gastos personales</span>
                <span class="hero-kpi-value num">${escapeHTML(fmt(summary.expense-sharedMonth))}</span>
              </div>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="card card-lime-accent">
              <div class="card-header">
                <div>
                  <h2 class="card-title">🎯 Presupuesto mensual</h2>
                  <p class="card-subtitle">Avance del mes: ${summary.monthProgressPercent}% transcurrido</p>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <button type="button" class="circle-volt-btn" data-nav="presupuesto" title="Ajustar presupuesto">⚡</button>
                  <button type="button" class="btn btn-primary btn-sm" data-nav="presupuesto">Ajustar</button>
                </div>
              </div>
              <div class="budget-meta">
                <span class="budget-spent num">${escapeHTML(fmt(summary.expense))}</span>
                <span class="budget-of num">de ${escapeHTML(fmt(summary.budget))} (${summary.budgetPercent}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${budgetClass}" style="width:${Math.min(100, summary.budgetPercent)}%"></div>
                <div class="progress-pace-marker" style="left:${summary.monthProgressPercent}%" title="Ritmo esperado al día de hoy (${summary.monthProgressPercent}%)"></div>
              </div>
              <div class="budget-footer">
                <span>${summary.budgetRemaining >= 0
                  ? `Disponible: <strong class="num text-income">${escapeHTML(fmt(summary.budgetRemaining))}</strong>`
                  : `Excedido por: <strong class="num text-expense">${escapeHTML(fmt(Math.abs(summary.budgetRemaining)))}</strong>`}
                </span>
                ${summary.momDeltaPercent !== null
                  ? `<span>${summary.momDeltaPercent >= 0 ? '▲' : '▼'} ${Math.abs(summary.momDeltaPercent)}% vs mes ant.</span>`
                  : ''}
              </div>
            </div>

            <div class="card card-lime-br">
              <div class="card-header">
                <div>
                  <h2 class="card-title">👥 Resumen por miembro</h2>
                  <p class="card-subtitle">Saldo ${state.settings.balanceScope === 'all' ? 'acumulado total' : 'del mes seleccionado'}</p>
                </div>
                <button type="button" class="btn btn-volt btn-sm" data-action="open-new-tx" data-preset-type="income">+ Ingreso</button>
              </div>
              <div class="members-grid">${membersHTML}</div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">🧾 Movimientos recientes</h2>
                <p class="card-subtitle">${summary.monthTxs.length} registros en ${escapeHTML(formatMonthLabel(ym))}</p>
              </div>
              <button type="button" class="btn-link" data-nav="movimientos">Ver todos →</button>
            </div>
            ${recentHTML}
          </div>
        </div>
      `;
      window.Groups?.monthReport(document.getElementById('monthly-shared-report'),ym);
    },

    /* ------------------------- VIEW: MOVIMIENTOS ------------------------- */
    renderMovimientos(state, ym) {
      const el = document.getElementById('view-movimientos');
      if (!el) return;
      const fmt = (v, opt) => Equilibra.Store.formatMoney(v, opt);
      const maps = makeMaps(state);
      const f = this.filters;

      let list = Equilibra.Calc.filterByMonth(state.transactions, ym);

      if (f.type !== 'all') list = list.filter((t) => t.type === f.type);
      if (f.memberId !== 'all') {
        list = list.filter((t) => t.paidById === f.memberId || t.toMemberId === f.memberId);
      }
      if (f.categoryId !== 'all') list = list.filter((t) => t.categoryId === f.categoryId);
      if (f.paymentMethodId !== 'all') list = list.filter((t) => t.paymentMethodId === f.paymentMethodId);
      if (f.scope === 'shared') list = list.filter((t) => t.type === 'expense' && t.splitMode !== 'personal');
      if (f.scope === 'personal') list = list.filter((t) => t.type === 'expense' && t.splitMode === 'personal');
      if (f.search.trim()) {
        const q = f.search.trim().toLowerCase();
        list = list.filter((t) => {
          const catName = (maps.cats[t.categoryId]?.name || '').toLowerCase();
          return (t.title || '').toLowerCase().includes(q)
            || (t.notes || '').toLowerCase().includes(q)
            || catName.includes(q);
        });
      }

      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const filteredExp = list.filter((t) => t.type === 'expense').reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const filteredInc = list.filter((t) => t.type === 'income').reduce((acc, t) => acc + Number(t.amount || 0), 0);

      // Group by date
      const groups = new Map();
      list.forEach((tx) => {
        const d = tx.date || 'Sin fecha';
        if (!groups.has(d)) groups.set(d, []);
        groups.get(d).push(tx);
      });

      let groupsHTML = '';
      if (list.length === 0) {
        groupsHTML = `
          <div class="card empty-state">
            <div class="empty-state-icon">🔍</div>
            <h3>No se encontraron movimientos</h3>
            <p>Prueba cambiando los filtros o registra un nuevo gasto o ingreso.</p>
            <button type="button" class="btn btn-primary" data-action="open-new-tx">+ Nuevo movimiento</button>
          </div>
        `;
      } else {
        groups.forEach((items, dateKey) => {
          const dayExp = items.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
          groupsHTML += `
            <div class="tx-date-group">
              <div class="tx-date-header">
                <span>${escapeHTML(formatDateGroupHeader(dateKey))}</span>
                ${dayExp > 0 ? `<span class="num">-${escapeHTML(fmt(dayExp))}</span>` : ''}
              </div>
              <div class="tx-list">
                ${items.map((tx) => buildTxRowHTML(tx, maps, fmt)).join('')}
              </div>
            </div>
          `;
        });
      }

      el.innerHTML = `
        <div class="card filters-card">
          <div class="search-row">
            <input type="search" class="input" id="filter-search" placeholder="Buscar por concepto, nota o categoría..." value="${escapeHTML(f.search)}" />
            <button type="button" class="btn btn-secondary" data-action="export-csv-month" title="Exportar este mes a CSV">📥 CSV</button>
          </div>
          <div class="filter-pills">
            <select class="select" data-filter="type" aria-label="Filtrar por tipo">
              <option value="all" ${f.type === 'all' ? 'selected' : ''}>Todos los tipos</option>
              <option value="expense" ${f.type === 'expense' ? 'selected' : ''}>Solo gastos</option>
              <option value="income" ${f.type === 'income' ? 'selected' : ''}>Solo ingresos</option>
              <option value="settlement" ${f.type === 'settlement' ? 'selected' : ''}>Liquidaciones</option>
            </select>
            <select class="select" data-filter="memberId" aria-label="Filtrar por miembro">
              <option value="all">Todos los miembros</option>
              ${state.members.map((m) => `<option value="${escapeHTML(m.id)}" ${f.memberId === m.id ? 'selected' : ''}>${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</option>`).join('')}
            </select>
            <select class="select" data-filter="categoryId" aria-label="Filtrar por categoría">
              <option value="all">Todas las categorías</option>
              ${state.categories.map((c) => `<option value="${escapeHTML(c.id)}" ${f.categoryId === c.id ? 'selected' : ''}>${escapeHTML(c.icon)} ${escapeHTML(c.name)}</option>`).join('')}
            </select>
            <select class="select" data-filter="paymentMethodId" aria-label="Filtrar por método de pago">
              <option value="all">Todos los métodos</option>
              ${state.paymentMethods.map((p) => `<option value="${escapeHTML(p.id)}" ${f.paymentMethodId === p.id ? 'selected' : ''}>${escapeHTML(p.icon)} ${escapeHTML(p.name)}</option>`).join('')}
            </select>
            <select class="select" data-filter="scope" aria-label="Filtrar por alcance">
              <option value="all" ${f.scope === 'all' ? 'selected' : ''}>Compartidos y personales</option>
              <option value="shared" ${f.scope === 'shared' ? 'selected' : ''}>Solo compartidos</option>
              <option value="personal" ${f.scope === 'personal' ? 'selected' : ''}>Solo personales</option>
            </select>
          </div>
          <div class="budget-footer" style="margin-top:10px;">
            <span>Mostrando <strong>${list.length}</strong> movimientos</span>
            <span class="num">
              Ing: <strong class="text-income">${escapeHTML(fmt(filteredInc))}</strong> ·
              Gas: <strong class="text-expense">${escapeHTML(fmt(filteredExp))}</strong>
            </span>
          </div>
        </div>
        ${groupsHTML}
      `;

      // Bind live filter events
      const searchInput = el.querySelector('#filter-search');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          this.filters.search = e.target.value;
          const pos = e.target.selectionStart;
          this.renderMovimientos(window.Groups?.withSharedExpenses(Equilibra.Store.getState()) || Equilibra.Store.getState(), ym);
          const nextInput = document.getElementById('filter-search');
          if (nextInput) {
            nextInput.focus();
            nextInput.setSelectionRange(pos, pos);
          }
        });
      }
      el.querySelectorAll('[data-filter]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          this.filters[e.target.dataset.filter] = e.target.value;
          this.renderMovimientos(window.Groups?.withSharedExpenses(Equilibra.Store.getState()) || Equilibra.Store.getState(), ym);
        });
      });

      if (Equilibra.Controls) Equilibra.Controls.enhanceSelects(el);
    },

    /* ------------------------- VIEW: PRESUPUESTO & RECURRENTES ------------------------- */
    renderPresupuesto(state, ym) {
      const el = document.getElementById('view-presupuesto');
      if (!el) return;
      const summary = Equilibra.Calc.computeMonthlySummary(state, ym);
      const fmt = (v, opt) => Equilibra.Store.formatMoney(v, opt);
      const maps = makeMaps(state);

      const budgetClass = summary.budgetPercent >= 100
        ? 'is-danger'
        : (summary.budgetPercent >= 75 ? 'is-warning' : '');

      const catRowsHTML = summary.categories.map((row) => {
        const c = row.category;
        const pct = row.pctOfLimit;
        const barCls = pct !== null ? (pct >= 100 ? 'is-danger' : (pct >= 75 ? 'is-warning' : '')) : '';
        return `
          <div class="cat-budget-row">
            <div class="cat-budget-top">
              <div class="cat-budget-name">
                <span class="cat-budget-dot" style="background:${c.color}20; color:${c.color};">${escapeHTML(c.icon)}</span>
                <div>
                  <div>${escapeHTML(c.name)}</div>
                  <div style="font-size:12px; color:var(--text-muted); font-weight:500;">
                    Gastado: <strong class="num" style="color:var(--text-primary);">${escapeHTML(fmt(row.spent))}</strong>
                    ${pct !== null ? ` · <span class="${pct >= 100 ? 'text-expense' : ''}">${pct}%</span>` : ' · Sin límite'}
                  </div>
                </div>
              </div>
              <div class="cat-budget-nums">
                <label class="sr-only" for="cat-lim-${escapeHTML(c.id)}">Límite mensual ${escapeHTML(c.name)}</label>
                <input id="cat-lim-${escapeHTML(c.id)}" type="number" min="0" step="50"
                  class="input cat-limit-input num"
                  data-action="update-cat-budget"
                  data-id="${escapeHTML(c.id)}"
                  value="${Number(c.budget || 0)}"
                  placeholder="0" />
              </div>
            </div>
            ${row.limit > 0 ? `
              <div class="progress-track" style="height:7px;">
                <div class="progress-fill ${barCls}" style="width:${Math.min(100, pct || 0)}%"></div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');

      const recurringHTML = state.recurring.length === 0
        ? `
          <div class="empty-state" style="padding:24px 12px;">
            <div class="empty-state-icon">🔁</div>
            <h3>Sin gastos o ingresos recurrentes</h3>
            <p>Automatiza renta, internet, suscripciones o nómina para no volver a capturarlos cada mes.</p>
          </div>
        `
        : state.recurring.map((rec) => {
          const cat = maps.cats[rec.categoryId] || { icon: '🔁', name: 'General', color: '#5B5CE6' };
          const payer = maps.members[rec.paidById];
          return `
            <div class="recurring-item ${rec.active ? '' : 'is-paused'}">
              <div class="settings-row-info">
                <span class="tx-icon" style="background:${cat.color}20; color:${cat.color}; width:38px; height:38px; font-size:18px;">${escapeHTML(cat.icon)}</span>
                <div>
                  <div class="settings-row-title">${escapeHTML(rec.title)}</div>
                  <div class="settings-row-sub">
                    Día ${rec.dayOfMonth || 1} de cada mes · ${escapeHTML(payer?.name || '')} ·
                    <strong class="num">${escapeHTML(fmt(rec.amount))}</strong>
                    ${rec.active ? '' : ' · (Pausado)'}
                  </div>
                </div>
              </div>
              <div class="recurring-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="trigger-recurring" data-id="${escapeHTML(rec.id)}" title="Registrar movimiento en el mes actual">▶ Aplicar</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-recurring" data-id="${escapeHTML(rec.id)}">${rec.active ? 'Pausar' : 'Activar'}</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit-recurring" data-id="${escapeHTML(rec.id)}">✏️</button>
              </div>
            </div>
          `;
        }).join('');

      el.innerHTML = `
        <div class="dashboard-grid">
          <div class="card card-lime-accent">
            <div class="card-header">
              <div>
                <h2 class="card-title">🎯 Presupuesto global del hogar</h2>
                <p class="card-subtitle">Define tu meta máxima de gasto para ${escapeHTML(formatMonthLabel(ym))}</p>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <input type="number" min="0" step="100" id="global-budget-input" class="input num" style="width:130px; text-align:right; font-weight:700;" value="${Number(state.settings.monthlyBudget || 0)}" />
                <button type="button" class="btn btn-primary btn-sm" data-action="save-global-budget">Guardar</button>
              </div>
            </div>
            <div class="budget-meta">
              <span class="budget-spent num">${escapeHTML(fmt(summary.expense))}</span>
              <span class="budget-of num">${summary.budgetPercent}% de ${escapeHTML(fmt(summary.budget))}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${budgetClass}" style="width:${Math.min(100, summary.budgetPercent)}%"></div>
              <div class="progress-pace-marker" style="left:${summary.monthProgressPercent}%"></div>
            </div>
            <div class="budget-footer">
              <span>${summary.budgetRemaining >= 0
                ? `Te quedan <strong class="text-income num">${escapeHTML(fmt(summary.budgetRemaining))}</strong> este mes.`
                : `Superaste el límite por <strong class="text-expense num">${escapeHTML(fmt(Math.abs(summary.budgetRemaining)))}</strong>.`}</span>
              <span>Ritmo del mes: ${summary.monthProgressPercent}%</span>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">🏷️ Límites por categoría</h2>
                  <p class="card-subtitle">Edita el límite mensual (0 = sin límite)</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="open-category-modal">+ Categoría</button>
              </div>
              <div>${catRowsHTML}</div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">🔁 Recurrentes automáticos</h2>
                  <p class="card-subtitle">Se generan automáticamente al llegar su fecha</p>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-action="open-recurring-modal">+ Recurrente</button>
              </div>
              <div>${recurringHTML}</div>
            </div>
          </div>
        </div>
      `;

      // Bind inline category budget edits
      el.querySelectorAll('[data-action="update-cat-budget"]').forEach((inp) => {
        inp.addEventListener('change', (e) => {
          const val = Math.max(0, Number(e.target.value) || 0);
          Equilibra.Store.updateCategory(e.target.dataset.id, { budget: val });
          toast('Límite de categoría actualizado');
        });
      });
    },

    /* ------------------------- VIEW: ANÁLISIS ------------------------- */
    renderAnalisis(state, ym) {
      const el = document.getElementById('view-analisis');
      if (!el) return;
      const summary = Equilibra.Calc.computeMonthlySummary(state, ym);
      const history = Equilibra.Calc.computeSixMonthHistory(state, ym);
      const fmt = (v, opt) => Equilibra.Store.formatMoney(v, opt);

      const [y, m] = ym.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      const now = new Date();
      const elapsed = Equilibra.Store.getYearMonth(now) === ym ? Math.max(1, now.getDate()) : daysInMonth;
      const dailyAvg = summary.expense / elapsed;

      const totalExp = summary.expense || 1;
      const sharedPct = Math.round((summary.sharedExpense / totalExp) * 100);
      const personalPct = summary.expense > 0 ? 100 - sharedPct : 0;

      const memberBarsHTML = Object.values(summary.monthBalances.byMember).map((entry) => {
        const paid = Equilibra.Calc.fromCents(entry.paidCents);
        const share = Equilibra.Calc.fromCents(entry.shareCents);
        const inc = Equilibra.Calc.fromCents(entry.incomeCents);
        const paidPct = summary.expense > 0 ? Math.round((paid / summary.expense) * 100) : 0;
        return `
          <div class="cat-budget-row">
            <div class="cat-budget-top">
              <div class="member-identity">
                <span class="member-avatar" style="background:${entry.member.color}; width:30px; height:30px; font-size:15px;">${escapeHTML(entry.member.avatar)}</span>
                <div>
                  <div style="font-weight:700;">${escapeHTML(entry.member.name)}</div>
                  <div style="font-size:12px; color:var(--text-secondary);">
                    Ingresos: <strong class="num text-income">${escapeHTML(fmt(inc))}</strong> ·
                    Su parte: <strong class="num">${escapeHTML(fmt(share))}</strong>
                  </div>
                </div>
              </div>
              <div style="text-align:right;">
                <div class="num" style="font-weight:750;">${escapeHTML(fmt(paid))}</div>
                <div style="font-size:11.5px; color:var(--text-muted);">${paidPct}% pagado</div>
              </div>
            </div>
            <div class="progress-track" style="height:7px;">
              <div class="progress-fill" style="width:${paidPct}%; background:${entry.member.color};"></div>
            </div>
          </div>
        `;
      }).join('');

      el.innerHTML = `
        <div class="dashboard-grid">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label"><span>Gasto total</span><span>💸</span></div>
              <div class="kpi-value num text-expense">${escapeHTML(fmt(summary.expense))}</div>
              <div class="kpi-sub">${summary.momDeltaPercent !== null
                ? `${summary.momDeltaPercent >= 0 ? '+' : ''}${summary.momDeltaPercent}% vs mes anterior`
                : 'Sin mes previo'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label"><span>Ingresos</span><span>💰</span></div>
              <div class="kpi-value num text-income">${escapeHTML(fmt(summary.income))}</div>
              <div class="kpi-sub">Flujo combinado</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label"><span>Ahorro neto</span><span>🏦</span></div>
              <div class="kpi-value num ${summary.savings >= 0 ? 'text-income' : 'text-expense'}">${escapeHTML(fmt(summary.savings, { showPlus: true }))}</div>
              <div class="kpi-sub">Tasa de ahorro: ${summary.savingsRate}%</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label"><span>Promedio diario</span><span>📆</span></div>
              <div class="kpi-value num">${escapeHTML(fmt(dailyAvg))}</div>
              <div class="kpi-sub">Sobre ${elapsed} días</div>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">🍩 Gastos por categoría</h2>
                  <p class="card-subtitle">Toca una categoría para inspeccionar</p>
                </div>
              </div>
              <div id="chart-donut"></div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">📊 Tendencia 6 meses</h2>
                  <p class="card-subtitle">Ingresos vs. Gastos mensuales</p>
                </div>
              </div>
              <div id="chart-six-months"></div>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">👥 Aporte por miembro</h2>
                  <p class="card-subtitle">Cuánto desembolsó cada quien en ${escapeHTML(formatMonthLabel(ym))}</p>
                </div>
              </div>
              <div>${memberBarsHTML}</div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">🤝 Compartidos vs. Personales</h2>
                  <p class="card-subtitle">Distribución del gasto familiar</p>
                </div>
              </div>
              <div class="budget-meta">
                <div>
                  <div style="font-size:12px; color:var(--text-secondary);">Compartidos (${sharedPct}%)</div>
                  <strong class="num" style="font-size:19px;">${escapeHTML(fmt(summary.sharedExpense))}</strong>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:12px; color:var(--text-secondary);">Personales (${personalPct}%)</div>
                  <strong class="num" style="font-size:19px;">${escapeHTML(fmt(summary.personalExpense))}</strong>
                </div>
              </div>
              <div class="progress-track" style="height:12px; overflow:hidden; display:flex;">
                <div style="width:${sharedPct}%; background:var(--accent-indigo); height:100%;"></div>
                <div style="width:${personalPct}%; background:var(--warning); height:100%;"></div>
              </div>
              <p class="card-subtitle" style="margin-top:12px;">
                Los gastos personales solo cuentan para su titular y no afectan la deuda compartida, salvo que otra persona los haya pagado por él/ella.
              </p>
            </div>
          </div>
        </div>
      `;

      Equilibra.Charts.renderDonutChart(
        document.getElementById('chart-donut'),
        summary.categories,
        summary.expense,
        fmt
      );
      Equilibra.Charts.renderSixMonthChart(
        document.getElementById('chart-six-months'),
        history,
        fmt
      );
    },

    /* ------------------------- VIEW: AJUSTES ------------------------- */
    renderAjustes(state, ym) {
      const el = document.getElementById('view-ajustes');
      if (!el) return;

      const membersHTML = state.members.map((m) => `
        <div class="settings-row">
          <div class="settings-row-info">
            <span class="member-avatar" style="background:${m.color}">${escapeHTML(m.avatar)}</span>
            <div>
              <div class="settings-row-title">${escapeHTML(m.name)}</div>
              <div class="settings-row-sub">Miembro del hogar</div>
            </div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit-member" data-id="${escapeHTML(m.id)}">Editar</button>
            ${state.members.length > 1 ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete-member" data-id="${escapeHTML(m.id)}">✕</button>` : ''}
          </div>
        </div>
      `).join('');

      const pmsHTML = state.paymentMethods.map((p) => `
        <div class="settings-row">
          <div class="settings-row-info">
            <span class="cat-budget-dot" style="background:${p.color}22; color:${p.color};">${escapeHTML(p.icon)}</span>
            <div>
              <div class="settings-row-title">${escapeHTML(p.name)}</div>
            </div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit-pm" data-id="${escapeHTML(p.id)}">Editar</button>
            ${state.paymentMethods.length > 1 ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete-pm" data-id="${escapeHTML(p.id)}">✕</button>` : ''}
          </div>
        </div>
      `).join('');

      const catsHTML = state.categories.map((c) => `
        <div class="settings-row">
          <div class="settings-row-info">
            <span class="cat-budget-dot" style="background:${c.color}22; color:${c.color};">${escapeHTML(c.icon)}</span>
            <div>
              <div class="settings-row-title">${escapeHTML(c.name)}</div>
              <div class="settings-row-sub">${c.type === 'income' ? 'Ingreso' : 'Gasto'}</div>
            </div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit-category" data-id="${escapeHTML(c.id)}">Editar</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete-category" data-id="${escapeHTML(c.id)}">✕</button>
          </div>
        </div>
      `).join('');

      el.innerHTML = `
        <div class="dashboard-grid">
          <div class="two-col-grid">
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">🏠 Preferencias del hogar</h2>
              </div>
              <div class="settings-list"><button type="button" class="btn btn-secondary" data-action="edit-profile">Editar mi nombre y foto</button><button class="btn btn-secondary" data-action="share-expenses">Personas, grupos y división del mes</button>
                <div class="form-group">
                  <label class="form-label" for="set-household-name">Nombre del hogar</label>
                  <input id="set-household-name" class="input" value="${escapeHTML(state.settings.householdName)}" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="set-currency">Moneda</label>
                    <select id="set-currency" class="select">
                      ${Equilibra.Store.CURRENCIES.map((c) => `<option value="${c.code}" ${state.settings.currency === c.code ? 'selected' : ''}>${escapeHTML(c.label)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="set-theme">Apariencia</label>
                    <select id="set-theme" class="select">
                      <option value="light" ${state.settings.theme === 'light' ? 'selected' : ''}>☀️ Modo claro</option>
                      <option value="dark" ${state.settings.theme === 'dark' ? 'selected' : ''}>🌙 Modo oscuro</option>
                    </select>
                  </div>
                </div>
                <button type="button" class="btn btn-primary" data-action="save-general-settings">Guardar preferencias</button>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">👥 Miembros del hogar</h2>
                  <p class="card-subtitle">Pareja, familia o roomies</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="open-member-modal">+ Miembro</button>
              </div>
              <div class="settings-list">${membersHTML}</div>
            </div>
          </div>

          <div class="two-col-grid">
            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">💳 Métodos de pago y cuentas</h2>
                  <p class="card-subtitle">Tarjetas, efectivo y cuentas conjuntas</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="open-pm-modal">+ Método</button>
              </div>
              <div class="settings-list">${pmsHTML}</div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">📥 Exportar y respaldos</h2>
                  <p class="card-subtitle">Tus datos son tuyos — 100% locales en tu dispositivo</p>
                </div>
              </div>
              <div class="settings-list">
                <button type="button" class="btn btn-secondary" data-action="export-csv-month">📄 Exportar CSV (${escapeHTML(formatMonthLabel(ym))})</button>
                <button type="button" class="btn btn-secondary" data-action="export-csv-all">📊 Exportar CSV (Todo el historial)</button>
                <button type="button" class="btn btn-secondary" data-action="copy-summary">💬 Copiar resumen para WhatsApp</button>
                <div class="form-row">
                  <button type="button" class="btn btn-secondary" data-action="export-json">💾 Respaldo JSON</button>
                  <label class="btn btn-secondary" style="cursor:pointer;">
                    📂 Importar JSON
                    <input type="file" id="import-json-input" accept=".json,application/json" style="display:none;" />
                  </label>
                </div>
                <hr style="border:none; border-top:1px solid var(--border-subtle); width:100%; margin:4px 0;">
                <div class="form-row">
                  <button type="button" class="btn btn-danger" data-action="reset-empty">🗑️ Empezar desde cero</button>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">🏷️ Todas las categorías</h2>
                <p class="card-subtitle">Personaliza iconos, colores y nombres</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-category-modal">+ Nueva categoría</button>
            </div>
            <div class="members-grid">${catsHTML}</div>
          </div>
        </div>
      `;

      const importInp = el.querySelector('#import-json-input');
      if (importInp) {
        importInp.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            await Equilibra.Export.importJSONFile(file);
            toast('Respaldo importado correctamente');
          } catch (err) {
            toast('Error: ' + err.message);
          }
          e.target.value = '';
        });
      }

      if (Equilibra.Controls) Equilibra.Controls.enhanceSelects(el);
    },

    /* ======================================================================
       MODALS
       ====================================================================== */
    openModal(html) {
      const backdrop = document.getElementById('app-modal');
      const sheet = document.getElementById('modal-sheet');
      if (!backdrop || !sheet) return;
      if (Equilibra.Controls) Equilibra.Controls.closeOpenDropdown();
      sheet.innerHTML = html;
      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (Equilibra.Controls) Equilibra.Controls.enhanceSelects(sheet);
    },

    closeModal() {
      window.Groups?.stopDetail();
      const backdrop = document.getElementById('app-modal');
      if (!backdrop) return;
      if (Equilibra.Controls) Equilibra.Controls.closeOpenDropdown();
      backdrop.classList.remove('is-open');
      backdrop.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    },

    /* ---------- Transaction Modal (Expense / Income / Settlement) ---------- */
    openTransactionModal(options = {}) {
      const state = Equilibra.Store.getState();
      const existing = options.txId ? state.transactions.find((t) => t.id === options.txId) : null;
      const curCfg = Equilibra.Store.getCurrencyConfig();
      const defaultDate = options.defaultDate || Equilibra.Store.toISODate(new Date());

      let txType = existing ? existing.type : (options.presetType || 'expense');
      let splitMode = existing?.splitMode || 'equal';
      let receiptData = existing?.receipt || null;
      let participants = existing?.participants ? [...existing.participants] : state.members.map((m) => m.id);
      const splitValues = existing?.splitValues ? Object.assign({}, existing.splitValues) : {};

      // Pre-fill percentages if empty
      if (Object.keys(splitValues).length === 0 && state.members.length > 0) {
        const base = Math.floor(100 / state.members.length);
        let rem = 100 - base * state.members.length;
        state.members.forEach((m) => {
          splitValues[m.id] = base + (rem > 0 ? 1 : 0);
          if (rem > 0) rem--;
        });
      }

      const initialTitle = existing ? existing.title : (options.presetTitle || '');
      const initialAmount = existing ? existing.amount : (options.presetAmount || '');
      const initialPaidBy = existing ? existing.paidById : (options.presetFrom || state.members[0].id);
      const initialToMember = existing?.toMemberId || options.presetTo || (state.members[1]?.id || state.members[0].id);
      const initialCat = existing?.categoryId || '';
      const initialPM = existing?.paymentMethodId || state.paymentMethods[0].id;
      const initialNotes = existing?.notes || '';
      const initialDate = existing?.date || defaultDate;

      const html = `
        <div class="modal-header">
          <h2 class="modal-title">${existing ? 'Editar movimiento' : 'Nuevo movimiento'}</h2>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="Cerrar">✕</button>
        </div>
        <form id="tx-form" class="modal-body">
          <div class="segmented" id="tx-type-tabs">
            <button type="button" data-type="expense" class="${txType === 'expense' ? 'is-active' : ''}">💸 Gasto</button>
            <button type="button" data-type="income" class="${txType === 'income' ? 'is-active' : ''}">💰 Ingreso</button>
            <button type="button" data-type="settlement" class="${txType === 'settlement' ? 'is-active' : ''}">🤝 Liquidar</button>
          </div>

          <div class="form-group">
            <label class="form-label" for="tx-amount">Monto</label>
            <div class="amount-input-wrap">
              <span class="amount-currency">${escapeHTML(curCfg.symbol)}</span>
              <input id="tx-amount" type="number" step="0.01" min="0.01" required class="input amount-input num" placeholder="0.00" value="${initialAmount}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="tx-title">Concepto</label>
            <input id="tx-title" type="text" required class="input" placeholder="Ej. Supermercado, Renta, Nómina..." value="${escapeHTML(initialTitle)}" />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="tx-date">Fecha</label>
              <input id="tx-date" type="date" required class="input" value="${escapeHTML(initialDate)}" />
            </div>
            <div class="form-group" id="tx-cat-group">
              <label class="form-label" for="tx-category">Categoría</label>
              <select id="tx-category" class="select"></select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="tx-paidby" id="tx-paidby-label">Pagado por</label>
              <select id="tx-paidby" class="select">
                ${state.members.map((m) => `<option value="${escapeHTML(m.id)}" ${initialPaidBy === m.id ? 'selected' : ''}>${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" id="tx-pm-group">
              <label class="form-label" for="tx-pm">Método de pago</label>
              <select id="tx-pm" class="select">
                ${state.paymentMethods.map((p) => `<option value="${escapeHTML(p.id)}" ${initialPM === p.id ? 'selected' : ''}>${escapeHTML(p.icon)} ${escapeHTML(p.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" id="tx-to-group" style="display:none;">
              <label class="form-label" for="tx-tomember">Recibe el pago</label>
              <select id="tx-tomember" class="select">
                ${state.members.map((m) => `<option value="${escapeHTML(m.id)}" ${initialToMember === m.id ? 'selected' : ''}>${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="group-destination"></div>
          <!-- Split Editor (only for expenses) -->
          <div class="split-panel" id="tx-split-panel">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <span class="form-label" style="margin:0;">División del gasto</span>
              <button type="button" class="btn-link" id="btn-proportional-split" style="font-size:12px; display:none;">⚖️ Proporcional a ingresos</button>
            </div>
            <div class="split-mode-pills" id="split-mode-pills">
              <button type="button" class="pill-btn ${splitMode === 'equal' ? 'is-active' : ''}" data-split="equal">50 / 50</button>
              <button type="button" class="pill-btn ${splitMode === 'percentage' ? 'is-active' : ''}" data-split="percentage">Porcentaje %</button>
              <button type="button" class="pill-btn ${splitMode === 'exact' ? 'is-active' : ''}" data-split="exact">Montos exactos</button>
              <button type="button" class="pill-btn ${splitMode === 'personal' ? 'is-active' : ''}" data-split="personal">Personal</button>
            </div>
            <div id="split-details"></div>
          </div>

          <div class="form-group">
            <label class="form-label" for="tx-notes">Notas (opcional)</label>
            <input id="tx-notes" type="text" class="input" placeholder="Detalles adicionales..." value="${escapeHTML(initialNotes)}" />
          </div>

          <div class="form-group">
            <label class="form-label">Comprobante / Recibo (opcional)</label>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                📷 Adjuntar foto
                <input type="file" id="tx-receipt-file" accept="image/*" style="display:none;" />
              </label>
              <button type="button" class="btn btn-danger btn-sm" id="btn-remove-receipt" style="display:${receiptData ? 'inline-flex' : 'none'};">Quitar foto</button>
            </div>
            <img id="tx-receipt-preview" class="receipt-preview" src="${receiptData || ''}" alt="Comprobante adjunto" style="display:${receiptData ? 'block' : 'none'}; margin-top:6px;" />
          </div>
        </form>
        <div class="modal-footer">
          ${existing ? `<button type="button" class="btn btn-danger" id="btn-delete-tx">Eliminar</button>` : '<span></span>'}
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" form="tx-form" class="btn btn-primary">${existing ? 'Guardar cambios' : 'Registrar'}</button>
          </div>
        </div>
      `;

      this.openModal(html);

      const form = document.getElementById('tx-form');
      const destination = window.Groups?.form(form, existing, options.groupId);
      const amountInp = document.getElementById('tx-amount');
      const titleInp = document.getElementById('tx-title');
      const dateInp = document.getElementById('tx-date');
      const catSelect = document.getElementById('tx-category');
      const catGroup = document.getElementById('tx-cat-group');
      const paidByLabel = document.getElementById('tx-paidby-label');
      const paidBySel = document.getElementById('tx-paidby');
      const toGroup = document.getElementById('tx-to-group');
      const toMemberSel = document.getElementById('tx-tomember');
      const splitPanel = document.getElementById('tx-split-panel');
      const splitDetails = document.getElementById('split-details');
      const propBtn = document.getElementById('btn-proportional-split');

      function populateCategories() {
        const list = state.categories.filter((c) => c.type === (txType === 'income' ? 'income' : 'expense'));
        catSelect.innerHTML = list.map((c) =>
          `<option value="${escapeHTML(c.id)}" ${initialCat === c.id ? 'selected' : ''}>${escapeHTML(c.icon)} ${escapeHTML(c.name)}</option>`
        ).join('');
        if (Equilibra.Controls) Equilibra.Controls.refreshSelect(catSelect);
      }

      function renderSplitDetails() {
        const amt = Number(amountInp.value) || 0;
        const fmt = (v) => Equilibra.Store.formatMoney(v);
        propBtn.style.display = splitMode === 'percentage' ? 'inline-block' : 'none';

        if (splitMode === 'personal') {
          const ownerId = splitValues.ownerId || paidBySel.value;
          splitValues.ownerId = ownerId;
          splitDetails.innerHTML = `
            <div class="form-group" style="margin-top:4px;">
              <label class="form-label">¿A quién corresponde este gasto?</label>
              <select class="select" id="split-personal-owner">
                ${state.members.map((m) => `<option value="${escapeHTML(m.id)}" ${ownerId === m.id ? 'selected' : ''}>${escapeHTML(m.avatar)} ${escapeHTML(m.name)} (100%)</option>`).join('')}
              </select>
            </div>
          `;
          splitDetails.querySelector('#split-personal-owner').addEventListener('change', (e) => {
            splitValues.ownerId = e.target.value;
          });
          if (Equilibra.Controls) Equilibra.Controls.enhanceSelects(splitDetails);
          return;
        }

        if (splitMode === 'equal') {
          const count = Math.max(1, participants.length);
          const each = amt / count;
          splitDetails.innerHTML = state.members.map((m) => {
            const checked = participants.includes(m.id);
            return `
              <label class="split-member-row" style="cursor:pointer;">
                <span class="split-member-left">
                  <input type="checkbox" class="split-part-chk" value="${escapeHTML(m.id)}" ${checked ? 'checked' : ''} />
                  <span>${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</span>
                </span>
                <span class="num" style="font-weight:700; color:${checked ? 'var(--text-primary)' : 'var(--text-muted)'};">
                  ${checked ? escapeHTML(fmt(each)) : fmt(0)}
                </span>
              </label>
            `;
          }).join('');

          splitDetails.querySelectorAll('.split-part-chk').forEach((chk) => {
            chk.addEventListener('change', () => {
              const next = Array.from(splitDetails.querySelectorAll('.split-part-chk:checked')).map((c) => c.value);
              if (next.length === 0) {
                chk.checked = true;
                return;
              }
              participants = next;
              renderSplitDetails();
            });
          });
          return;
        }

        if (splitMode === 'percentage') {
          let sum = 0;
          const rows = state.members.map((m) => {
            const v = Number(splitValues[m.id] ?? 0);
            sum += v;
            const shareAmt = amt * (v / 100);
            return `
              <div class="split-member-row">
                <span class="split-member-left">${escapeHTML(m.avatar)} ${escapeHTML(m.name)} <span style="color:var(--text-muted); font-weight:500;">(${escapeHTML(fmt(shareAmt))})</span></span>
                <div style="display:flex; align-items:center; gap:5px;">
                  <input type="number" min="0" max="100" step="1" class="input split-member-input num" data-split-pct="${escapeHTML(m.id)}" value="${v}" />
                  <span style="font-weight:700; color:var(--text-muted);">%</span>
                </div>
              </div>
            `;
          }).join('');
          const ok = Math.abs(sum - 100) < 0.01;
          splitDetails.innerHTML = `
            ${rows}
            <div class="split-validation ${ok ? 'text-income' : 'text-expense'}">
              <span>Total asignado: ${sum}%</span>
              <span>${ok ? '✓ Listo' : `Falta ${100 - sum}%`}</span>
            </div>
          `;
          splitDetails.querySelectorAll('[data-split-pct]').forEach((inp) => {
            inp.addEventListener('input', (e) => {
              splitValues[e.target.dataset.splitPct] = Math.max(0, Number(e.target.value) || 0);
              participants = state.members.map((m) => m.id);
              // Update validation without losing focus
              let s = 0;
              state.members.forEach((m) => { s += Number(splitValues[m.id] || 0); });
              const valBox = splitDetails.querySelector('.split-validation');
              const isOk = Math.abs(s - 100) < 0.01;
              if (valBox) {
                valBox.className = `split-validation ${isOk ? 'text-income' : 'text-expense'}`;
                valBox.innerHTML = `<span>Total asignado: ${s}%</span><span>${isOk ? '✓ Listo' : `Diferencia: ${100 - s}%`}</span>`;
              }
            });
          });
          return;
        }

        if (splitMode === 'exact') {
          // Initialize defaults if not numeric amounts matching
          let sum = 0;
          const rows = state.members.map((m) => {
            const v = Number(splitValues[m.id] ?? 0);
            sum += v;
            return `
              <div class="split-member-row">
                <span class="split-member-left">${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</span>
                <input type="number" min="0" step="0.01" class="input split-member-input num" data-split-exact="${escapeHTML(m.id)}" value="${v}" />
              </div>
            `;
          }).join('');
          const diff = Number((amt - sum).toFixed(2));
          const ok = Math.abs(diff) <= 0.01;
          splitDetails.innerHTML = `
            ${rows}
            <div class="split-validation ${ok ? 'text-income' : 'text-expense'}">
              <span>Asignado: ${escapeHTML(fmt(sum))}</span>
              <span>${ok ? '✓ Cuadra exacto' : `Restante: ${escapeHTML(fmt(diff))}`}</span>
            </div>
          `;
          splitDetails.querySelectorAll('[data-split-exact]').forEach((inp) => {
            inp.addEventListener('input', (e) => {
              splitValues[e.target.dataset.splitExact] = Math.max(0, Number(e.target.value) || 0);
              participants = state.members.map((m) => m.id);
              let s = 0;
              state.members.forEach((m) => { s += Number(splitValues[m.id] || 0); });
              const d = Number(((Number(amountInp.value) || 0) - s).toFixed(2));
              const isOk = Math.abs(d) <= 0.01;
              const valBox = splitDetails.querySelector('.split-validation');
              if (valBox) {
                valBox.className = `split-validation ${isOk ? 'text-income' : 'text-expense'}`;
                valBox.innerHTML = `<span>Asignado: ${fmt(s)}</span><span>${isOk ? '✓ Cuadra exacto' : `Restante: ${fmt(d)}`}</span>`;
              }
            });
          });
        }
      }

      function syncTypeUI() {
        if (destination) destination.type = txType;
        document.querySelectorAll('#tx-type-tabs button').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.type === txType);
        });
        if (txType === 'settlement') {
          catGroup.style.display = 'none';
          splitPanel.style.display = 'none';
          toGroup.style.display = 'flex';
          paidByLabel.textContent = 'Quién paga';
          if (!titleInp.value) titleInp.value = 'Liquidación de saldo';
        } else if (txType === 'income') {
          catGroup.style.display = 'flex';
          splitPanel.style.display = 'none';
          toGroup.style.display = 'none';
          paidByLabel.textContent = 'Recibido por';
          populateCategories();
        } else {
          catGroup.style.display = 'flex';
          splitPanel.style.display = 'flex';
          toGroup.style.display = 'none';
          paidByLabel.textContent = 'Pagado por';
          populateCategories();
          renderSplitDetails();
        }
      }

      document.querySelectorAll('#tx-type-tabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          txType = btn.dataset.type;
          syncTypeUI();
        });
      });

      document.querySelectorAll('#split-mode-pills button').forEach((btn) => {
        btn.addEventListener('click', () => {
          splitMode = btn.dataset.split;
          document.querySelectorAll('#split-mode-pills button').forEach((b) => b.classList.toggle('is-active', b.dataset.split === splitMode));
          if (splitMode === 'exact') {
            const amt = Number(amountInp.value) || 0;
            const part = Number((amt / state.members.length).toFixed(2));
            state.members.forEach((m, idx) => {
              splitValues[m.id] = idx === state.members.length - 1
                ? Number((amt - part * (state.members.length - 1)).toFixed(2))
                : part;
            });
          } else if (splitMode === 'percentage') {
            const base = Math.floor(100 / state.members.length);
            let rem = 100 - base * state.members.length;
            state.members.forEach((m) => {
              splitValues[m.id] = base + (rem > 0 ? 1 : 0);
              if (rem > 0) rem--;
            });
          }
          renderSplitDetails();
        });
      });

      propBtn.addEventListener('click', () => {
        const ym = (dateInp.value || defaultDate).slice(0, 7);
        const ids = state.members.map((m) => m.id);
        const res = Equilibra.Calc.computeIncomeProportionalSplit(state, ym, ids);
        Object.assign(splitValues, res.splits);
        participants = ids;
        renderSplitDetails();
        toast(res.basedOnIncome
          ? 'Porcentajes ajustados proporcionalmente a ingresos del mes'
          : 'Sin ingresos este mes; se aplicó reparto equitativo');
      });

      amountInp.addEventListener('input', () => {
        if (txType === 'expense' && (splitMode === 'equal' || splitMode === 'percentage' || splitMode === 'exact')) {
          renderSplitDetails();
        }
      });

      // Receipt upload
      const receiptFile = document.getElementById('tx-receipt-file');
      const receiptPreview = document.getElementById('tx-receipt-preview');
      const removeReceiptBtn = document.getElementById('btn-remove-receipt');

      receiptFile.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          receiptData = await compressImageFile(file);
          receiptPreview.src = receiptData;
          receiptPreview.style.display = 'block';
          removeReceiptBtn.style.display = 'inline-flex';
          toast('Comprobante adjuntado');
        } catch (err) {
          toast('No se pudo procesar la imagen');
        }
      });

      removeReceiptBtn.addEventListener('click', () => {
        receiptData = null;
        receiptPreview.src = '';
        receiptPreview.style.display = 'none';
        removeReceiptBtn.style.display = 'none';
      });

      const delBtn = document.getElementById('btn-delete-tx');
      if (delBtn && existing) {
        delBtn.addEventListener('click', () => {
          Equilibra.Store.deleteTransaction(existing.id);
          this.closeModal();
          toast('Movimiento eliminado');
        });
      }

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const amount = Number(amountInp.value);
        if (!amount || amount <= 0) {
          toast('Ingresa un monto mayor a 0');
          return;
        }
        if (txType !== 'settlement' && destination?.active()) {
          const submit = document.querySelector('[form="tx-form"][type="submit"]');
          if (submit.disabled) return;
          submit.disabled = true;
          try {
            const groupId = await destination.save({title:titleInp.value.trim(), amount, date:dateInp.value, receipt:receiptData,method:document.getElementById('tx-pm').selectedOptions[0]?.textContent||'',category:catSelect.selectedOptions[0]?.textContent||'',note:document.getElementById('tx-notes').value.trim()});
            this.closeModal();
            window.Groups.detail(groupId);
          } catch (error) { toast(error.message); }
          finally { submit.disabled = false; }
          return;
        }
        if (txType === 'settlement' && paidBySel.value === toMemberSel.value) {
          toast('Quien paga y quien recibe deben ser personas distintas');
          return;
        }
        if (txType === 'expense' && splitMode === 'percentage') {
          const sum = state.members.reduce((s, m) => s + Number(splitValues[m.id] || 0), 0);
          if (Math.abs(sum - 100) > 0.1) {
            toast('Los porcentajes deben sumar 100%');
            return;
          }
        }
        if (txType === 'expense' && splitMode === 'exact') {
          const sum = state.members.reduce((s, m) => s + Number(splitValues[m.id] || 0), 0);
          if (Math.abs(sum - amount) > 0.05) {
            toast('La suma de montos exactos debe coincidir con el monto total');
            return;
          }
        }

        let cleanSplitValues = null;
        let cleanParticipants = null;
        if (txType === 'expense') {
          if (splitMode === 'personal') {
            const ownerEl = document.getElementById('split-personal-owner');
            const ownerId = (ownerEl && ownerEl.value) || splitValues.ownerId || paidBySel.value;
            cleanSplitValues = { ownerId };
            cleanParticipants = [ownerId];
          } else if (splitMode === 'percentage' || splitMode === 'exact') {
            cleanSplitValues = {};
            state.members.forEach((m) => {
              cleanSplitValues[m.id] = Math.max(0, Number(splitValues[m.id]) || 0);
            });
            cleanParticipants = state.members.map((m) => m.id);
          } else {
            cleanSplitValues = {};
            cleanParticipants = [...participants];
          }
        }

        const payload = {
          type: txType,
          title: titleInp.value.trim(),
          amount,
          date: dateInp.value,
          categoryId: txType === 'settlement' ? null : catSelect.value,
          paymentMethodId: document.getElementById('tx-pm').value,
          paidById: paidBySel.value,
          toMemberId: txType === 'settlement' ? toMemberSel.value : null,
          splitMode: txType === 'expense' ? splitMode : null,
          splitValues: cleanSplitValues,
          participants: cleanParticipants,
          notes: document.getElementById('tx-notes').value.trim(),
          receipt: receiptData
        };

        if (existing) {
          Equilibra.Store.updateTransaction(existing.id, payload);
          toast('Movimiento actualizado');
        } else {
          Equilibra.Store.addTransaction(payload);
          toast(txType === 'settlement' ? 'Liquidación registrada' : 'Movimiento registrado');
        }
        this.closeModal();
      });

      syncTypeUI();
      setTimeout(() => amountInp.focus(), 60);
    },

    /* ---------- Category Modal ---------- */
    openCategoryModal(catId) {
      const state = Equilibra.Store.getState();
      const existing = catId ? state.categories.find((c) => c.id === catId) : null;
      let selIcon = existing?.icon || '🏷️';
      let selColor = existing?.color || PALETTE[0];

      this.openModal(`
        <div class="modal-header">
          <h2 class="modal-title">${existing ? 'Editar categoría' : 'Nueva categoría'}</h2>
          <button type="button" class="modal-close" data-action="close-modal">✕</button>
        </div>
        <form id="cat-form" class="modal-body">
          <div class="form-group">
            <label class="form-label" for="cat-name">Nombre</label>
            <input id="cat-name" class="input" required placeholder="Ej. Educación, Gimnasio..." value="${escapeHTML(existing?.name || '')}" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="cat-type">Tipo</label>
              <select id="cat-type" class="select">
                <option value="expense" ${(existing?.type || 'expense') === 'expense' ? 'selected' : ''}>Gasto</option>
                <option value="income" ${existing?.type === 'income' ? 'selected' : ''}>Ingreso</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="cat-budget">Límite mensual</label>
              <input id="cat-budget" type="number" min="0" step="50" class="input num" value="${Number(existing?.budget || 0)}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Icono</label>
            <div style="display:flex; flex-wrap:wrap; gap:6px;" id="cat-emoji-picker">
              ${EMOJI_CATS.map((em) => `<button type="button" class="pill-btn ${em === selIcon ? 'is-active' : ''}" data-emoji="${em}" style="font-size:17px; padding:5px 9px;">${em}</button>`).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Color</label>
            <div style="display:flex; flex-wrap:wrap; gap:8px;" id="cat-color-picker">
              ${PALETTE.map((col) => `<button type="button" data-color="${col}" style="width:28px; height:28px; border-radius:50%; background:${col}; border:3px solid ${col === selColor ? 'var(--text-primary)' : 'transparent'};"></button>`).join('')}
            </div>
          </div>
        </form>
        <div class="modal-footer">
          <span></span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" form="cat-form" class="btn btn-primary">Guardar</button>
          </div>
        </div>
      `);

      document.querySelectorAll('#cat-emoji-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selIcon = b.dataset.emoji;
          document.querySelectorAll('#cat-emoji-picker button').forEach((x) => x.classList.toggle('is-active', x === b));
        });
      });
      document.querySelectorAll('#cat-color-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selColor = b.dataset.color;
          document.querySelectorAll('#cat-color-picker button').forEach((x) => {
            x.style.borderColor = x === b ? 'var(--text-primary)' : 'transparent';
          });
        });
      });

      document.getElementById('cat-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: document.getElementById('cat-name').value.trim(),
          type: document.getElementById('cat-type').value,
          budget: Math.max(0, Number(document.getElementById('cat-budget').value) || 0),
          icon: selIcon,
          color: selColor
        };
        if (existing) Equilibra.Store.updateCategory(existing.id, payload);
        else Equilibra.Store.addCategory(payload);
        this.closeModal();
        toast(existing ? 'Categoría actualizada' : 'Categoría creada');
      });
    },

    /* ---------- Member Modal ---------- */
    openMemberModal(memberId) {
      const state = Equilibra.Store.getState();
      const existing = memberId ? state.members.find((m) => m.id === memberId) : null;
      let selAvatar = existing?.avatar || '🧑‍💻';
      let selColor = existing?.color || PALETTE[state.members.length % PALETTE.length];

      this.openModal(`
        <div class="modal-header">
          <h2 class="modal-title">${existing ? 'Editar miembro' : 'Agregar miembro'}</h2>
          <button type="button" class="modal-close" data-action="close-modal">✕</button>
        </div>
        <form id="mem-form" class="modal-body">
          <div class="form-group">
            <label class="form-label" for="mem-name">Nombre</label>
            <input id="mem-name" class="input" required placeholder="Ej. Laura, Carlos..." value="${escapeHTML(existing?.name || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Avatar</label>
            <div style="display:flex; flex-wrap:wrap; gap:6px;" id="mem-avatar-picker">
              ${EMOJI_AVATARS.map((em) => `<button type="button" class="pill-btn ${em === selAvatar ? 'is-active' : ''}" data-emoji="${em}" style="font-size:18px; padding:5px 9px;">${em}</button>`).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Color</label>
            <div style="display:flex; flex-wrap:wrap; gap:8px;" id="mem-color-picker">
              ${PALETTE.map((col) => `<button type="button" data-color="${col}" style="width:28px; height:28px; border-radius:50%; background:${col}; border:3px solid ${col === selColor ? 'var(--text-primary)' : 'transparent'};"></button>`).join('')}
            </div>
          </div>
        </form>
        <div class="modal-footer">
          <span></span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" form="mem-form" class="btn btn-primary">Guardar</button>
          </div>
        </div>
      `);

      document.querySelectorAll('#mem-avatar-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selAvatar = b.dataset.emoji;
          document.querySelectorAll('#mem-avatar-picker button').forEach((x) => x.classList.toggle('is-active', x === b));
        });
      });
      document.querySelectorAll('#mem-color-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selColor = b.dataset.color;
          document.querySelectorAll('#mem-color-picker button').forEach((x) => {
            x.style.borderColor = x === b ? 'var(--text-primary)' : 'transparent';
          });
        });
      });

      document.getElementById('mem-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: document.getElementById('mem-name').value.trim(),
          avatar: selAvatar,
          color: selColor
        };
        if (existing) Equilibra.Store.updateMember(existing.id, payload);
        else Equilibra.Store.addMember(payload);
        this.closeModal();
        toast(existing ? 'Miembro actualizado' : 'Miembro agregado');
      });
    },

    /* ---------- Payment Method Modal ---------- */
    openPaymentMethodModal(pmId) {
      const state = Equilibra.Store.getState();
      const existing = pmId ? state.paymentMethods.find((p) => p.id === pmId) : null;
      const icons = ['💳', '💎', '🏦', '💵', '🔁', '📱', '🪙'];
      let selIcon = existing?.icon || '💳';
      let selColor = existing?.color || '#0EA5E9';

      this.openModal(`
        <div class="modal-header">
          <h2 class="modal-title">${existing ? 'Editar método de pago' : 'Nuevo método de pago'}</h2>
          <button type="button" class="modal-close" data-action="close-modal">✕</button>
        </div>
        <form id="pm-form" class="modal-body">
          <div class="form-group">
            <label class="form-label" for="pm-name">Nombre</label>
            <input id="pm-name" class="input" required placeholder="Ej. Visa BBVA, Efectivo casa..." value="${escapeHTML(existing?.name || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Icono</label>
            <div style="display:flex; flex-wrap:wrap; gap:6px;" id="pm-icon-picker">
              ${icons.map((em) => `<button type="button" class="pill-btn ${em === selIcon ? 'is-active' : ''}" data-emoji="${em}" style="font-size:18px; padding:5px 10px;">${em}</button>`).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Color</label>
            <div style="display:flex; flex-wrap:wrap; gap:8px;" id="pm-color-picker">
              ${PALETTE.map((col) => `<button type="button" data-color="${col}" style="width:28px; height:28px; border-radius:50%; background:${col}; border:3px solid ${col === selColor ? 'var(--text-primary)' : 'transparent'};"></button>`).join('')}
            </div>
          </div>
        </form>
        <div class="modal-footer">
          <span></span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" form="pm-form" class="btn btn-primary">Guardar</button>
          </div>
        </div>
      `);

      document.querySelectorAll('#pm-icon-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selIcon = b.dataset.emoji;
          document.querySelectorAll('#pm-icon-picker button').forEach((x) => x.classList.toggle('is-active', x === b));
        });
      });
      document.querySelectorAll('#pm-color-picker button').forEach((b) => {
        b.addEventListener('click', () => {
          selColor = b.dataset.color;
          document.querySelectorAll('#pm-color-picker button').forEach((x) => {
            x.style.borderColor = x === b ? 'var(--text-primary)' : 'transparent';
          });
        });
      });

      document.getElementById('pm-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: document.getElementById('pm-name').value.trim(),
          icon: selIcon,
          color: selColor,
          kind: 'custom'
        };
        if (existing) Equilibra.Store.updatePaymentMethod(existing.id, payload);
        else Equilibra.Store.addPaymentMethod(payload);
        this.closeModal();
        toast(existing ? 'Método actualizado' : 'Método creado');
      });
    },

    /* ---------- Recurring Modal ---------- */
    openRecurringModal(recId) {
      const state = Equilibra.Store.getState();
      const existing = recId ? state.recurring.find((r) => r.id === recId) : null;
      const expCats = state.categories.filter((c) => c.type === 'expense');

      this.openModal(`
        <div class="modal-header">
          <h2 class="modal-title">${existing ? 'Editar recurrente' : 'Nuevo gasto recurrente'}</h2>
          <button type="button" class="modal-close" data-action="close-modal">✕</button>
        </div>
        <form id="rec-form" class="modal-body">
          <div class="form-group">
            <label class="form-label" for="rec-title">Concepto</label>
            <input id="rec-title" class="input" required placeholder="Ej. Renta, Internet, Gimnasio..." value="${escapeHTML(existing?.title || '')}" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="rec-amount">Monto</label>
              <input id="rec-amount" type="number" step="0.01" min="0.01" required class="input num" value="${existing?.amount || ''}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="rec-day">Día de cada mes</label>
              <input id="rec-day" type="number" min="1" max="31" required class="input num" value="${existing?.dayOfMonth || 1}" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="rec-cat">Categoría</label>
              <select id="rec-cat" class="select">
                ${expCats.map((c) => `<option value="${escapeHTML(c.id)}" ${existing?.categoryId === c.id ? 'selected' : ''}>${escapeHTML(c.icon)} ${escapeHTML(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="rec-paidby">Pagado por</label>
              <select id="rec-paidby" class="select">
                ${state.members.map((m) => `<option value="${escapeHTML(m.id)}" ${existing?.paidById === m.id ? 'selected' : ''}>${escapeHTML(m.avatar)} ${escapeHTML(m.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="rec-pm">Método de pago</label>
              <select id="rec-pm" class="select">
                ${state.paymentMethods.map((p) => `<option value="${escapeHTML(p.id)}" ${existing?.paymentMethodId === p.id ? 'selected' : ''}>${escapeHTML(p.icon)} ${escapeHTML(p.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="rec-split">División</label>
              <select id="rec-split" class="select">
                <option value="equal" ${(existing?.splitMode || 'equal') === 'equal' ? 'selected' : ''}>50 / 50 (Equitativo)</option>
                <option value="personal" ${existing?.splitMode === 'personal' ? 'selected' : ''}>Personal (100% titular)</option>
              </select>
            </div>
          </div>
        </form>
        <div class="modal-footer">
          ${existing ? `<button type="button" class="btn btn-danger" id="btn-delete-rec">Eliminar</button>` : '<span></span>'}
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" form="rec-form" class="btn btn-primary">Guardar</button>
          </div>
        </div>
      `);

      const delBtn = document.getElementById('btn-delete-rec');
      if (delBtn && existing) {
        delBtn.addEventListener('click', () => {
          Equilibra.Store.deleteRecurring(existing.id);
          this.closeModal();
          toast('Plantilla recurrente eliminada');
        });
      }

      document.getElementById('rec-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const splitMode = document.getElementById('rec-split').value;
        const paidById = document.getElementById('rec-paidby').value;
        const payload = {
          type: 'expense',
          title: document.getElementById('rec-title').value.trim(),
          amount: Number(document.getElementById('rec-amount').value),
          dayOfMonth: Math.min(31, Math.max(1, Number(document.getElementById('rec-day').value) || 1)),
          frequency: 'monthly',
          categoryId: document.getElementById('rec-cat').value,
          paymentMethodId: document.getElementById('rec-pm').value,
          paidById,
          splitMode,
          splitValues: splitMode === 'personal' ? { ownerId: paidById } : {},
          participants: splitMode === 'personal' ? [paidById] : state.members.map((m) => m.id)
        };
        if (existing) Equilibra.Store.updateRecurring(existing.id, payload);
        else Equilibra.Store.addRecurring(payload);
        this.closeModal();
        toast(existing ? 'Recurrente actualizado' : 'Recurrente creado');
      });
    },

    toast,
    formatMonthLabel
  };

  Equilibra.UI = UI;
})(window);
