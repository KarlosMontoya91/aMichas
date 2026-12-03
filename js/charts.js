(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Renders an interactive SVG Donut Chart for category spending.
   */
  function renderDonutChart(container, categoryItems, totalAmount, formatMoney) {
    if (!container) return;
    const active = categoryItems.filter((item) => item.spentCents > 0);

    if (active.length === 0) {
      container.innerHTML = `
        <div class="chart-empty">
          <div class="chart-empty-icon">🍩</div>
          <p>Sin gastos registrados este mes</p>
        </div>
      `;
      return;
    }

    const size = 220;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 82;
    const strokeWidth = 28;
    const circumference = 2 * Math.PI * radius;
    const totalCents = active.reduce((acc, x) => acc + x.spentCents, 0);

    let offset = 0;
    const slices = active.map((item, idx) => {
      const fraction = item.spentCents / totalCents;
      const dashLength = Math.max(2, fraction * circumference - 2);
      const sliceOffset = offset;
      offset += fraction * circumference;
      return {
        idx,
        item,
        dashArray: `${dashLength} ${circumference}`,
        dashOffset: -sliceOffset
      };
    });

    const circlesSVG = slices
      .map(
        (s) => `
        <circle
          class="donut-slice"
          data-idx="${s.idx}"
          cx="${cx}"
          cy="${cy}"
          r="${radius}"
          fill="transparent"
          stroke="${s.item.category.color}"
          stroke-width="${strokeWidth}"
          stroke-dasharray="${s.dashArray}"
          stroke-dashoffset="${s.dashOffset}"
          transform="rotate(-90 ${cx} ${cy})"
        />`
      )
      .join('');

    const legendHTML = active
      .slice(0, 8)
      .map(
        (item, idx) => `
        <button type="button" class="donut-legend-item" data-idx="${idx}">
          <span class="donut-dot" style="background:${item.category.color}"></span>
          <span class="donut-legend-name">${escapeHTML(item.category.icon)} ${escapeHTML(item.category.name)}</span>
          <span class="donut-legend-pct">${item.pctOfTotal}%</span>
          <span class="donut-legend-val">${escapeHTML(formatMoney(item.spent))}</span>
        </button>`
      )
      .join('');

    container.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Distribución de gastos por categoría">
            <circle cx="${cx}" cy="${cy}" r="${radius}" fill="transparent" stroke="var(--border-subtle)" stroke-width="${strokeWidth}"/>
            ${circlesSVG}
          </svg>
          <div class="donut-center">
            <span class="donut-center-label" data-role="center-label">Total gasto</span>
            <strong class="donut-center-value" data-role="center-value">${escapeHTML(formatMoney(totalAmount))}</strong>
            <span class="donut-center-sub" data-role="center-sub">${active.length} categorías</span>
          </div>
        </div>
        <div class="donut-legend">${legendHTML}</div>
      </div>
    `;

    const centerLabel = container.querySelector('[data-role="center-label"]');
    const centerValue = container.querySelector('[data-role="center-value"]');
    const centerSub = container.querySelector('[data-role="center-sub"]');
    const sliceEls = container.querySelectorAll('.donut-slice');
    const legendEls = container.querySelectorAll('.donut-legend-item');

    function highlight(idx) {
      sliceEls.forEach((el) => {
        const match = Number(el.dataset.idx) === idx;
        el.classList.toggle('is-active', match);
        el.classList.toggle('is-dimmed', idx !== null && !match);
      });
      legendEls.forEach((el) => {
        el.classList.toggle('is-active', Number(el.dataset.idx) === idx);
      });
      if (idx === null) {
        centerLabel.textContent = 'Total gasto';
        centerValue.textContent = formatMoney(totalAmount);
        centerSub.textContent = `${active.length} categorías`;
      } else {
        const it = active[idx];
        centerLabel.textContent = `${it.category.icon} ${it.category.name}`;
        centerValue.textContent = formatMoney(it.spent);
        centerSub.textContent = `${it.pctOfTotal}% del total`;
      }
    }

    let pinnedIdx = null;
    const bindTarget = (el) => {
      const idx = Number(el.dataset.idx);
      el.addEventListener('mouseenter', () => {
        if (pinnedIdx === null) highlight(idx);
      });
      el.addEventListener('mouseleave', () => {
        if (pinnedIdx === null) highlight(null);
      });
      el.addEventListener('click', () => {
        pinnedIdx = pinnedIdx === idx ? null : idx;
        highlight(pinnedIdx);
      });
    };

    sliceEls.forEach(bindTarget);
    legendEls.forEach(bindTarget);
  }

  /**
   * Renders a 6-month grouped Income vs Expense bar chart in SVG.
   */
  function renderSixMonthChart(container, history, formatMoney) {
    if (!container) return;
    const maxVal = Math.max(
      100,
      ...history.map((m) => Math.max(m.income, m.expense))
    );
    const hasAnyData = history.some((m) => m.income > 0 || m.expense > 0);

    if (!hasAnyData) {
      container.innerHTML = `
        <div class="chart-empty">
          <div class="chart-empty-icon">📊</div>
          <p>Registra ingresos o gastos para ver la tendencia de 6 meses</p>
        </div>
      `;
      return;
    }

    const width = 560;
    const height = 220;
    const padTop = 16;
    const padBottom = 34;
    const padLeft = 10;
    const padRight = 10;
    const chartH = height - padTop - padBottom;
    const chartW = width - padLeft - padRight;
    const groupW = chartW / history.length;
    const barW = Math.min(24, groupW * 0.28);
    const gap = 5;

    // 4 subtle horizontal gridlines
    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((ratio) => {
        const y = padTop + chartH * (1 - ratio);
        return `<line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="var(--border-subtle)" stroke-dasharray="${ratio === 0 ? '0' : '4 4'}"/>`;
      })
      .join('');

    const groupsSVG = history
      .map((m, i) => {
        const cx = padLeft + groupW * i + groupW / 2;
        const incH = Math.max(m.income > 0 ? 4 : 0, (m.income / maxVal) * chartH);
        const expH = Math.max(m.expense > 0 ? 4 : 0, (m.expense / maxVal) * chartH);
        const incY = padTop + chartH - incH;
        const expY = padTop + chartH - expH;
        const isLast = i === history.length - 1;

        return `
          <g class="bar-group ${isLast ? 'is-current' : ''}" data-idx="${i}">
            <rect class="bar-hit" x="${padLeft + groupW * i}" y="${padTop}" width="${groupW}" height="${chartH + padBottom}" fill="transparent"/>
            <rect class="bar-income" x="${cx - barW - gap / 2}" y="${incY}" width="${barW}" height="${incH}" rx="5"/>
            <rect class="bar-expense" x="${cx + gap / 2}" y="${expY}" width="${barW}" height="${expH}" rx="5"/>
            <text x="${cx}" y="${height - 10}" text-anchor="middle" class="bar-label ${isLast ? 'is-current' : ''}">${escapeHTML(m.label)}</text>
          </g>
        `;
      })
      .join('');

    const last = history[history.length - 1];

    container.innerHTML = `
      <div class="bar-chart-header">
        <div class="bar-legend">
          <span><i class="legend-swatch swatch-income"></i>Ingresos</span>
          <span><i class="legend-swatch swatch-expense"></i>Gastos</span>
        </div>
        <div class="bar-readout" data-role="bar-readout">
          <strong>${escapeHTML(last.fullLabel)}</strong>:
          <span class="text-income">${escapeHTML(formatMoney(last.income, { compact: true }))}</span> /
          <span class="text-expense">${escapeHTML(formatMoney(last.expense, { compact: true }))}</span>
        </div>
      </div>
      <svg viewBox="0 0 ${width} ${height}" class="bar-svg" role="img" aria-label="Comparativa de ingresos y gastos de los últimos 6 meses">
        ${gridLines}
        ${groupsSVG}
      </svg>
    `;

    const readout = container.querySelector('[data-role="bar-readout"]');
    const groups = container.querySelectorAll('.bar-group');

    const updateReadout = (idx) => {
      const m = history[idx];
      const savingsClass = m.savings >= 0 ? 'text-income' : 'text-expense';
      readout.innerHTML = `
        <strong>${escapeHTML(m.fullLabel)}</strong> ·
        Ing: <span class="text-income">${escapeHTML(formatMoney(m.income, { compact: true }))}</span> ·
        Gas: <span class="text-expense">${escapeHTML(formatMoney(m.expense, { compact: true }))}</span> ·
        Ahorro: <span class="${savingsClass}">${escapeHTML(formatMoney(m.savings, { compact: true, showPlus: true }))}</span>
      `;
      groups.forEach((g) => g.classList.toggle('is-selected', Number(g.dataset.idx) === idx));
    };

    groups.forEach((g) => {
      const idx = Number(g.dataset.idx);
      g.addEventListener('mouseenter', () => updateReadout(idx));
      g.addEventListener('click', () => updateReadout(idx));
    });
  }

  Equilibra.Charts = {
    renderDonutChart,
    renderSixMonthChart
  };
})(window);
