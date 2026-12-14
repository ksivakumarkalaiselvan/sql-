/* ==========================================================================
   Smart Library Management System — Reports Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'reports',
    title: 'Operational Reports',
    subtitle: 'Analyze catalog inventory, student borrowing, circulation status, and fine collection'
  });
  if (!session) return;

  const REPORT_CONFIG = {
    'total-books': {
      title: 'Total Books Report',
      subtitle: 'Complete book inventory with stock breakdown',
      columns: ['Book ID', 'ISBN', 'Book Name', 'Author', 'Category', 'Publisher', 'Total Qty', 'Available Qty'],
      mapRow: (b) => [`#${b.id}`, b.isbn, b.name, b.author, b.category, b.publisher, b.totalQuantity, b.availableQuantity]
    },
    'student-borrowing': {
      title: 'Student Borrowing Report',
      subtitle: 'Borrowing summary and pending fines per student',
      columns: ['Student ID', 'Name', 'Register No.', 'Department', 'Total Borrowed', 'Active Loans', 'Returned', 'Pending Fine'],
      mapRow: (s) => [`#${s.id}`, s.name, s.registerNumber, s.department, s.totalBorrowed, s.activeLoans, s.returnedLoans, `₹${s.pendingFine}`]
    },
    'issued-books': {
      title: 'Issued Books Report',
      subtitle: 'All books currently checked out to students',
      columns: ['Issue ID', 'Student', 'Register No.', 'Book', 'Issue Date', 'Due Date', 'Status'],
      mapRow: (i) => [`#${i.id}`, i.studentName, i.studentRegNo, i.bookName, i.issueDate, i.dueDate, i.isOverdue ? `Overdue (${i.overdueDays}d)` : 'Issued']
    },
    'returned-books': {
      title: 'Returned Books Report',
      subtitle: 'Completed book return transactions',
      columns: ['Issue ID', 'Student', 'Register No.', 'Book', 'Issue Date', 'Due Date', 'Return Date', 'Overdue Days'],
      mapRow: (i) => [`#${i.id}`, i.studentName, i.studentRegNo, i.bookName, i.issueDate, i.dueDate, i.returnDate, i.overdueDays]
    },
    'overdue-books': {
      title: 'Overdue Books Report',
      subtitle: 'Active loans past due date with accrued fine estimates',
      columns: ['Issue ID', 'Student', 'Register No.', 'Book', 'Due Date', 'Overdue Days', 'Estimated Fine'],
      mapRow: (i) => [`#${i.id}`, i.studentName, i.studentRegNo, i.bookName, i.dueDate, i.overdueDays, `₹${i.estimatedFine}`]
    },
    'fine-collection': {
      title: 'Fine Collection Report',
      subtitle: 'Pending and collected overdue fine records',
      columns: ['Fine ID', 'Student', 'Book', 'Overdue Days', 'Amount', 'Status', 'Paid Date', 'Method'],
      mapRow: (f) => [`#${f.id}`, f.studentName, f.bookName, f.overdueDays, `₹${f.amount}`, f.status, f.paidDate || '—', f.paymentMethod || '—']
    }
  };

  let activeReport = 'total-books';
  let currentExportRows = [];
  let currentColumns = [];

  const tabsContainer = document.getElementById('report-tabs');
  const titleEl = document.getElementById('report-title');
  const subtitleEl = document.getElementById('report-subtitle');
  const countBadge = document.getElementById('report-count-badge');
  const theadEl = document.getElementById('report-thead');
  const tbodyEl = document.getElementById('report-tbody');

  async function renderReport(reportKey) {
    activeReport = reportKey;
    const cfg = REPORT_CONFIG[reportKey];

    tabsContainer.querySelectorAll('[data-report]').forEach((btn) => {
      const isActive = btn.dataset.report === reportKey;
      btn.className = `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`;
    });

    titleEl.textContent = cfg.title;
    subtitleEl.textContent = cfg.subtitle;

    try {
      const { records } = await api.getReport(reportKey);
      countBadge.textContent = `${records.length} record(s)`;

      currentColumns = cfg.columns;
      currentExportRows = records.map(cfg.mapRow);

      theadEl.innerHTML = `<tr>${cfg.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>`;

      if (!currentExportRows.length) {
        tbodyEl.innerHTML = `<tr><td colspan="${cfg.columns.length}" class="empty-state"><strong>No records available</strong>There is currently no data for this report.</td></tr>`;
        return;
      }

      tbodyEl.innerHTML = currentExportRows
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
        .join('');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading Report', message: err.message });
    }
  }

  tabsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-report]');
    if (btn) renderReport(btn.dataset.report);
  });

  document.getElementById('export-csv-btn').addEventListener('click', () => {
    if (!currentExportRows.length) {
      ui.showToast({ type: 'warning', title: 'Nothing to Export', message: 'Current report has no rows.' });
      return;
    }

    const csvEscape = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csvLines = [
      currentColumns.map(csvEscape).join(','),
      ...currentExportRows.map((row) => row.map(csvEscape).join(','))
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeReport}-report.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    ui.showToast({ type: 'success', title: 'CSV Exported', message: `Downloaded ${activeReport}-report.csv` });
  });

  document.getElementById('print-report-btn').addEventListener('click', () => {
    window.print();
  });

  renderReport('total-books');
})();
