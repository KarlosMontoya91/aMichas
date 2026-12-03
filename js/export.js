(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  function csvCell(value) {
    const str = String(value == null ? '' : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function describeSplit(tx, membersMap) {
    if (tx.type === 'income') return 'Ingreso';
    if (tx.type === 'settlement') {
      const toName = membersMap[tx.toMemberId]?.name || '';
      return `Liquidación a ${toName}`;
    }
    if (tx.splitMode === 'personal') {
      const ownerId = (tx.splitValues && tx.splitValues.ownerId) || tx.paidById;
      return `Personal (${membersMap[ownerId]?.name || ''})`;
    }
    if (tx.splitMode === 'percentage') {
      const vals = tx.splitValues || {};
      const parts = (tx.participants || []).map((id) => `${membersMap[id]?.name || id} ${vals[id] || 0}%`);
      return `Porcentaje (${parts.join(' / ')})`;
    }
    if (tx.splitMode === 'exact') {
      const vals = tx.splitValues || {};
      const parts = (tx.participants || []).map((id) => `${membersMap[id]?.name || id}: ${vals[id] || 0}`);
      return `Montos (${parts.join(' / ')})`;
    }
    return 'Equitativo (50/50)';
  }

  function exportCSV(state, yearMonth) {
    const txs = yearMonth
      ? Equilibra.Calc.filterByMonth(state.transactions, yearMonth)
      : [...state.transactions];

    txs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const membersMap = Object.fromEntries(state.members.map((m) => [m.id, m]));
    const catsMap = Object.fromEntries(state.categories.map((c) => [c.id, c]));
    const pmMap = Object.fromEntries(state.paymentMethods.map((p) => [p.id, p]));

    const headers = [
      'Fecha',
      'Tipo',
      'Concepto',
      'Categoría',
      'Monto',
      'Moneda',
      'Pagado / Recibido por',
      'División',
      'Método de pago',
      'Notas'
    ];

    const typeLabels = {
      expense: 'Gasto',
      income: 'Ingreso',
      settlement: 'Liquidación'
    };

    const rows = txs.map((tx) => [
      tx.date || '',
      typeLabels[tx.type] || tx.type,
      tx.title || '',
      tx.type === 'settlement' ? 'Liquidación' : (catsMap[tx.categoryId]?.name || 'Sin categoría'),
      Number(tx.amount || 0).toFixed(2),
      state.settings.currency,
      membersMap[tx.paidById]?.name || '',
      describeSplit(tx, membersMap),
      pmMap[tx.paymentMethodId]?.name || '',
      tx.notes || ''
    ]);

    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const suffix = yearMonth || 'historico';
    downloadFile(csv, `equilibra-movimientos-${suffix}.csv`, 'text/csv;charset=utf-8;');
    return txs.length;
  }

  function exportJSON(state) {
    const today = Equilibra.Store.toISODate(new Date());
    const content = JSON.stringify(state, null, 2);
    downloadFile(content, `equilibra-respaldo-${today}.json`, 'application/json;charset=utf-8;');
  }

  function importJSONFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          Equilibra.Store.importFullState(parsed);
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsText(file);
    });
  }

  function buildWhatsAppSummary(state, yearMonth, monthTitle) {
    const summary = Equilibra.Calc.computeMonthlySummary(state, yearMonth);
    const fmt = (v, opt) => Equilibra.Store.formatMoney(v, opt);
    const membersMap = Object.fromEntries(state.members.map((m) => [m.id, m]));

    const lines = [
      `📊 *${state.settings.householdName} — Resumen ${monthTitle}*`,
      ``,
      `💰 Ingresos: ${fmt(summary.income)}`,
      `💸 Gastos totales: ${fmt(summary.expense)}`,
      `🏦 Ahorro neto: ${fmt(summary.savings, { showPlus: true })} (${summary.savingsRate}%)`,
      `🎯 Presupuesto: ${summary.budgetPercent}% usado de ${fmt(summary.budget)}`,
      ``
    ];

    lines.push(`⚖️ *Balance entre miembros (${state.settings.balanceScope === 'all' ? 'Acumulado' : 'Mes'}):*`);
    if (summary.balances.isSettled) {
      lines.push(`✅ ¡Todo saldado! Nadie debe nada.`);
    } else {
      summary.balances.settlements.forEach((s) => {
        const from = membersMap[s.fromId]?.name || 'Miembro';
        const to = membersMap[s.toId]?.name || 'Miembro';
        lines.push(`• ${from} debe *${fmt(s.amount)}* a ${to}`);
      });
    }

    const topCats = summary.categories.filter((c) => c.spentCents > 0).slice(0, 5);
    if (topCats.length > 0) {
      lines.push(``);
      lines.push(`🏷️ *Principales categorías:*`);
      topCats.forEach((c) => {
        lines.push(`• ${c.category.icon} ${c.category.name}: ${fmt(c.spent)} (${c.pctOfTotal}%)`);
      });
    }

    return lines.join('\n');
  }

  Equilibra.Export = {
    exportCSV,
    exportJSON,
    importJSONFile,
    buildWhatsAppSummary,
    describeSplit
  };
})(window);
