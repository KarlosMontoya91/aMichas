(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});
  let STORAGE_KEY = 'equilibra_household_v1';

  const CURRENCIES = [
    { code: 'MXN', symbol: '$', label: 'Peso Mexicano (MXN)', locale: 'es-MX' },
    { code: 'USD', symbol: '$', label: 'Dólar Estadounidense (USD)', locale: 'en-US' },
    { code: 'EUR', symbol: '€', label: 'Euro (EUR)', locale: 'es-ES' },
    { code: 'COP', symbol: '$', label: 'Peso Colombiano (COP)', locale: 'es-CO' },
    { code: 'ARS', symbol: '$', label: 'Peso Argentino (ARS)', locale: 'es-AR' },
    { code: 'CLP', symbol: '$', label: 'Peso Chileno (CLP)', locale: 'es-CL' },
    { code: 'PEN', symbol: 'S/', label: 'Sol Peruano (PEN)', locale: 'es-PE' }
  ];

  const DEFAULT_CATEGORIES = [
    { id: 'cat-vivienda', name: 'Vivienda', icon: '🏠', color: '#5B5CE6', type: 'expense', budget: 12000 },
    { id: 'cat-super', name: 'Supermercado', icon: '🛒', color: '#0F9D7A', type: 'expense', budget: 6500 },
    { id: 'cat-servicios', name: 'Servicios', icon: '💡', color: '#F59E0B', type: 'expense', budget: 2500 },
    { id: 'cat-restaurantes', name: 'Restaurantes', icon: '🍽️', color: '#E54D60', type: 'expense', budget: 3200 },
    { id: 'cat-transporte', name: 'Transporte', icon: '🚗', color: '#0EA5E9', type: 'expense', budget: 2400 },
    { id: 'cat-salud', name: 'Salud', icon: '💊', color: '#EC4899', type: 'expense', budget: 1800 },
    { id: 'cat-ocio', name: 'Ocio y Streaming', icon: '🎬', color: '#8B5CF6', type: 'expense', budget: 1500 },
    { id: 'cat-mascotas', name: 'Mascotas', icon: '🐾', color: '#D97706', type: 'expense', budget: 1200 },
    { id: 'cat-compras', name: 'Compras', icon: '🛍️', color: '#14B8A6', type: 'expense', budget: 2500 },
    { id: 'cat-viajes', name: 'Viajes', icon: '✈️', color: '#3B82F6', type: 'expense', budget: 0 },
    { id: 'cat-otros', name: 'Otros gastos', icon: '📦', color: '#64748B', type: 'expense', budget: 1000 },
    // Income categories
    { id: 'inc-salario', name: 'Salario', icon: '💼', color: '#0F9D7A', type: 'income', budget: 0 },
    { id: 'inc-freelance', name: 'Freelance', icon: '💻', color: '#0EA5E9', type: 'income', budget: 0 },
    { id: 'inc-bonos', name: 'Bonos / Extra', icon: '🎁', color: '#8B5CF6', type: 'income', budget: 0 },
    { id: 'inc-inversiones', name: 'Inversiones', icon: '📈', color: '#F59E0B', type: 'income', budget: 0 },
    { id: 'inc-otros', name: 'Otros ingresos', icon: '✨', color: '#64748B', type: 'income', budget: 0 }
  ];

  const DEFAULT_PAYMENT_METHODS = [
    { id: 'pm-debito', name: 'Tarjeta Débito', icon: '💳', color: '#0EA5E9', kind: 'debit' },
    { id: 'pm-credito', name: 'Tarjeta Crédito', icon: '💎', color: '#8B5CF6', kind: 'credit' },
    { id: 'pm-conjunta', name: 'Cuenta Conjunta', icon: '🏦', color: '#0F9D7A', kind: 'bank' },
    { id: 'pm-efectivo', name: 'Efectivo', icon: '💵', color: '#10B981', kind: 'cash' },
    { id: 'pm-transferencia', name: 'Transferencia', icon: '🔁', color: '#F59E0B', kind: 'transfer' }
  ];

  const DEFAULT_MEMBERS = [
    { id: 'mem-1', name: 'Alex', avatar: '🧑‍💻', color: '#0F9D7A' },
    { id: 'mem-2', name: 'Sam', avatar: '👩‍🎨', color: '#5B5CE6' }
  ];

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getYearMonth(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function shiftYearMonth(ym, deltaMonths) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + deltaMonths, 1);
    return getYearMonth(d);
  }

  function safeDateInMonth(ym, day) {
    const [y, m] = ym.split('-').map(Number);
    const maxDay = new Date(y, m, 0).getDate();
    const clamped = Math.min(Math.max(1, day), maxDay);
    return `${ym}-${String(clamped).padStart(2, '0')}`;
  }

  function buildDemoState() {
    const now = new Date();
    const curYM = getYearMonth(now);
    const todayDay = now.getDate();

    const m1 = shiftYearMonth(curYM, -1);
    const m2 = shiftYearMonth(curYM, -2);
    const m3 = shiftYearMonth(curYM, -3);
    const m4 = shiftYearMonth(curYM, -4);
    const m5 = shiftYearMonth(curYM, -5);

    const clampToday = (d) => safeDateInMonth(curYM, Math.min(d, todayDay));

    const transactions = [
      // Current month incomes
      {
        id: 'tx-demo-1',
        type: 'income',
        title: 'Nómina mensual Alex',
        amount: 24500,
        date: clampToday(1),
        categoryId: 'inc-salario',
        paymentMethodId: 'pm-transferencia',
        paidById: 'mem-1',
        notes: 'Depósito quincenal/mensual',
        receipt: null
      },
      {
        id: 'tx-demo-2',
        type: 'income',
        title: 'Nómina mensual Sam',
        amount: 19800,
        date: clampToday(1),
        categoryId: 'inc-salario',
        paymentMethodId: 'pm-transferencia',
        paidById: 'mem-2',
        notes: 'Pago empresa',
        receipt: null
      },
      // Current month expenses
      {
        id: 'tx-demo-3',
        type: 'expense',
        title: 'Renta del departamento',
        amount: 11500,
        date: clampToday(1),
        categoryId: 'cat-vivienda',
        paymentMethodId: 'pm-transferencia',
        paidById: 'mem-1',
        splitMode: 'percentage',
        splitValues: { 'mem-1': 55, 'mem-2': 45 },
        participants: ['mem-1', 'mem-2'],
        notes: 'División acordada 55% / 45%',
        receipt: null,
        recurringId: 'rec-renta'
      },
      {
        id: 'tx-demo-4',
        type: 'expense',
        title: 'Despensa semanal',
        amount: 2380,
        date: clampToday(2),
        categoryId: 'cat-super',
        paymentMethodId: 'pm-debito',
        paidById: 'mem-2',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Frutas, verduras y artículos de limpieza',
        receipt: null
      },
      {
        id: 'tx-demo-5',
        type: 'expense',
        title: 'Internet fibra óptica',
        amount: 699,
        date: clampToday(2),
        categoryId: 'cat-servicios',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-1',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Factura mensual automática',
        receipt: null,
        recurringId: 'rec-internet'
      },
      {
        id: 'tx-demo-6',
        type: 'expense',
        title: 'Cena sushi viernes',
        amount: 1140,
        date: clampToday(3),
        categoryId: 'cat-restaurantes',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-2',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Celebración de semana',
        receipt: null
      },
      {
        id: 'tx-demo-7',
        type: 'expense',
        title: 'Gasolina y estacionamiento',
        amount: 920,
        date: clampToday(3),
        categoryId: 'cat-transporte',
        paymentMethodId: 'pm-debito',
        paidById: 'mem-1',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Tanque lleno',
        receipt: null
      },
      {
        id: 'tx-demo-8',
        type: 'expense',
        title: 'Croquetas y veterinario Luna',
        amount: 860,
        date: clampToday(3),
        categoryId: 'cat-mascotas',
        paymentMethodId: 'pm-debito',
        paidById: 'mem-2',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Alimento 7kg',
        receipt: null
      },
      {
        id: 'tx-demo-9',
        type: 'expense',
        title: 'Suscripción streaming familiar',
        amount: 349,
        date: clampToday(2),
        categoryId: 'cat-ocio',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-1',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        notes: 'Plan compartido',
        receipt: null,
        recurringId: 'rec-streaming'
      },
      {
        id: 'tx-demo-10',
        type: 'expense',
        title: 'Audífonos personales Alex',
        amount: 1290,
        date: clampToday(2),
        categoryId: 'cat-compras',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-1',
        splitMode: 'personal',
        splitValues: { ownerId: 'mem-1' },
        participants: ['mem-1'],
        notes: 'Gasto personal, no se divide',
        receipt: null
      }
    ];

    // Historical months for rich 6-month analytics charts
    const historySpecs = [
      { ym: m1, inc1: 24500, inc2: 19800, renta: 11500, superm: 5850, serv: 2150, rest: 2890, trans: 2100, salud: 950, ocio: 1240, compras: 1850 },
      { ym: m2, inc1: 24500, inc2: 21200, renta: 11500, superm: 6120, serv: 1980, rest: 3150, trans: 1850, salud: 640, ocio: 980, compras: 2200 },
      { ym: m3, inc1: 23800, inc2: 19800, renta: 11500, superm: 5400, serv: 2320, rest: 2400, trans: 2250, salud: 1450, ocio: 1350, compras: 1600 },
      { ym: m4, inc1: 23800, inc2: 19500, renta: 11500, superm: 5980, serv: 2050, rest: 2780, trans: 1920, salud: 420, ocio: 1120, compras: 2950 },
      { ym: m5, inc1: 23800, inc2: 19500, renta: 11500, superm: 5620, serv: 1890, rest: 2300, trans: 1740, salud: 880, ocio: 890, compras: 1400 }
    ];

    historySpecs.forEach((h, idx) => {
      const p = `hist-${idx}`;
      transactions.push(
        { id: `${p}-i1`, type: 'income', title: 'Nómina Alex', amount: h.inc1, date: safeDateInMonth(h.ym, 1), categoryId: 'inc-salario', paymentMethodId: 'pm-transferencia', paidById: 'mem-1', notes: '', receipt: null },
        { id: `${p}-i2`, type: 'income', title: 'Nómina Sam', amount: h.inc2, date: safeDateInMonth(h.ym, 1), categoryId: 'inc-salario', paymentMethodId: 'pm-transferencia', paidById: 'mem-2', notes: '', receipt: null },
        { id: `${p}-e1`, type: 'expense', title: 'Renta del departamento', amount: h.renta, date: safeDateInMonth(h.ym, 2), categoryId: 'cat-vivienda', paymentMethodId: 'pm-transferencia', paidById: 'mem-1', splitMode: 'percentage', splitValues: { 'mem-1': 55, 'mem-2': 45 }, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e2`, type: 'expense', title: 'Supermercado del mes', amount: h.superm, date: safeDateInMonth(h.ym, 8), categoryId: 'cat-super', paymentMethodId: 'pm-debito', paidById: 'mem-2', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e3`, type: 'expense', title: 'Luz, agua e internet', amount: h.serv, date: safeDateInMonth(h.ym, 12), categoryId: 'cat-servicios', paymentMethodId: 'pm-credito', paidById: 'mem-1', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e4`, type: 'expense', title: 'Salidas y restaurantes', amount: h.rest, date: safeDateInMonth(h.ym, 16), categoryId: 'cat-restaurantes', paymentMethodId: 'pm-credito', paidById: 'mem-2', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e5`, type: 'expense', title: 'Gasolina y movilidad', amount: h.trans, date: safeDateInMonth(h.ym, 19), categoryId: 'cat-transporte', paymentMethodId: 'pm-debito', paidById: 'mem-1', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e6`, type: 'expense', title: 'Farmacia y consultas', amount: h.salud, date: safeDateInMonth(h.ym, 21), categoryId: 'cat-salud', paymentMethodId: 'pm-debito', paidById: 'mem-2', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e7`, type: 'expense', title: 'Cine y plataformas', amount: h.ocio, date: safeDateInMonth(h.ym, 24), categoryId: 'cat-ocio', paymentMethodId: 'pm-credito', paidById: 'mem-1', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        { id: `${p}-e8`, type: 'expense', title: 'Compras del hogar', amount: h.compras, date: safeDateInMonth(h.ym, 26), categoryId: 'cat-compras', paymentMethodId: 'pm-credito', paidById: 'mem-2', splitMode: 'equal', splitValues: {}, participants: ['mem-1', 'mem-2'], notes: '', receipt: null },
        // Balanced settlement at month end so historical debts stay clean
        { id: `${p}-s1`, type: 'settlement', title: 'Ajuste de cierre mensual', amount: 3000, date: safeDateInMonth(h.ym, 28), paidById: 'mem-2', toMemberId: 'mem-1', paymentMethodId: 'pm-transferencia', notes: 'Liquidación mensual', receipt: null }
      );
    });

    const recurring = [
      {
        id: 'rec-renta',
        type: 'expense',
        title: 'Renta del departamento',
        amount: 11500,
        categoryId: 'cat-vivienda',
        paymentMethodId: 'pm-transferencia',
        paidById: 'mem-1',
        splitMode: 'percentage',
        splitValues: { 'mem-1': 55, 'mem-2': 45 },
        participants: ['mem-1', 'mem-2'],
        frequency: 'monthly',
        dayOfMonth: 1,
        active: true,
        lastGeneratedYM: curYM
      },
      {
        id: 'rec-internet',
        type: 'expense',
        title: 'Internet fibra óptica',
        amount: 699,
        categoryId: 'cat-servicios',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-1',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        frequency: 'monthly',
        dayOfMonth: 2,
        active: true,
        lastGeneratedYM: curYM
      },
      {
        id: 'rec-streaming',
        type: 'expense',
        title: 'Suscripción streaming familiar',
        amount: 349,
        categoryId: 'cat-ocio',
        paymentMethodId: 'pm-credito',
        paidById: 'mem-1',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        frequency: 'monthly',
        dayOfMonth: 2,
        active: true,
        lastGeneratedYM: curYM
      },
      {
        id: 'rec-luz',
        type: 'expense',
        title: 'Recibo de electricidad',
        amount: 950,
        categoryId: 'cat-servicios',
        paymentMethodId: 'pm-conjunta',
        paidById: 'mem-2',
        splitMode: 'equal',
        splitValues: {},
        participants: ['mem-1', 'mem-2'],
        frequency: 'monthly',
        dayOfMonth: 15,
        active: true,
        lastGeneratedYM: m1
      }
    ];

    return {
      version: 1,
      settings: {
        householdName: 'Nuestro Hogar',
        currency: 'MXN',
        monthlyBudget: 32000,
        theme: 'light',
        balanceScope: 'month' // 'month' | 'all'
      },
      members: JSON.parse(JSON.stringify(DEFAULT_MEMBERS)),
      categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
      paymentMethods: JSON.parse(JSON.stringify(DEFAULT_PAYMENT_METHODS)),
      transactions,
      recurring
    };
  }

  function buildEmptyState() {
    return {
      version: 1,
      settings: {
        householdName: 'Nuestro Hogar',
        currency: 'MXN',
        monthlyBudget: 0,
        theme: 'light',
        balanceScope: 'month'
      },
      members: [{id:'mem-1', name:'Yo', avatar:'🙂', color:'#0F9D7A'}],
      categories: DEFAULT_CATEGORIES.map(c => ({...c,budget:0})),
      paymentMethods: JSON.parse(JSON.stringify(DEFAULT_PAYMENT_METHODS)),
      transactions: [],
      recurring: []
    };
  }

  let state = null;
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.members) && Array.isArray(parsed.transactions)) {
          // Only discard a byte-for-byte match to the original sample household.
          state = parsed.transactions.some(t => t.id === 'tx-demo-1') &&
            JSON.stringify(parsed) === JSON.stringify(buildDemoState()) ? buildEmptyState() : parsed;
          if (state !== parsed) saveState(false);
          ensureSchemaIntegrity();
          return state;
        }
      }
    } catch (err) {
      console.warn('Error cargando estado local, usando demo:', err);
    }
    state = buildEmptyState();
    saveState(false);
    return state;
  }

  function ensureSchemaIntegrity() {
    state.settings = Object.assign(
      { householdName: 'Nuestro Hogar', currency: 'MXN', monthlyBudget: 30000, theme: 'light', balanceScope: 'month' },
      state.settings || {}
    );
    if (!Array.isArray(state.members) || state.members.length === 0) {
      state.members = JSON.parse(JSON.stringify(DEFAULT_MEMBERS));
    }
    if (!Array.isArray(state.categories) || state.categories.length === 0) {
      state.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
    }
    if (!Array.isArray(state.paymentMethods) || state.paymentMethods.length === 0) {
      state.paymentMethods = JSON.parse(JSON.stringify(DEFAULT_PAYMENT_METHODS));
    }
    if (!Array.isArray(state.transactions)) state.transactions = [];
    if (!Array.isArray(state.recurring)) state.recurring = [];
  }

  function saveState(notify = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('No se pudo guardar en localStorage:', err);
    }
    if (notify) {
      listeners.forEach((fn) => {
        try { fn(state); } catch (e) { console.error(e); }
      });
    }
  }

  function processDueRecurring() {
    const now = new Date();
    const curYM = getYearMonth(now);
    const todayDay = now.getDate();
    let generated = 0;

    state.recurring.forEach((rec) => {
      if (!rec.active) return;
      if (rec.frequency === 'monthly') {
        if (rec.lastGeneratedYM !== curYM && todayDay >= (rec.dayOfMonth || 1)) {
          const txDate = safeDateInMonth(curYM, rec.dayOfMonth || 1);
          const alreadyExists = state.transactions.some(
            (t) => t.recurringId === rec.id && t.date && t.date.startsWith(curYM)
          );
          if (!alreadyExists) {
            state.transactions.unshift({
              id: uid('tx'),
              type: rec.type || 'expense',
              title: rec.title,
              amount: Number(rec.amount),
              date: txDate,
              categoryId: rec.categoryId,
              paymentMethodId: rec.paymentMethodId,
              paidById: rec.paidById,
              splitMode: rec.splitMode || 'equal',
              splitValues: rec.splitValues ? JSON.parse(JSON.stringify(rec.splitValues)) : {},
              participants: Array.isArray(rec.participants) ? [...rec.participants] : state.members.map((m) => m.id),
              notes: 'Generado automáticamente (Recurrente)',
              receipt: null,
              recurringId: rec.id
            });
            generated++;
          }
          rec.lastGeneratedYM = curYM;
        }
      }
    });

    if (generated > 0) {
      saveState(true);
    }
    return generated;
  }

  function getCurrencyConfig(code) {
    return CURRENCIES.find((c) => c.code === (code || (state && state.settings.currency))) || CURRENCIES[0];
  }

  function formatMoney(amount, options = {}) {
    const cfg = getCurrencyConfig(options.currency);
    const num = Number(amount) || 0;
    const abs = Math.abs(num);
    const showDecimals = options.compact ? false : (cfg.code !== 'CLP' && cfg.code !== 'COP');
    let formatted;
    try {
      formatted = new Intl.NumberFormat(cfg.locale, {
        minimumFractionDigits: showDecimals ? 2 : 0,
        maximumFractionDigits: showDecimals ? 2 : 0
      }).format(abs);
    } catch (_) {
      formatted = abs.toFixed(showDecimals ? 2 : 0);
    }
    const sign = num < 0 ? '-' : (options.showPlus && num > 0 ? '+' : '');
    return cfg.code === 'EUR' ? `${sign}${formatted} ${cfg.symbol}` : `${sign}${cfg.symbol}${formatted}`;
  }

  Equilibra.Store = {
    CURRENCIES,
    uid,
    toISODate,
    getYearMonth,
    shiftYearMonth,
    safeDateInMonth,
    formatMoney,
    getCurrencyConfig,

    init() {
      loadState();
      const autoCount = processDueRecurring();
      return { state, autoCount };
    },

    switchAccount(uid) {
      STORAGE_KEY = uid ? 'amichas.personal.' + uid : 'equilibra_household_v1';
      loadState();
      saveState(true);
    },
    getState() {
      if (!state) loadState();
      return state;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    updateSettings(patch) {
      state.settings = Object.assign({}, state.settings, patch);
      saveState(true);
    },

    // Transactions
    addTransaction(tx) {
      const item = Object.assign({ id: uid('tx') }, tx);
      state.transactions.unshift(item);
      saveState(true);
      return item;
    },

    updateTransaction(id, patch) {
      const idx = state.transactions.findIndex((t) => t.id === id);
      if (idx === -1) return null;
      state.transactions[idx] = Object.assign({}, state.transactions[idx], patch);
      saveState(true);
      return state.transactions[idx];
    },

    deleteTransaction(id) {
      const prevLen = state.transactions.length;
      state.transactions = state.transactions.filter((t) => t.id !== id);
      if (state.transactions.length !== prevLen) saveState(true);
    },

    // Categories
    addCategory(cat) {
      const item = Object.assign({ id: uid('cat'), budget: 0, type: 'expense' }, cat);
      state.categories.push(item);
      saveState(true);
      return item;
    },

    updateCategory(id, patch) {
      const idx = state.categories.findIndex((c) => c.id === id);
      if (idx === -1) return null;
      state.categories[idx] = Object.assign({}, state.categories[idx], patch);
      saveState(true);
      return state.categories[idx];
    },

    deleteCategory(id) {
      const fallback = state.categories.find((c) => c.id !== id && c.type === 'expense')?.id || 'cat-otros';
      state.transactions.forEach((t) => {
        if (t.categoryId === id) t.categoryId = fallback;
      });
      state.categories = state.categories.filter((c) => c.id !== id);
      saveState(true);
    },

    // Payment methods
    addPaymentMethod(pm) {
      const item = Object.assign({ id: uid('pm') }, pm);
      state.paymentMethods.push(item);
      saveState(true);
      return item;
    },

    updatePaymentMethod(id, patch) {
      const idx = state.paymentMethods.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      state.paymentMethods[idx] = Object.assign({}, state.paymentMethods[idx], patch);
      saveState(true);
      return state.paymentMethods[idx];
    },

    deletePaymentMethod(id) {
      if (state.paymentMethods.length <= 1) return false;
      const fallback = state.paymentMethods.find((p) => p.id !== id).id;
      state.transactions.forEach((t) => {
        if (t.paymentMethodId === id) t.paymentMethodId = fallback;
      });
      state.paymentMethods = state.paymentMethods.filter((p) => p.id !== id);
      saveState(true);
      return true;
    },

    // Members
    addMember(member) {
      const item = Object.assign({ id: uid('mem') }, member);
      state.members.push(item);
      saveState(true);
      return item;
    },

    updateMember(id, patch) {
      const idx = state.members.findIndex((m) => m.id === id);
      if (idx === -1) return null;
      state.members[idx] = Object.assign({}, state.members[idx], patch);
      saveState(true);
      return state.members[idx];
    },

    deleteMember(id) {
      if (state.members.length <= 1) return false;
      const isUsed = state.transactions.some(
        (t) => t.paidById === id || t.toMemberId === id || (Array.isArray(t.participants) && t.participants.includes(id))
      );
      if (isUsed) return 'in-use';
      state.members = state.members.filter((m) => m.id !== id);
      saveState(true);
      return true;
    },

    // Recurring
    addRecurring(rec) {
      const item = Object.assign({ id: uid('rec'), active: true, lastGeneratedYM: null }, rec);
      state.recurring.push(item);
      saveState(true);
      return item;
    },

    updateRecurring(id, patch) {
      const idx = state.recurring.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      state.recurring[idx] = Object.assign({}, state.recurring[idx], patch);
      saveState(true);
      return state.recurring[idx];
    },

    deleteRecurring(id) {
      state.recurring = state.recurring.filter((r) => r.id !== id);
      saveState(true);
    },

    triggerRecurringNow(id, targetYM) {
      const rec = state.recurring.find((r) => r.id === id);
      if (!rec) return null;
      const ym = targetYM || getYearMonth(new Date());
      const tx = this.addTransaction({
        type: rec.type || 'expense',
        title: rec.title,
        amount: Number(rec.amount),
        date: safeDateInMonth(ym, rec.dayOfMonth || new Date().getDate()),
        categoryId: rec.categoryId,
        paymentMethodId: rec.paymentMethodId,
        paidById: rec.paidById,
        splitMode: rec.splitMode || 'equal',
        splitValues: rec.splitValues ? JSON.parse(JSON.stringify(rec.splitValues)) : {},
        participants: Array.isArray(rec.participants) ? [...rec.participants] : state.members.map((m) => m.id),
        notes: 'Registrado desde plantilla recurrente',
        receipt: null,
        recurringId: rec.id
      });
      rec.lastGeneratedYM = ym;
      saveState(true);
      return tx;
    },

    importFullState(newState) {
      if (!newState || !Array.isArray(newState.members) || !Array.isArray(newState.transactions)) {
        throw new Error('Formato de archivo de respaldo inválido.');
      }
      state = newState;
      ensureSchemaIntegrity();
      saveState(true);
    },

    resetToEmpty() {
      const theme = state?.settings?.theme || 'light';
      const currency = state?.settings?.currency || 'MXN';
      state = buildEmptyState();
      state.settings.theme = theme;
      state.settings.currency = currency;
      saveState(true);
    },

    resetToDemo() {
      const theme = state?.settings?.theme || 'light';
      const currency = state?.settings?.currency || 'MXN';
      state = buildDemoState();
      state.settings.theme = theme;
      state.settings.currency = currency;
      saveState(true);
    }
  };
})(window);
