/* ==========================================================================
   Smart Library Management System — Student Management Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'students',
    title: 'Student Management',
    subtitle: 'Register students, update member profiles, and inspect borrowing history'
  });
  if (!session) return;

  const searchInput = document.getElementById('student-search');
  const tableBody = document.getElementById('students-table-body');
  const countLabel = document.getElementById('students-count-label');

  const modal = document.getElementById('student-modal');
  const modalTitle = document.getElementById('student-modal-title');
  const form = document.getElementById('student-form');
  const idField = document.getElementById('student-id');
  const nameField = document.getElementById('student-name');
  const regField = document.getElementById('student-reg');
  const deptField = document.getElementById('student-department');
  const yearField = document.getElementById('student-year');
  const emailField = document.getElementById('student-email');
  const phoneField = document.getElementById('student-phone');

  const historyModal = document.getElementById('history-modal');
  const historyMeta = document.getElementById('history-student-meta');
  const historyBody = document.getElementById('history-table-body');

  let cachedStudents = [];

  async function loadAndRender() {
    try {
      const [{ students: allStudents }, { students: filtered }] = await Promise.all([
        api.getStudents(),
        api.getStudents({ search: searchInput.value.trim() })
      ]);

      cachedStudents = allStudents;
      countLabel.textContent = `Showing ${filtered.length} of ${allStudents.length} students`;

      if (!filtered.length) {
        tableBody.innerHTML = '<tr><td colspan="8" class="empty-state"><strong>No matching students found</strong>Try another search term or register a new student.</td></tr>';
        return;
      }

      tableBody.innerHTML = filtered
        .map((s) => `
          <tr>
            <td class="font-mono">#${s.id}</td>
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td class="font-mono">${escapeHtml(s.registerNumber)}</td>
            <td>${escapeHtml(s.department)}</td>
            <td><span class="badge badge-neutral">${escapeHtml(s.year)}</span></td>
            <td>${escapeHtml(s.email)}</td>
            <td>${escapeHtml(s.phone)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-history-student="${s.id}">History</button>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-student="${s.id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-delete-student="${s.id}">Delete</button>
              </div>
            </td>
          </tr>
        `)
        .join('');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading Students', message: err.message });
    }
  }

  function openStudentModal(student = null) {
    if (student) {
      modalTitle.textContent = `Edit Student #${student.id}`;
      idField.value = student.id;
      nameField.value = student.name;
      regField.value = student.registerNumber;
      deptField.value = student.department;
      yearField.value = student.year;
      emailField.value = student.email;
      phoneField.value = student.phone;
    } else {
      modalTitle.textContent = 'Register Student';
      form.reset();
      idField.value = '';
    }
    modal.classList.add('open');
  }

  async function openHistoryModal(studentId) {
    try {
      const { student, history } = await api.getStudentHistory(studentId);
      historyMeta.textContent = `${student.name} (${student.registerNumber}) — ${student.department}, ${student.year}`;

      if (!history.length) {
        historyBody.innerHTML = '<tr><td colspan="6" class="empty-state"><strong>No borrowing records</strong>This student has not borrowed any books yet.</td></tr>';
      } else {
        historyBody.innerHTML = history
          .map((h) => {
            const statusBadge = h.status === 'Returned'
              ? '<span class="badge badge-success">Returned</span>'
              : h.overdueDays > 0
                ? `<span class="badge badge-danger">Overdue (${h.overdueDays}d)</span>`
                : '<span class="badge badge-info">Issued</span>';

            const fineDisplay = h.fineAmount > 0
              ? `₹${h.fineAmount} (${escapeHtml(h.fineStatus)})`
              : '—';

            return `
              <tr>
                <td><strong>${escapeHtml(h.bookName)}</strong></td>
                <td>${escapeHtml(h.issueDate)}</td>
                <td>${escapeHtml(h.dueDate)}</td>
                <td>${escapeHtml(h.returnDate || '—')}</td>
                <td>${statusBadge}</td>
                <td>${fineDisplay}</td>
              </tr>
            `;
          })
          .join('');
      }
      historyModal.classList.add('open');
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Error Loading History', message: err.message });
    }
  }

  document.getElementById('add-student-btn').addEventListener('click', () => openStudentModal());
  document.querySelectorAll('[data-close-student-modal]').forEach((b) => {
    b.addEventListener('click', () => modal.classList.remove('open'));
  });
  document.querySelectorAll('[data-close-history-modal]').forEach((b) => {
    b.addEventListener('click', () => historyModal.classList.remove('open'));
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
  historyModal.addEventListener('click', (e) => {
    if (e.target === historyModal) historyModal.classList.remove('open');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: nameField.value,
      registerNumber: regField.value,
      department: deptField.value,
      year: yearField.value,
      email: emailField.value,
      phone: phoneField.value
    };

    try {
      if (idField.value) {
        await api.updateStudent(idField.value, payload);
        ui.showToast({ type: 'success', title: 'Student Updated', message: `${payload.name} was updated.` });
      } else {
        await api.addStudent(payload);
        ui.showToast({ type: 'success', title: 'Student Registered', message: `${payload.name} was registered.` });
      }
      modal.classList.remove('open');
      await loadAndRender();
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Save Failed', message: err.message });
    }
  });

  tableBody.addEventListener('click', async (e) => {
    const historyBtn = e.target.closest('[data-history-student]');
    if (historyBtn) {
      await openHistoryModal(Number(historyBtn.dataset.historyStudent));
      return;
    }

    const editBtn = e.target.closest('[data-edit-student]');
    if (editBtn) {
      const student = cachedStudents.find((s) => s.id === Number(editBtn.dataset.editStudent));
      if (student) openStudentModal(student);
      return;
    }

    const delBtn = e.target.closest('[data-delete-student]');
    if (delBtn) {
      const studentId = Number(delBtn.dataset.deleteStudent);
      const student = cachedStudents.find((s) => s.id === studentId);
      if (!student) return;

      const ok = await ui.confirmDialog({
        title: 'Delete Student Record',
        message: `Remove ${student.name} (${student.registerNumber}) from the student registry?`,
        confirmText: 'Delete Student',
        cancelText: 'Cancel',
        variant: 'danger'
      });

      if (ok) {
        try {
          await api.deleteStudent(studentId);
          ui.showToast({ type: 'success', title: 'Student Deleted', message: `${student.name} was removed.` });
          await loadAndRender();
        } catch (err) {
          ui.showToast({ type: 'error', title: 'Cannot Delete Student', message: err.message });
        }
      }
    }
  });

  searchInput.addEventListener('input', loadAndRender);
  loadAndRender();
})();
