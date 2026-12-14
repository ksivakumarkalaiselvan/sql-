/* ==========================================================================
   Smart Library Management System — Book Issue Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'issue-books',
    title: 'Book Issue Management',
    subtitle: 'Assign available books to students and maintain borrowing history'
  });
  if (!session) return;

  const studentSelect = document.getElementById('issue-student');
  const bookSelect = document.getElementById('issue-book');
  const availabilityHint = document.getElementById('book-availability-hint');
  const issueDateInput = document.getElementById('issue-date');
  const dueDateInput = document.getElementById('due-date');
  const issueSubmitBtn = document.getElementById('issue-submit-btn');
  const issueForm = document.getElementById('issue-form');
  const searchInput = document.getElementById('issue-search');
  const tableBody = document.getElementById('issues-table-body');

  let cachedBooks = [];

  function setDefaultDates() {
    const today = new Date();
    const due = new Date(today);
    due.setDate(due.getDate() + 14);
    issueDateInput.value = today.toISOString().split('T')[0];
    dueDateInput.value = due.toISOString().split('T')[0];
  }

  async function populateDropdowns() {
    const [{ students }, { books }] = await Promise.all([api.getStudents(), api.getBooks()]);
    cachedBooks = books;

    studentSelect.innerHTML = '<option value="">-- Choose Student --</option>' +
      students
        .map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.registerNumber)})</option>`)
        .join('');

    bookSelect.innerHTML = '<option value="">-- Choose Book --</option>' +
      books
        .map((b) => {
          const stockLabel = b.availableQuantity > 0
            ? `${b.availableQuantity} available`
            : 'UNAVAILABLE (0 left)';
          return `<option value="${b.id}">${escapeHtml(b.name)} — [${stockLabel}]</option>`;
        })
        .join('');

    updateAvailabilityHint();
  }

  function updateAvailabilityHint() {
    const selectedBookId = Number(bookSelect.value);
    if (!selectedBookId) {
      availabilityHint.textContent = 'Select a book to inspect stock availability.';
      availabilityHint.style.color = 'var(--text-muted)';
      issueSubmitBtn.disabled = false;
      return;
    }

    const book = cachedBooks.find((b) => b.id === selectedBookId);
    if (!book) return;

    if (book.availableQuantity <= 0) {
      availabilityHint.textContent = `Unavailable: 0 of ${book.totalQuantity} copies left. Cannot issue this book.`;
      availabilityHint.style.color = 'var(--color-danger)';
      issueSubmitBtn.disabled = true;
    } else {
      availabilityHint.textContent = `In Stock: ${book.availableQuantity} of ${book.totalQuantity} copies available.`;
      availabilityHint.style.color = 'var(--color-success-text)';
      issueSubmitBtn.disabled = false;
    }
  }

  async function renderHistory() {
    const { issues } = await api.getIssues({ search: searchInput.value.trim() });

    if (!issues.length) {
      tableBody.innerHTML = '<tr><td colspan="6" class="empty-state"><strong>No borrowing records found</strong>Issue a book using the form to create a record.</td></tr>';
      return;
    }

    tableBody.innerHTML = issues
      .map((i) => {
        const badge = i.status === 'Returned'
          ? '<span class="badge badge-success">Returned</span>'
          : i.isOverdue
            ? `<span class="badge badge-danger">Overdue (${i.overdueDays}d)</span>`
            : '<span class="badge badge-info">Issued</span>';

        return `
          <tr>
            <td class="font-mono">#${i.id}</td>
            <td>
              <strong>${escapeHtml(i.studentName)}</strong>
              <div style="font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(i.studentRegNo)}</div>
            </td>
            <td>${escapeHtml(i.bookName)}</td>
            <td>${escapeHtml(i.issueDate)}</td>
            <td>${escapeHtml(i.dueDate)}</td>
            <td>${badge}</td>
          </tr>
        `;
      })
      .join('');
  }

  bookSelect.addEventListener('change', updateAvailabilityHint);
  searchInput.addEventListener('input', () => {
    renderHistory().catch((err) => ui.showToast({ type: 'error', title: 'Load Failed', message: err.message }));
  });

  issueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.issueBook({
        studentId: Number(studentSelect.value),
        bookId: Number(bookSelect.value),
        issueDate: issueDateInput.value,
        dueDate: dueDateInput.value
      });
      ui.showToast({
        type: 'success',
        title: 'Book Issued',
        message: 'Borrowing record created and available stock updated.'
      });
      await Promise.all([populateDropdowns(), renderHistory()]);
    } catch (err) {
      ui.showToast({
        type: 'error',
        title: 'Issue Blocked',
        message: err.message
      });
    }
  });

  setDefaultDates();
  Promise.all([populateDropdowns(), renderHistory()]).catch((err) => {
    ui.showToast({ type: 'error', title: 'Error Loading Issue Module', message: err.message });
  });
})();
