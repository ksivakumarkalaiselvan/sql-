'use strict';

const { isDatabaseConfigured, query, withTransaction } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState, todayIso, recordActivity, syncOverdueFines } = require('./libraryStore');
const {
  mapFineRow,
  getFinePerDay,
  recordActivityDb,
  syncOverdueFinesDb
} = require('./mysqlHelpers');

async function listFines({ status = 'All' } = {}) {
  let enriched;
  let finePerDay;

  if (isDatabaseConfigured()) {
    await syncOverdueFinesDb();
    finePerDay = await getFinePerDay();

    const rows = await query(
      `SELECT f.*, s.name AS student_name, s.register_number AS student_reg_no, b.book_name, bi.due_date, bi.status AS issue_status
       FROM fines f
       LEFT JOIN students s ON s.id = f.student_id
       LEFT JOIN books b ON b.id = f.book_id
       LEFT JOIN book_issues bi ON bi.id = f.issue_id
       ORDER BY f.id DESC`
    );

    enriched = rows.map((row) => ({
      ...mapFineRow(row),
      studentName: row.student_name || `Student #${row.student_id}`,
      studentRegNo: row.student_reg_no || '-',
      bookName: row.book_name || `Book #${row.book_id}`,
      dueDate: row.due_date || '-',
      issueStatus: row.issue_status || '-'
    }));
  } else {
    const state = getState();
    syncOverdueFines();
    finePerDay = state.finePerDay;

    enriched = state.fines.map((fine) => {
      const student = state.students.find((s) => s.id === fine.studentId);
      const book = state.books.find((b) => b.id === fine.bookId);
      const issue = state.issues.find((i) => i.id === fine.issueId);

      return {
        ...fine,
        studentName: student ? student.name : `Student #${fine.studentId}`,
        studentRegNo: student ? student.registerNumber : '-',
        bookName: book ? book.name : `Book #${fine.bookId}`,
        dueDate: issue ? issue.dueDate : '-',
        issueStatus: issue ? issue.status : '-'
      };
    });
  }

  const pendingTotal = enriched
    .filter((f) => f.status === 'Pending')
    .reduce((sum, f) => sum + Number(f.amount), 0);
  const collectedTotal = enriched
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + Number(f.amount), 0);

  const items = enriched.filter((f) => status === 'All' || !status || f.status === status);

  return {
    finePerDay,
    summary: {
      pendingTotal,
      collectedTotal,
      pendingCount: enriched.filter((f) => f.status === 'Pending').length,
      paidCount: enriched.filter((f) => f.status === 'Paid').length
    },
    fines: items
  };
}

async function updateFineRate(newRate) {
  const rate = Number(newRate);
  if (Number.isNaN(rate) || rate < 0) {
    throw new ApiError(400, 'Fine amount per overdue day must be 0 or greater.');
  }

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      await query(
        `INSERT INTO library_settings (setting_key, setting_value)
         VALUES ('fine_per_day', ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [String(rate)],
        conn
      );
      await syncOverdueFinesDb(conn);
      await recordActivityDb('fine', `Updated overdue fine rate to ₹${rate}/day`, conn);
      return { finePerDay: rate };
    });
  }

  const state = getState();
  state.finePerDay = rate;
  syncOverdueFines();
  recordActivity('fine', `Updated overdue fine rate to ₹${rate}/day`);
  return { finePerDay: state.finePerDay };
}

async function payFine(fineId, paymentMethod = 'Cash') {
  const allowedMethods = ['Cash', 'UPI', 'Card'];
  if (!allowedMethods.includes(paymentMethod)) {
    throw new ApiError(400, `Payment method must be one of: ${allowedMethods.join(', ')}`);
  }

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const rows = await query(`SELECT * FROM fines WHERE id = ? FOR UPDATE`, [Number(fineId)], conn);
      if (!rows.length) throw new ApiError(404, 'Fine record not found.');

      const fine = rows[0];
      if (fine.status === 'Paid') throw new ApiError(400, 'This fine has already been paid.');

      const paidDate = todayIso();
      await query(
        `UPDATE fines SET status = 'Paid', paid_date = ?, payment_method = ? WHERE id = ?`,
        [paidDate, paymentMethod, fine.id],
        conn
      );

      const studentRows = await query(`SELECT name FROM students WHERE id = ? LIMIT 1`, [fine.student_id], conn);
      const studentName = studentRows.length ? studentRows[0].name : 'Student';
      await recordActivityDb(
        'fine',
        `Recorded ₹${Number(fine.amount)} fine payment from ${studentName} (${paymentMethod})`,
        conn
      );

      return {
        ...mapFineRow(fine),
        status: 'Paid',
        paidDate,
        paymentMethod
      };
    });
  }

  const state = getState();
  const fine = state.fines.find((f) => f.id === Number(fineId));
  if (!fine) throw new ApiError(404, 'Fine record not found.');
  if (fine.status === 'Paid') throw new ApiError(400, 'This fine has already been paid.');

  fine.status = 'Paid';
  fine.paidDate = todayIso();
  fine.paymentMethod = paymentMethod;

  const student = state.students.find((s) => s.id === fine.studentId);
  recordActivity('fine', `Recorded ₹${fine.amount} fine payment from ${student ? student.name : 'Student'} (${paymentMethod})`);

  return fine;
}

module.exports = {
  listFines,
  updateFineRate,
  payFine
};
