(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  const appCtx = {
    currentView: 'resumen',
    currentYM: Equilibra.Store.getYearMonth(new Date()),
    deferredInstallPrompt: null
  };

  Equilibra.newMovementDate = () => {
    const now = new Date();
    return appCtx.currentYM === Equilibra.Store.getYearMonth(now)
      ? Equilibra.Store.toISODate(now)
      : Equilibra.Store.safeDateInMonth(appCtx.currentYM, 1);
  };

  const SIDEBAR_STORAGE_KEY = 'equilibra_sidebar_collapsed';

  function closeTabletDrawer() {
    const shell = document.getElementById('app-shell');
    if (shell) shell.classList.remove('is-drawer-open');
  }

  function toggleSidebar() {
    const shell = document.getElementById('app-shell');
    if (!shell) return;
    if (window.innerWidth >= 1024) {
      const collapsed = shell.classList.toggle('is-sidebar-collapsed');
      try { localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0'); } catch (_) {}
    } else {
      shell.classList.toggle('is-drawer-open');
    }
  }

  function navigateTo(viewName) {
    if (!['resumen', 'movimientos', 'presupuesto', 'analisis', 'ajustes'].includes(viewName)) return;
    appCtx.currentView = viewName;

    document.querySelectorAll('.view-panel').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `view-${viewName}`);
    });
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('sidebar-link') || btn.classList.contains('nav-item')) {
        btn.classList.toggle('is-active', btn.dataset.nav === viewName);
      }
    });

    closeTabletDrawer();
    Equilibra.UI.renderAll(appCtx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAction(action, target) {
    const state = Equilibra.Store.getState();

    switch (action) {
      case 'toggle-sidebar':
        toggleSidebar();
        break;

      case 'close-sidebar':
        closeTabletDrawer();
        break;

      case 'prev-month':
        appCtx.currentYM = Equilibra.Store.shiftYearMonth(appCtx.currentYM, -1);
        Equilibra.UI.renderAll(appCtx);
        break;

      case 'next-month':
        appCtx.currentYM = Equilibra.Store.shiftYearMonth(appCtx.currentYM, 1);
        Equilibra.UI.renderAll(appCtx);
        break;

      case 'today-month':
        appCtx.currentYM = Equilibra.Store.getYearMonth(new Date());
        Equilibra.UI.renderAll(appCtx);
        Equilibra.UI.toast('Mostrando el mes actual');
        break;

      case 'toggle-theme': {
        const nextTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
        Equilibra.Store.updateSettings({ theme: nextTheme });
        break;
      }

      case 'set-balance-scope': {
        const scope = target.dataset.scope;
        if (scope === 'month' || scope === 'all') {
          Equilibra.Store.updateSettings({ balanceScope: scope });
        }
        break;
      }

      case 'open-new-tx': {
        const defaultDate = Equilibra.newMovementDate();
        Equilibra.UI.openTransactionModal({
          presetType: target.dataset.presetType || 'expense',
          defaultDate
        });
        break;
      }

      case 'edit-profile': window.Groups.editProfile(); break;
      case 'view-group': window.Groups.detail(target.dataset.id); break;
      case 'edit-tx':
        Equilibra.UI.openTransactionModal({ txId: target.dataset.id });
        break;

      case 'quick-settle': {
        const todayYM = Equilibra.Store.getYearMonth(new Date());
        const defaultDate = appCtx.currentYM === todayYM
          ? Equilibra.Store.toISODate(new Date())
          : Equilibra.Store.safeDateInMonth(appCtx.currentYM, 28);
        Equilibra.UI.openTransactionModal({
          presetType: 'settlement',
          presetFrom: target.dataset.from,
          presetTo: target.dataset.to,
          presetAmount: target.dataset.amount,
          presetTitle: 'Liquidación de saldo',
          defaultDate
        });
        break;
      }

      case 'close-modal':
        Equilibra.UI.closeModal();
        break;

      case 'save-global-budget': {
        const inp = document.getElementById('global-budget-input');
        const val = Math.max(0, Number(inp?.value) || 0);
        Equilibra.Store.updateSettings({ monthlyBudget: val });
        Equilibra.UI.toast('Presupuesto mensual actualizado');
        break;
      }

      case 'open-category-modal':
        Equilibra.UI.openCategoryModal(null);
        break;

      case 'edit-category':
        Equilibra.UI.openCategoryModal(target.dataset.id);
        break;

      case 'delete-category':
        if (confirm('¿Eliminar esta categoría? Sus movimientos pasarán a "Otros".')) {
          Equilibra.Store.deleteCategory(target.dataset.id);
          Equilibra.UI.toast('Categoría eliminada');
        }
        break;

      case 'open-member-modal':
        Equilibra.UI.openMemberModal(null);
        break;

      case 'edit-member':
        Equilibra.UI.openMemberModal(target.dataset.id);
        break;

      case 'delete-member': {
        const res = Equilibra.Store.deleteMember(target.dataset.id);
        if (res === 'in-use') {
          Equilibra.UI.toast('No se puede eliminar: este miembro tiene movimientos registrados');
        } else if (res === true) {
          Equilibra.UI.toast('Miembro eliminado');
        }
        break;
      }

      case 'open-pm-modal':
        Equilibra.UI.openPaymentMethodModal(null);
        break;

      case 'edit-pm':
        Equilibra.UI.openPaymentMethodModal(target.dataset.id);
        break;

      case 'delete-pm':
        if (Equilibra.Store.deletePaymentMethod(target.dataset.id)) {
          Equilibra.UI.toast('Método de pago eliminado');
        }
        break;

      case 'open-recurring-modal':
        Equilibra.UI.openRecurringModal(null);
        break;

      case 'edit-recurring':
        Equilibra.UI.openRecurringModal(target.dataset.id);
        break;

      case 'toggle-recurring': {
        const rec = state.recurring.find((r) => r.id === target.dataset.id);
        if (rec) {
          Equilibra.Store.updateRecurring(rec.id, { active: !rec.active });
          Equilibra.UI.toast(rec.active ? 'Recurrente pausado' : 'Recurrente activado');
        }
        break;
      }

      case 'trigger-recurring':
        Equilibra.Store.triggerRecurringNow(target.dataset.id, appCtx.currentYM);
        Equilibra.UI.toast('Movimiento recurrente aplicado al mes');
        break;

      case 'save-general-settings': {
        const name = (document.getElementById('set-household-name')?.value || '').trim() || 'Nuestro Hogar';
        const currency = document.getElementById('set-currency')?.value || 'MXN';
        const theme = document.getElementById('set-theme')?.value || 'light';
        Equilibra.Store.updateSettings({ householdName: name, currency, theme });
        Equilibra.UI.toast('Preferencias guardadas');
        break;
      }

      case 'export-csv-month': {
        const count = Equilibra.Export.exportCSV(state, appCtx.currentYM);
        Equilibra.UI.toast(`CSV exportado (${count} movimientos)`);
        break;
      }

      case 'export-csv-all': {
        const count = Equilibra.Export.exportCSV(state, null);
        Equilibra.UI.toast(`Historial exportado (${count} movimientos)`);
        break;
      }

      case 'export-json':
        Equilibra.Export.exportJSON(state);
        Equilibra.UI.toast('Respaldo JSON descargado');
        break;

      case 'share-expenses': if (window.Groups) window.Groups.panel(); else Equilibra.UI.toast('Abre la app desde el servidor local.'); break;
      case 'copy-summary': {
        const text = Equilibra.Export.buildWhatsAppSummary(
          state,
          appCtx.currentYM,
          Equilibra.UI.formatMonthLabel(appCtx.currentYM)
        );
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text)
            .then(() => Equilibra.UI.toast('Resumen copiado al portapapeles'))
            .catch(() => fallbackCopy(text));
        } else {
          fallbackCopy(text);
        }
        break;
      }

      case 'reset-empty':
        if (confirm("¿Restablecer tus datos personales? Los grupos pendientes se conservan. Los liquidados se ocultan solo para ti.")) {
          window.Groups.reset().catch(error => Equilibra.UI.toast(error.message));

        }
        break;

      case 'reset-demo':
        if (confirm('¿Cargar datos de demostración? Esto reemplazará los datos actuales.')) {
          Equilibra.Store.resetToDemo();
          Equilibra.UI.toast('Datos de demostración restaurados');
        }
        break;
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      Equilibra.UI.toast('Resumen copiado al portapapeles');
    } catch (_) {
      Equilibra.UI.toast('No se pudo copiar automáticamente');
    }
    document.body.removeChild(ta);
  }

  function initPWA() {
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('ServiceWorker no registrado:', err);
      });
    }

    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      appCtx.deferredInstallPrompt = e;
      if (installBtn) installBtn.style.display = 'inline-flex';
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!appCtx.deferredInstallPrompt) return;
        appCtx.deferredInstallPrompt.prompt();
        await appCtx.deferredInstallPrompt.userChoice;
        appCtx.deferredInstallPrompt = null;
        installBtn.style.display = 'none';
      });
    }
  }

  function bootstrap() {
    const { autoCount } = Equilibra.Store.init();

    // Restore desktop sidebar collapsed state if previously set
    try {
      if (localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') {
        const shell = document.getElementById('app-shell');
        if (shell) shell.classList.add('is-sidebar-collapsed');
      }
    } catch (_) {}

    document.addEventListener('shared-ledger-change',()=>Equilibra.UI.renderAll(appCtx));
    // Reactive re-rendering
    Equilibra.Store.subscribe(() => {
      Equilibra.UI.renderAll(appCtx);
    });

    // Global click delegation
    document.addEventListener('click', (e) => {
      const backdrop = document.getElementById('app-modal');
      if (e.target === backdrop) {
        Equilibra.UI.closeModal();
        return;
      }

      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        navigateTo(navBtn.dataset.nav);
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        handleAction(actionEl.dataset.action, actionEl);
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const modalOpen = document.getElementById('app-modal')?.classList.contains('is-open');
      if (e.key === 'Escape') {
        if (modalOpen) {
          Equilibra.UI.closeModal();
          return;
        }
        closeTabletDrawer();
        return;
      }
      const tag = (e.target.tagName || '').toLowerCase();
      if (!modalOpen && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          Equilibra.UI.openTransactionModal();
        }
      }
    });

    Equilibra.UI.renderAll(appCtx);
    initPWA();

    if (autoCount > 0) {
      Equilibra.UI.toast(`Se generaron ${autoCount} movimiento(s) recurrente(s) del mes`);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
