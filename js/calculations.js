(function (global) {
  'use strict';

  const Equilibra = (global.Equilibra = global.Equilibra || {});

  function toCents(amount) {
    return Math.round((Number(amount) || 0) * 100);
  }

  function fromCents(cents) {
    return Math.round(cents) / 100;
  }

  /**
   * Computes exact share in cents per memberId for an expense transaction.
   * Guarantees sum(shares) === totalCents.
   */
  function computeExpenseShares(tx, members) {
    const totalCents = toCents(tx.amount);
    const shares = {};
    members.forEach((m) => { shares[m.id] = 0; });

    if (tx.type !== 'expense' || totalCents <= 0) return shares;

    const validIds = new Set(members.map((m) => m.id));
    let participants = Array.isArray(tx.participants)
      ? tx.participants.filter((id) => validIds.has(id))
      : [];
    if (participants.length === 0) {
      participants = members.map((m) => m.id);
    }

    const mode = tx.splitMode || 'equal';

    if (mode === 'personal') {
      const ownerId = (tx.splitValues && validIds.has(tx.splitValues.ownerId))
        ? tx.splitValues.ownerId
        : (validIds.has(tx.paidById) ? tx.paidById : participants[0]);
      shares[ownerId] = totalCents;
      return shares;
    }

    if (mode === 'percentage') {
      const vals = tx.splitValues || {};
      let sumPct = 0;
      participants.forEach((id) => { sumPct += Math.max(0, Number(vals[id]) || 0); });
      if (sumPct <= 0) {
        // Fallback to equal
        return distributeEqual(totalCents, participants, shares);
      }
      let assigned = 0;
      participants.forEach((id, i) => {
        if (i === participants.length - 1) {
          shares[id] = totalCents - assigned;
        } else {
          const pct = Math.max(0, Number(vals[id]) || 0) / sumPct;
          const part = Math.round(totalCents * pct);
          shares[id] = part;
          assigned += part;
        }
      });
      return shares;
    }

    if (mode === 'exact') {
      const vals = tx.splitValues || {};
      let sumExact = 0;
      participants.forEach((id) => {
        const c = Math.max(0, toCents(vals[id]));
        shares[id] = c;
        sumExact += c;
      });
      if (sumExact !== totalCents && participants.length > 0) {
        // Adjust last participant if minor rounding diff exists
        const diff = totalCents - sumExact;
        const lastId = participants[participants.length - 1];
        shares[lastId] = Math.max(0, shares[lastId] + diff);
      }
      return shares;
    }

    // Default: 'equal'
    return distributeEqual(totalCents, participants, shares);
  }

  function distributeEqual(totalCents, participants, shares) {
    const n = participants.length;
    if (n === 0) return shares;
    const base = Math.floor(totalCents / n);
    let remainder = totalCents - base * n;
    participants.forEach((id) => {
      shares[id] = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
    });
    return shares;
  }

  /**
   * Computes balances per member and optimal minimized settlements.
   * netCents > 0 => others owe this member
   * netCents < 0 => this member owes others
   */
  function computeBalances(transactions, members) {
    const byMember = {};
    members.forEach((m) => {
      byMember[m.id] = {
        member: m,
        paidCents: 0,
        shareCents: 0,
        personalCents: 0,
        sharedPaidCents: 0,
        sentSettlementsCents: 0,
        receivedSettlementsCents: 0,
        incomeCents: 0,
        netCents: 0
      };
    });

    transactions.forEach((tx) => {
      const amountCents = toCents(tx.amount);
      if (tx.type === 'income') {
        if (byMember[tx.paidById]) {
          byMember[tx.paidById].incomeCents += amountCents;
        }
        return;
      }

      if (tx.type === 'settlement') {
        if (byMember[tx.paidById]) {
          byMember[tx.paidById].sentSettlementsCents += amountCents;
          byMember[tx.paidById].netCents += amountCents;
        }
        if (byMember[tx.toMemberId]) {
          byMember[tx.toMemberId].receivedSettlementsCents += amountCents;
          byMember[tx.toMemberId].netCents -= amountCents;
        }
        return;
      }

      if (tx.type === 'expense') {
        const shares = computeExpenseShares(tx, members);
        if (byMember[tx.paidById]) {
          byMember[tx.paidById].paidCents += amountCents;
          if (tx.splitMode === 'personal') {
            byMember[tx.paidById].personalCents += amountCents;
          } else {
            byMember[tx.paidById].sharedPaidCents += amountCents;
          }
          byMember[tx.paidById].netCents += amountCents;
        }
        Object.keys(shares).forEach((memberId) => {
          if (byMember[memberId]) {
            byMember[memberId].shareCents += shares[memberId];
            byMember[memberId].netCents -= shares[memberId];
          }
        });
      }
    });

    // Greedy optimal settlement calculation
    const debtors = [];
    const creditors = [];
    Object.values(byMember).forEach((entry) => {
      if (entry.netCents < -1) {
        debtors.push({ id: entry.member.id, amount: -entry.netCents });
      } else if (entry.netCents > 1) {
        creditors.push({ id: entry.member.id, amount: entry.netCents });
      }
    });

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const settlements = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const transfer = Math.min(debtors[i].amount, creditors[j].amount);
      if (transfer > 1) {
        settlements.push({
          fromId: debtors[i].id,
          toId: creditors[j].id,
          amountCents: transfer,
          amount: fromCents(transfer)
        });
      }
      debtors[i].amount -= transfer;
      creditors[j].amount -= transfer;
      if (debtors[i].amount <= 1) i++;
      if (creditors[j].amount <= 1) j++;
    }

    return {
      byMember,
      settlements,
      isSettled: settlements.length === 0
    };
  }

  function filterByMonth(transactions, yearMonth) {
    return transactions.filter((t) => t.date && t.date.startsWith(yearMonth));
  }

  function computeMonthlySummary(state, yearMonth) {
    const monthTxs = filterByMonth(state.transactions, yearMonth);
    const prevYM = Equilibra.Store.shiftYearMonth(yearMonth, -1);
    const prevTxs = filterByMonth(state.transactions, prevYM);

    let expenseCents = 0;
    let sharedExpenseCents = 0;
    let personalExpenseCents = 0;
    let incomeCents = 0;
    const byCategoryCents = {};

    monthTxs.forEach((tx) => {
      const c = toCents(tx.amount);
      if (tx.type === 'expense') {
        expenseCents += c;
        if (tx.splitMode === 'personal') personalExpenseCents += c;
        else sharedExpenseCents += c;
        byCategoryCents[tx.categoryId] = (byCategoryCents[tx.categoryId] || 0) + c;
      } else if (tx.type === 'income') {
        incomeCents += c;
      }
    });

    let prevExpenseCents = 0;
    prevTxs.forEach((tx) => {
      if (tx.type === 'expense') prevExpenseCents += toCents(tx.amount);
    });

    const savingsCents = incomeCents - expenseCents;
    const savingsRate = incomeCents > 0 ? Math.round((savingsCents / incomeCents) * 100) : 0;

    const budgetCents = toCents(state.settings.monthlyBudget);
    const budgetPercent = budgetCents > 0 ? Math.round((expenseCents / budgetCents) * 100) : 0;
    const budgetRemainingCents = budgetCents - expenseCents;

    const momDeltaPercent = prevExpenseCents > 0
      ? Math.round(((expenseCents - prevExpenseCents) / prevExpenseCents) * 100)
      : null;

    // Month progress indicator
    const [y, m] = yearMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const now = new Date();
    const curYM = Equilibra.Store.getYearMonth(now);
    const elapsedDays = curYM === yearMonth ? now.getDate() : (yearMonth < curYM ? daysInMonth : 0);
    const monthProgressPercent = Math.round((elapsedDays / daysInMonth) * 100);

    // Category breakdown
    const expenseCategories = state.categories.filter((c) => c.type === 'expense');
    const categories = expenseCategories.map((cat) => {
      const spentCents = byCategoryCents[cat.id] || 0;
      const limitCents = toCents(cat.budget);
      const pctOfTotal = expenseCents > 0 ? Math.round((spentCents / expenseCents) * 100) : 0;
      const pctOfLimit = limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : null;
      return {
        category: cat,
        spentCents,
        spent: fromCents(spentCents),
        limitCents,
        limit: fromCents(limitCents),
        pctOfTotal,
        pctOfLimit
      };
    }).sort((a, b) => b.spentCents - a.spentCents);

    const balanceTxs = state.settings.balanceScope === 'all' ? state.transactions : monthTxs;
    const balances = computeBalances(balanceTxs, state.members);
    const monthBalances = computeBalances(monthTxs, state.members);

    return {
      yearMonth,
      monthTxs,
      expenseCents,
      expense: fromCents(expenseCents),
      sharedExpense: fromCents(sharedExpenseCents),
      personalExpense: fromCents(personalExpenseCents),
      incomeCents,
      income: fromCents(incomeCents),
      savingsCents,
      savings: fromCents(savingsCents),
      savingsRate,
      budgetCents,
      budget: fromCents(budgetCents),
      budgetPercent,
      budgetRemaining: fromCents(budgetRemainingCents),
      monthProgressPercent,
      prevExpense: fromCents(prevExpenseCents),
      momDeltaPercent,
      categories,
      balances,
      monthBalances
    };
  }

  function computeSixMonthHistory(state, anchorYearMonth) {
    const months = [];
    const shortNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    for (let i = -5; i <= 0; i++) {
      const ym = Equilibra.Store.shiftYearMonth(anchorYearMonth, i);
      const [y, m] = ym.split('-').map(Number);
      const txs = filterByMonth(state.transactions, ym);
      let inc = 0;
      let exp = 0;
      txs.forEach((t) => {
        if (t.type === 'income') inc += toCents(t.amount);
        else if (t.type === 'expense') exp += toCents(t.amount);
      });
      months.push({
        yearMonth: ym,
        label: shortNames[m - 1],
        fullLabel: `${shortNames[m - 1]} ${y}`,
        incomeCents: inc,
        expenseCents: exp,
        savingsCents: inc - exp,
        income: fromCents(inc),
        expense: fromCents(exp),
        savings: fromCents(inc - exp)
      });
    }
    return months;
  }

  function computeIncomeProportionalSplit(state, yearMonth, participantIds) {
    const monthTxs = filterByMonth(state.transactions, yearMonth);
    const incomes = {};
    let total = 0;
    participantIds.forEach((id) => { incomes[id] = 0; });
    monthTxs.forEach((tx) => {
      if (tx.type === 'income' && incomes.hasOwnProperty(tx.paidById)) {
        const c = toCents(tx.amount);
        incomes[tx.paidById] += c;
        total += c;
      }
    });

    const result = {};
    if (total <= 0) {
      const base = Math.floor(100 / participantIds.length);
      let rem = 100 - base * participantIds.length;
      participantIds.forEach((id) => {
        result[id] = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
      });
      return { splits: result, basedOnIncome: false };
    }

    let sum = 0;
    participantIds.forEach((id, idx) => {
      if (idx === participantIds.length - 1) {
        result[id] = Math.max(0, 100 - sum);
      } else {
        const pct = Math.round((incomes[id] / total) * 100);
        result[id] = pct;
        sum += pct;
      }
    });
    return { splits: result, basedOnIncome: true };
  }

  Equilibra.Calc = {
    toCents,
    fromCents,
    computeExpenseShares,
    computeBalances,
    filterByMonth,
    computeMonthlySummary,
    computeSixMonthHistory,
    computeIncomeProportionalSplit
  };
})(window);
