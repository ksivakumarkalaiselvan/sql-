'use strict';

const { isDatabaseConfigured, query, withTransaction } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState, todayIso, diffDays, recordActivity, syncOverdueFines } = require('./libraryStore');
const {
  mapIssueRow,
  getFinePerDay,
  recordActivityDb,
  syncOverdueFinesDb
} = require('./mysqlHelpers');

async function listIssues({ status = '', search = '' } = {}) {
  const today = todayIso();
  const q = String(search).trim().toLowerCase();

  let enriched;
  if (isDatabaseConfigured()) {
    await syncOverdueFinesDb();
    const finePerDay = await getFinePerDay();

    const rows = await query(
      `SELECT bi.*, b.book_name, b.isbn AS book_isbn, s.name AS student_name, s.register_number AS student_reg_no
       FROM book_issues bi
       LEFT JOIN books b ON b.id = bi.book_id
       LEFT JOIN students s ON s.id = bi.student_id
       ORDER BY bi.id DESC`
    );

    enriched = rows.map((row) => {
      const overdueDays = row.status === 'Issued'
        ? diffDays(today, row.due_date)
        : diffDays(row.return_date, row.due_date);
      const isOverdue = row.status === 'Issued' && overdueDays > 0;

      return {
        ...mapIssueRow(row),
        bookName: row.book_name || `Book #${row.book_id}`,
        bookIsbn: row.book_isbn || '-',
        studentName: row.student_name || `Student #${row.student_id}`,
        studentRegNo: row.student_reg_no || '-',
        overdueDays,
        isOverdue,
        estimatedFine: Number((overdueDays * finePerDay).toFixed(2))
      };
    });
  } else {
    const state = getState();
    syncOverdueFines();

    enriched = state.issues.map((issue) => {
      const book = state.books.find((b) => b.id === issue.bookId);
      const student = state.students.find((s) => s.id === issue.studentId);
      const overdueDays = issue.status === 'Issued'
        ? diffDays(today, issue.dueDate)
        : diffDays(issue.returnDate, issue.dueDate);
      const isOverdue = issue.status === 'Issued' && overdueDays > 0;

      return {
        ...issue,
        bookName: book ? book.name : `Book #${issue.bookId}`,
        bookIsbn: book ? book.isbn : '-',
        studentName: student ? student.name : `Student #${issue.studentId}`,
        studentRegNo: student ? student.registerNumber : '-',
        overdueDays,
        isOverdue,
        estimatedFine: overdueDays * state.finePerDay
      };
    });
  }

  return enriched.filter((item) => {
    const matchesStatus =
      !status ||
      status === 'All' ||
      (status === 'Overdue' ? item.isOverdue : item.status === status);
    const matchesSearch = !q || [
      String(item.id),
      item.studentName,
      item.studentRegNo,
      item.bookName,
      item.status
    ].some((v) => v.toLowerCase().includes(q));

    return matchesStatus && matchesSearch;
  });
}

async function issueBook({ studentId, bookId, issueDate, dueDate }) {
  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const studentRows = await query(`SELECT id, name FROM students WHERE id = ? LIMIT 1`, [Number(studentId)], conn);
      const bookRows = await query(`SELECT * FROM books WHERE id = ? FOR UPDATE`, [Number(bookId)], conn);

      if (!studentRows.length) throw new ApiError(404, 'Please select a valid student.');
      if (!bookRows.length) throw new ApiError(404, 'Please select a valid book.');

      const student = studentRows[0];
      const book = bookRows[0];

      if (Number(book.available_quantity) <= 0) {
        throw new ApiError(400, `"${book.book_name}" is currently unavailable (0 copies in stock).`);
      }

      if (!issueDate || !dueDate) {
        throw new ApiError(400, 'Issue date and due date are required.');
      }

      if (dueDate < issueDate) {
        throw new ApiError(400, 'Due date cannot be earlier than issue date.');
      }

      const duplicate = await query(
        `SELECT id FROM book_issues WHERE student_id = ? AND book_id = ? AND status = 'Issued' LIMIT 1`,
        [student.id, book.id],
        conn
      );
      if (duplicate.length) {
        throw new ApiError(409, `${student.name} already has an active loan for "${book.book_name}".`);
      }

      await query(
        `UPDATE books SET available_quantity = available_quantity - 1 WHERE id = ?`,
        [book.id],
        conn
      );

      const res = await query(
        `INSERT INTO book_issues (book_id, student_id, issue_date, due_date, return_date, status)
         VALUES (?, ?, ?, ?, NULL, 'Issued')`,
        [book.id, student.id, issueDate, dueDate],
        conn
      );

      await recordActivityDb('issue', `Issued "${book.book_name}" to ${student.name}`, conn);

      return {
        id: Number(res.insertId),
        bookId: Number(book.id),
        studentId: Number(student.id),
        issueDate,
        dueDate,
        returnDate: null,
        status: 'Issued'
      };
    });
  }

  const state = getState();
  const student = state.students.find((s) => s.id === Number(studentId));
  const book = state.books.find((b) => b.id === Number(bookId));

  if (!student) throw new ApiError(404, 'Please select a valid student.');
  if (!book) throw new ApiError(404, 'Please select a valid book.');

  if (book.availableQuantity <= 0) {
    throw new ApiError(400, `"${book.name}" is currently unavailable (0 copies in stock).`);
  }

  if (!issueDate || !dueDate) {
    throw new ApiError(400, 'Issue date and due date are required.');
  }

  if (dueDate < issueDate) {
    throw new ApiError(400, 'Due date cannot be earlier than issue date.');
  }

  const duplicateActive = state.issues.some(
    (i) => i.studentId === student.id && i.bookId === book.id && i.status === 'Issued'
  );
  if (duplicateActive) {
    throw new ApiError(409, `${student.name} already has an active loan for "${book.name}".`);
  }

  book.availableQuantity -= 1;
  const issue = {
    id: state.nextIds.issue++,
    bookId: book.id,
    studentId: student.id,
    issueDate,
    dueDate,
    returnDate: null,
    status: 'Issued'
  };

  state.issues.unshift(issue);
  recordActivity('issue', `Issued "${book.name}" to ${student.name}`);
  return issue;
}

