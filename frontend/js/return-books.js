/* ==========================================================================
   Smart Library Management System — Book Return Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'return-books',
    title: 'Book Return Management',
    subtitle: 'Process returned books, restore stock quantities, and compute overdue days'
  });
  if (!session) return;

  const searchInput = document.getElementById('return-search');
  const statusFilter = document.getElementById('return-status-filter');
  const returnDateInput = document.getElementById('return-date-input');
  const rateSubtitle = document.getElementById('return-rate-subtitle');
  const tableBody = document.getElementById('returns-table-body');

  returnDateInput.value = api.todayIso();

  let cachedIssues = [];
  let currentRate = 10;

  function calcOverdueForDate(dueDate, selectedReturnDate) {
    const a = new Date(`${selectedReturnDate}T00:00:00`);
    const b = new Date(`${dueDate}T00:00:00`);
    return Math.max(0, Math.floor((a - b) / (1000 * 60 * 60 * 24)));
  }

  async function loadAndRender() {
    try {
      const [{ issues }, fineData] = await Promise.all([
        api.getIssues({ search: searchInput.value.trim() }),
        api.getFines()
      ]);

      cachedIssues = issues;
      currentRate = fineData.finePerDay;
      rateSubtitle.textContent = `Configured overdue fine rate: ₹${currentRate} per overdue day`;

      const filterVal = statusFilter.value;
      const selectedDate = returnDateInput.value || api.todayIso();

      const rows = issues.filter((item) => {
        if (filterVal === 'All') return true;
        if (filterVal === 'Issued') return item.status === 'Issued';
        if (filterVal === 'Returned') return item.status === 'Returned';
        if (filterVal === 'Overdue') return item.status === 'Issued' && calcOverdueForDate(item.dueDate, selectedDate) > 0;
        return true;
      });

      if (!rows.length) {
        tableBody.innerHTML = '<tr><td colspan="9" class="empty-state"><strong>No matching circulation records</strong>Adjust the status filter or search query.</td></tr>';
        return;
      }

      tableBody.innerHTML = rows
        .map((item) => {
          const overdue = item.status === 'Issued'
            ? calcOverdueForDate(item.dueDate, selectedDate)
            : item.overdueDays;

          const overdueBadge = overdue > 0
            ? `<span class="badge badge-danger">${overdue} day(s) (₹${overdue * currentRate})</span>`
            : '<span class="badge badge-success">0 days</span>';

          const statusBadge = item.status === 'Returned'
            ? '<span class="badge badge-success">Returned</span>'
            : overdue > 0
              ? '<span class="badge badge-danger">Overdue</span>'
              : '<span class="badge badge-info">Issued</span>';

          const actionCell = item.status === 'Issued'
            ? `<button type="button" class="btn btn-success btn-sm" data-return-issue="${item.id}">Mark Returned</button>`
            : '<span class="text-muted" style="font-size: 0.78rem;">Completed</span>';

          return `
            <tr>
              <td class="font-mono">#${item.id}</td>
              <td>
                <strong>${escapeHtml(item.studentName)}</strong>
                <div style="font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(item.studentRegNo)}</div>
              </td>
              <td>${escapeHtml(item.bookName)}</td>
              <td>${escapeHtml(item.issueDate)}</td>
              <td>${escapeHtml(item.dueDate)}</td>
              <td>${escapeHtml(item.returnDate || '—')}</td>
              <td>${overdueBadge}</td>
              <td>${statusBadge}</td>
              <td>${actionCell}</td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading Returns', message: err.message });
    }
  }

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-return-issue]');
    if (!btn) return;

    const issueId = Number(btn.dataset.returnIssue);
    const issue = cachedIssues.find((i) => i.id === issueId);
    if (!issue) return;

    const returnDate = returnDateInput.value || api.todayIso();
    const overdueDays = calcOverdueForDate(issue.dueDate, returnDate);
    const fineText = overdueDays > 0
      ? ` Overdue by ${overdueDays} day(s) — a ₹${overdueDays * currentRate} pending fine will be recorded.`
      : ' Returned on time with no fine.';

    const ok = await ui.confirmDialog({
      title: 'Confirm Book Return',
      message: `Return "${issue.bookName}" from ${issue.studentName} on ${returnDate}?${fineText}`,
      confirmText: 'Confirm Return',
      cancelText: 'Cancel',
      variant: 'primary'
    });

    if (!ok) return;

    try {
      const result = await api.returnBook(issueId, returnDate);
      ui.showToast({
        type: 'success',
        title: 'Book Returned',
        message: result.overdueDays > 0
          ? `Returned with ${result.overdueDays} overdue day(s) and ₹${result.fineAmount} fine logged.`
          : 'Book returned and available quantity incremented.'
      });
      await loadAndRender();
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Return Failed', message: err.message });
    }
  });

  searchInput.addEventListener('input', loadAndRender);
  statusFilter.addEventListener('change', loadAndRender);
  returnDateInput.addEventListener('change', loadAndRender);

  loadAndRender();
})();
