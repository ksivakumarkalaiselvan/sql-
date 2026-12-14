/* ==========================================================================
   Smart Library Management System — Fine Management Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'fines',
    title: 'Fine Management',
    subtitle: 'Configure daily overdue penalties, collect pending fines, and review payment history'
  });
  if (!session) return;

  const summaryEl = document.getElementById('fine-summary-cards');
  const rateForm = document.getElementById('fine-rate-form');
  const rateInput = document.getElementById('fine-rate-input');
  const statusFilter = document.getElementById('fine-status-filter');
  const tableBody = document.getElementById('fines-table-body');

  const payModal = document.getElementById('pay-fine-modal');
  const payForm = document.getElementById('pay-fine-form');
  const payFineIdInput = document.getElementById('pay-fine-id');
  const paySummaryEl = document.getElementById('pay-fine-summary');
  const payMethodSelect = document.getElementById('pay-method');

  let cachedFines = [];

  async function loadAndRender() {
    try {
      const data = await api.getFines({ status: statusFilter.value });
      cachedFines = data.fines;
      rateInput.value = data.finePerDay;

      summaryEl.innerHTML = `
        <article class="stat-card">
          <div class="stat-info">
            <span class="stat-label">Pending Fines</span>
            <h3 class="stat-value">₹${data.summary.pendingTotal}</h3>
            <p class="stat-meta">${data.summary.pendingCount} pending record(s)</p>
          </div>
          <div class="stat-icon rose">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22">
              <circle cx="12" cy="12" r="9"/>
              <path d="M9 8h6"/><path d="M9 12h6"/><path d="M11 12l4 5"/><path d="M12 8a3 3 0 0 1 0 4"/>
            </svg>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-info">
            <span class="stat-label">Collected Fines</span>
            <h3 class="stat-value">₹${data.summary.collectedTotal}</h3>
            <p class="stat-meta">${data.summary.paidCount} settled payment(s)</p>
          </div>
          <div class="stat-icon emerald">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-info">
            <span class="stat-label">Daily Overdue Rate</span>
            <h3 class="stat-value">₹${data.finePerDay}/day</h3>
            <p class="stat-meta">Applied automatically to overdue loans</p>
          </div>
          <div class="stat-icon indigo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </div>
        </article>
      `;

      if (!data.fines.length) {
        tableBody.innerHTML = '<tr><td colspan="8" class="empty-state"><strong>No fine records match this filter</strong>Pending or paid overdue fines will appear here.</td></tr>';
        return;
      }

      tableBody.innerHTML = data.fines
        .map((f) => {
          const badge = f.status === 'Paid'
            ? '<span class="badge badge-success">Paid</span>'
            : '<span class="badge badge-danger">Pending</span>';

          const paymentInfo = f.status === 'Paid'
            ? `${escapeHtml(f.paidDate)} (${escapeHtml(f.paymentMethod)})`
            : 'Unpaid';

          const actionCell = f.status === 'Pending'
            ? `<button type="button" class="btn btn-primary btn-sm" data-pay-fine="${f.id}">Record Payment</button>`
            : '<span class="text-muted" style="font-size: 0.78rem;">Settled</span>';

          return `
            <tr>
              <td class="font-mono">#${f.id}</td>
              <td>
                <strong>${escapeHtml(f.studentName)}</strong>
                <div style="font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(f.studentRegNo)}</div>
              </td>
              <td>${escapeHtml(f.bookName)}</td>
              <td>${f.overdueDays} day(s) @ ₹${f.ratePerDay}</td>
              <td><strong>₹${f.amount}</strong></td>
              <td>${badge}</td>
              <td>${paymentInfo}</td>
              <td>${actionCell}</td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading Fines', message: err.message });
    }
  }

  rateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const result = await api.updateFineRate(Number(rateInput.value));
      ui.showToast({
        type: 'success',
        title: 'Fine Rate Updated',
        message: `Overdue fine set to ₹${result.finePerDay} per day.`
      });
      await loadAndRender();
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Update Failed', message: err.message });
    }
  });

  tableBody.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pay-fine]');
    if (!btn) return;
    const fine = cachedFines.find((f) => f.id === Number(btn.dataset.payFine));
    if (!fine) return;

    payFineIdInput.value = fine.id;
    paySummaryEl.textContent = `Collect ₹${fine.amount} from ${fine.studentName} for "${fine.bookName}" (${fine.overdueDays} overdue days).`;
    payModal.classList.add('open');
  });

  document.querySelectorAll('[data-close-pay-modal]').forEach((btn) => {
    btn.addEventListener('click', () => payModal.classList.remove('open'));
  });
  payModal.addEventListener('click', (e) => {
    if (e.target === payModal) payModal.classList.remove('open');
  });

  payForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.payFine(payFineIdInput.value, payMethodSelect.value);
      payModal.classList.remove('open');
      ui.showToast({
        type: 'success',
        title: 'Payment Recorded',
        message: 'Fine marked as paid and added to payment history.'
      });
      await loadAndRender();
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Payment Error', message: err.message });
    }
  });

  statusFilter.addEventListener('change', loadAndRender);
  loadAndRender();
})();