async function returnBook(issueId, returnDate = todayIso()) {
  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const issueRows = await query(
        `SELECT * FROM book_issues WHERE id = ? FOR UPDATE`,
        [Number(issueId)],
        conn
      );
      if (!issueRows.length) throw new ApiError(404, 'Issue record not found.');

      const issue = issueRows[0];
      if (issue.status === 'Returned') throw new ApiError(400, 'This book has already been returned.');
      if (returnDate < issue.issue_date) {
        throw new ApiError(400, 'Return date cannot be before issue date.');
      }

      const bookRows = await query(`SELECT * FROM books WHERE id = ? FOR UPDATE`, [issue.book_id], conn);
      const studentRows = await query(`SELECT id, name FROM students WHERE id = ? LIMIT 1`, [issue.student_id], conn);

      await query(
        `UPDATE book_issues SET status = 'Returned', return_date = ? WHERE id = ?`,
        [returnDate, issue.id],
        conn
      );

      const book = bookRows[0];
      const student = studentRows[0];

      if (book && Number(book.available_quantity) < Number(book.total_quantity)) {
        await query(
          `UPDATE books SET available_quantity = available_quantity + 1 WHERE id = ?`,
          [book.id],
          conn
        );
      }

      const finePerDay = await getFinePerDay(conn);
      const overdueDays = diffDays(returnDate, issue.due_date);
      const fineAmount = Number((overdueDays * finePerDay).toFixed(2));

      if (overdueDays > 0) {
        const existingFines = await query(
          `SELECT id FROM fines WHERE issue_id = ? LIMIT 1`,
          [issue.id],
          conn
        );
        if (existingFines.length) {
          await query(
            `UPDATE fines SET overdue_days = ?, rate_per_day = ?, amount = ? WHERE id = ?`,
            [overdueDays, finePerDay, fineAmount, existingFines[0].id],
            conn
          );
        } else {
          await query(
            `INSERT INTO fines
               (issue_id, student_id, book_id, overdue_days, rate_per_day, amount, status, created_date, paid_date, payment_method)
             VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, NULL, NULL)`,
            [issue.id, issue.student_id, issue.book_id, overdueDays, finePerDay, fineAmount, returnDate],
            conn
          );
        }
      }

      const bookName = book ? book.book_name : `Book #${issue.book_id}`;
      const studentName = student ? student.name : `Student #${issue.student_id}`;
      const fineSuffix = overdueDays > 0 ? ` (${overdueDays} days overdue, ₹${fineAmount} fine)` : '';
      await recordActivityDb('return', `Returned "${bookName}" from ${studentName}${fineSuffix}`, conn);

      return {
        issue: {
          ...mapIssueRow(issue),
          status: 'Returned',
          returnDate
        },
        overdueDays,
        fineAmount
      };
    });
  }

  const state = getState();
  const issue = state.issues.find((i) => i.id === Number(issueId));
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  if (issue.status === 'Returned') throw new ApiError(400, 'This book has already been returned.');
  if (returnDate < issue.issueDate) {
    throw new ApiError(400, 'Return date cannot be before issue date.');
  }

  const book = state.books.find((b) => b.id === issue.bookId);
  const student = state.students.find((s) => s.id === issue.studentId);

  issue.status = 'Returned';
  issue.returnDate = returnDate;

  if (book && book.availableQuantity < book.totalQuantity) {
    book.availableQuantity += 1;
  }

  const overdueDays = diffDays(returnDate, issue.dueDate);
  const fineAmount = overdueDays * state.finePerDay;

  if (overdueDays > 0) {
    const existingFine = state.fines.find((f) => f.issueId === issue.id);
    if (existingFine) {
      existingFine.overdueDays = overdueDays;
      existingFine.ratePerDay = state.finePerDay;
      existingFine.amount = fineAmount;
    } else {
      state.fines.unshift({
        id: state.nextIds.fine++,
        issueId: issue.id,
        studentId: issue.studentId,
        bookId: issue.bookId,
        overdueDays,
        ratePerDay: state.finePerDay,
        amount: fineAmount,
        status: 'Pending',
        createdDate: returnDate,
        paidDate: null,
        paymentMethod: null
      });
    }
  }

  const bookName = book ? book.name : `Book #${issue.bookId}`;
  const studentName = student ? student.name : `Student #${issue.studentId}`;
  const fineSuffix = overdueDays > 0 ? ` (${overdueDays} days overdue, ₹${fineAmount} fine)` : '';
  recordActivity('return', `Returned "${bookName}" from ${studentName}${fineSuffix}`);

  return { issue, overdueDays, fineAmount };
}

module.exports = {
  listIssues,
  issueBook,
  returnBook
};
