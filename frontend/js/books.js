/* ==========================================================================
   Smart Library Management System — Book Management Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'books',
    title: 'Book Management',
    subtitle: 'Add, update, search, filter by category, and monitor stock availability'
  });
  if (!session) return;

  const searchInput = document.getElementById('book-search');
  const categoryFilter = document.getElementById('category-filter');
  const tableBody = document.getElementById('books-table-body');
  const countLabel = document.getElementById('books-count-label');

  const modal = document.getElementById('book-modal');
  const modalTitle = document.getElementById('book-modal-title');
  const form = document.getElementById('book-form');
  const idField = document.getElementById('book-id');
  const isbnField = document.getElementById('book-isbn');
  const nameField = document.getElementById('book-name');
  const authorField = document.getElementById('book-author');
  const categoryField = document.getElementById('book-category');
  const publisherField = document.getElementById('book-publisher');
  const totalField = document.getElementById('book-total');
  const availableField = document.getElementById('book-available');

  let cachedBooks = [];

  function populateCategories(allBooks) {
    const current = categoryFilter.value;
    const categories = [...new Set(allBooks.map((b) => b.category))].sort();
    categoryFilter.innerHTML = '<option value="">All Categories</option>' +
      categories.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');
    if (categories.includes(current)) {
      categoryFilter.value = current;
    }
  }

  async function loadAndRender() {
    try {
      const [{ books: allBooks }, { books: filtered }] = await Promise.all([
        api.getBooks(),
        api.getBooks({ search: searchInput.value.trim(), category: categoryFilter.value })
      ]);

      cachedBooks = allBooks;
      populateCategories(allBooks);
      countLabel.textContent = `Showing ${filtered.length} of ${allBooks.length} books`;

      if (!filtered.length) {
        tableBody.innerHTML = '<tr><td colspan="9" class="empty-state"><strong>No matching books found</strong>Try clearing your search or category filter.</td></tr>';
        return;
      }

      tableBody.innerHTML = filtered
        .map((book) => {
          const availBadge = book.availableQuantity === 0
            ? '<span class="badge badge-danger">Out of Stock (0)</span>'
            : book.availableQuantity <= 2
              ? `<span class="badge badge-warning">${book.availableQuantity} left</span>`
              : `<span class="badge badge-success">${book.availableQuantity} available</span>`;

          return `
            <tr>
              <td class="font-mono">#${book.id}</td>
              <td class="font-mono">${escapeHtml(book.isbn)}</td>
              <td><strong>${escapeHtml(book.name)}</strong></td>
              <td>${escapeHtml(book.author)}</td>
              <td><span class="badge badge-neutral">${escapeHtml(book.category)}</span></td>
              <td>${escapeHtml(book.publisher)}</td>
              <td>${book.totalQuantity}</td>
              <td>${availBadge}</td>
              <td>
                <div class="table-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-book="${book.id}">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" data-delete-book="${book.id}">Delete</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading Books', message: err.message });
    }
  }

  function openModal(book = null) {
    if (book) {
      modalTitle.textContent = `Edit Book #${book.id}`;
      idField.value = book.id;
      isbnField.value = book.isbn;
      nameField.value = book.name;
      authorField.value = book.author;
      categoryField.value = book.category;
      publisherField.value = book.publisher;
      totalField.value = book.totalQuantity;
      availableField.value = book.availableQuantity;
    } else {
      modalTitle.textContent = 'Add New Book';
      form.reset();
      idField.value = '';
      totalField.value = 1;
      availableField.value = 1;
    }
    modal.classList.add('open');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  document.getElementById('add-book-btn').addEventListener('click', () => openModal());
  document.querySelectorAll('[data-close-book-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  totalField.addEventListener('input', () => {
    if (!idField.value) {
      availableField.value = totalField.value;
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      isbn: isbnField.value,
      name: nameField.value,
      author: authorField.value,
      category: categoryField.value,
      publisher: publisherField.value,
      totalQuantity: Number(totalField.value),
      availableQuantity: Number(availableField.value)
    };

    try {
      if (idField.value) {
        await api.updateBook(idField.value, payload);
        ui.showToast({ type: 'success', title: 'Book Updated', message: `"${payload.name}" was updated.` });
      } else {
        await api.addBook(payload);
        ui.showToast({ type: 'success', title: 'Book Added', message: `"${payload.name}" was added to catalog.` });
      }
      closeModal();
      await loadAndRender();
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Save Failed', message: err.message });
    }
  });

  tableBody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-book]');
    if (editBtn) {
      const book = cachedBooks.find((b) => b.id === Number(editBtn.dataset.editBook));
      if (book) openModal(book);
      return;
    }

    const delBtn = e.target.closest('[data-delete-book]');
    if (delBtn) {
      const bookId = Number(delBtn.dataset.deleteBook);
      const book = cachedBooks.find((b) => b.id === bookId);
      if (!book) return;

      const confirmed = await ui.confirmDialog({
        title: 'Delete Book',
        message: `Are you sure you want to remove "${book.name}" from the library catalog?`,
        confirmText: 'Delete Book',
        cancelText: 'Cancel',
        variant: 'danger'
      });

      if (confirmed) {
        try {
          await api.deleteBook(bookId);
          ui.showToast({ type: 'success', title: 'Book Deleted', message: `"${book.name}" was removed.` });
          await loadAndRender();
        } catch (err) {
          ui.showToast({ type: 'error', title: 'Cannot Delete Book', message: err.message });
        }
      }
    }
  });

  searchInput.addEventListener('input', loadAndRender);
  categoryFilter.addEventListener('change', loadAndRender);

  loadAndRender();
})();
