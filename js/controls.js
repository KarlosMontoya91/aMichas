(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  let activeMenu = null;
  let activeTrigger = null;
  let activeSelect = null;
  let activeWrapper = null;

  function closeOpenDropdown() {
    if (activeMenu) {
      activeMenu.remove();
      activeMenu = null;
    }
    if (activeTrigger) {
      activeTrigger.setAttribute('aria-expanded', 'false');
      activeTrigger.classList.remove('is-open');
      activeTrigger = null;
    }
    if (activeWrapper) {
      activeWrapper.classList.remove('is-open');
      activeWrapper = null;
    }
    activeSelect = null;
  }

  function updateTriggerLabel(select, trigger) {
    const labelEl = trigger.querySelector('.cselect-label');
    if (!labelEl) return;
    const selectedOpt = select.options[select.selectedIndex];
    labelEl.textContent = selectedOpt ? selectedOpt.textContent : 'Seleccionar...';
  }

  function openDropdown(select, wrapper, trigger) {
    const wasSame = activeSelect === select;
    closeOpenDropdown();
    if (wasSame) return;

    const menu = document.createElement('div');
    menu.className = 'cselect-menu';
    menu.setAttribute('role', 'listbox');

    Array.from(select.options).forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cselect-option';
      btn.setAttribute('role', 'option');
      const isSelected = idx === select.selectedIndex;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) btn.classList.add('is-selected');
      btn.dataset.value = opt.value;
      btn.dataset.index = String(idx);

      const textSpan = document.createElement('span');
      textSpan.className = 'cselect-option-text';
      textSpan.textContent = opt.textContent;

      const checkSpan = document.createElement('span');
      checkSpan.className = 'cselect-option-check';
      checkSpan.textContent = isSelected ? '✓' : '';

      btn.appendChild(textSpan);
      btn.appendChild(checkSpan);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (select.selectedIndex !== idx) {
          select.selectedIndex = idx;
          select.value = opt.value;
          updateTriggerLabel(select, trigger);
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        closeOpenDropdown();
        trigger.focus();
      });

      menu.appendChild(btn);
    });

    document.body.appendChild(menu);

    // Smart positioning (fixed portal so modals/cards never clip)
    const rect = trigger.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 170);
    menu.style.width = `${Math.min(menuWidth, window.innerWidth - 20)}px`;

    const menuHeight = Math.min(menu.scrollHeight || 240, 260);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;

    let top = rect.bottom + 6;
    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
      top = Math.max(10, rect.top - menuHeight - 6);
    }

    let left = rect.left;
    if (left + menuWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - menuWidth - 10);
    }

    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;

    activeMenu = menu;
    activeTrigger = trigger;
    activeSelect = select;
    activeWrapper = wrapper;

    trigger.setAttribute('aria-expanded', 'true');
    trigger.classList.add('is-open');
    wrapper.classList.add('is-open');

    // Scroll selected option into view
    const selEl = menu.querySelector('.cselect-option.is-selected');
    if (selEl) selEl.scrollIntoView({ block: 'nearest' });
  }

  function enhanceOne(select) {
    if (!select || select.dataset.cselectEnhanced === '1') return;
    select.dataset.cselectEnhanced = '1';

    const wrapper = document.createElement('div');
    wrapper.className = 'cselect-wrap';
    if (select.classList.contains('select-compact') || select.closest('.filter-pills')) {
      wrapper.classList.add('is-compact');
    }

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (select.getAttribute('aria-label')) {
      trigger.setAttribute('aria-label', select.getAttribute('aria-label'));
    }

    trigger.innerHTML = `
      <span class="cselect-label"></span>
      <span class="cselect-chevron" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </span>
    `;

    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);
    wrapper.appendChild(trigger);
    select.classList.add('cselect-native');
    select.tabIndex = -1;

    updateTriggerLabel(select, trigger);

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      openDropdown(select, wrapper, trigger);
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (activeSelect !== select) {
          openDropdown(select, wrapper, trigger);
        }
        if (activeMenu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const opts = Array.from(activeMenu.querySelectorAll('.cselect-option'));
          const curIdx = select.selectedIndex;
          const nextIdx = e.key === 'ArrowDown'
            ? Math.min(opts.length - 1, curIdx + 1)
            : Math.max(0, curIdx - 1);
          if (opts[nextIdx]) {
            select.selectedIndex = nextIdx;
            updateTriggerLabel(select, trigger);
            select.dispatchEvent(new Event('change', { bubbles: true }));
            opts.forEach((o, i) => {
              o.classList.toggle('is-selected', i === nextIdx);
              o.setAttribute('aria-selected', i === nextIdx ? 'true' : 'false');
              const chk = o.querySelector('.cselect-option-check');
              if (chk) chk.textContent = i === nextIdx ? '✓' : '';
            });
            opts[nextIdx].scrollIntoView({ block: 'nearest' });
          }
        }
      }
    });

    // Keep label synced when underlying select changes programmatically or via options rebuild
    select.addEventListener('change', () => updateTriggerLabel(select, trigger));

    const observer = new MutationObserver(() => {
      updateTriggerLabel(select, trigger);
    });
    observer.observe(select, { childList: true, subtree: true, attributes: true });

    select._cselectRefresh = () => updateTriggerLabel(select, trigger);
  }

  function enhanceSelects(root) {
    const scope = root || document;
    scope.querySelectorAll('select.select').forEach(enhanceOne);
  }

  function refreshSelect(select) {
    if (!select) return;
    if (select._cselectRefresh) select._cselectRefresh();
    else enhanceOne(select);
  }

  // Global close handlers
  document.addEventListener('click', (e) => {
    if (!activeMenu) return;
    if (activeMenu.contains(e.target) || (activeWrapper && activeWrapper.contains(e.target))) return;
    closeOpenDropdown();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeMenu) {
      e.stopImmediatePropagation();
      const t = activeTrigger;
      closeOpenDropdown();
      if (t) t.focus();
    }
  }, true);

  window.addEventListener('resize', closeOpenDropdown);
  window.addEventListener('scroll', (e) => {
    if (activeMenu && (e.target === activeMenu || activeMenu.contains(e.target))) return;
    closeOpenDropdown();
  }, true);

  Equilibra.Controls = {
    enhanceSelects,
    refreshSelect,
    closeOpenDropdown
  };
})(window);
