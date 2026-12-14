'use strict';

const env = require('../config/env');
const { query } = require('../config/db');
const { todayIso, diffDays } = require('./libraryStore');

function mapBookRow(row) {
  return {
    id: Number(row.id),
    isbn: row.isbn,
    name: row.book_name,
    author: row.author,
    category: row.category,
    publisher: row.publisher,
    totalQuantity: Number(row.total_quantity),
    availableQuantity: Number(row.available_quantity)
  };
}

function mapStudentRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    registerNumber: row.register_number,
    department: row.department,
    year: row.year,
    email: row.email,
    phone: row.phone
  };
}

function mapIssueRow(row) {
  return {
    id: Number(row.id),
    bookId: Number(row.book_id),
    studentId: Number(row.student_id),
    issueDate: row.issue_date,
    dueDate: row.due_date,
    returnDate: row.return_date || null,
    status: row.status
  };
}

function mapFineRow(row) {
  return {
    id: Number(row.id),
    issueId: Number(row.issue_id),
    studentId: Number(row.student_id),
    bookId: Number(row.book_id),
    overdueDays: Number(row.overdue_days),
    ratePerDay: Number(row.rate_per_day),
    amount: Number(row.amount),
    status: row.status,
    createdDate: row.created_date,
    paidDate: row.paid_date || null,
    paymentMethod: row.payment_method || null
  };
}

async function getFinePerDay(conn = null) {
  const rows = await query(
    `SELECT setting_value FROM library_settings WHERE setting_key = 'fine_per_day' LIMIT 1`,
    [],
    conn
  );
  if (!rows.length) {
    return env.finePerDay;
  }
  const parsed = Number(rows[0].setting_value);
  return Number.isNaN(parsed) || parsed < 0 ? env.finePerDay : parsed;
}

async function recordActivityDb(type, description, conn = null) {
  await query(
    `INSERT INTO activity_logs (activity_type, description) VALUES (?, ?)`,
    [String(type), String(description).slice(0, 500)],
    conn
  );
}

async function syncOverdueFinesDb(conn = null) {
  const today = todayIso();
  const finePerDay = await getFinePerDay(conn);

  const overdueIssues = await query(
    `SELECT id, student_id, book_id, due_date
     FROM book_issues
     WHERE status = 'Issued' AND due_date < ?`,
    [today],
    conn
  );

  for (const issue of overdueIssues) {
    const overdueDays = diffDays(today, issue.due_date);
    if (overdueDays <= 0) continue;

    const amount = Number((overdueDays * finePerDay).toFixed(2));
    const existing = await query(
      `SELECT id, status FROM fines WHERE issue_id = ? LIMIT 1`,
      [issue.id],
      conn
    );

    if (existing.length) {
      if (existing[0].status === 'Pending') {
        await query(
          `UPDATE fines
           SET overdue_days = ?, rate_per_day = ?, amount = ?
           WHERE id = ?`,
          [overdueDays, finePerDay, amount, existing[0].id],
          conn
        );
      }
      continue;
    }

    await query(
      `INSERT INTO fines
         (issue_id, student_id, book_id, overdue_days, rate_per_day, amount, status, created_date, paid_date, payment_method)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, NULL, NULL)`,
      [issue.id, issue.student_id, issue.book_id, overdueDays, finePerDay, amount, today],
      conn
    );
  }
}

module.exports = {
  mapBookRow,
  mapStudentRow,
  mapIssueRow,
  mapFineRow,
  getFinePerDay,
  recordActivityDb,
  syncOverdueFinesDb
};
