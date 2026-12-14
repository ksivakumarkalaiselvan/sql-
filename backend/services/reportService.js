'use strict';

const { isDatabaseConfigured, query } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState, todayIso, syncOverdueFines } = require('./libraryStore');
const { syncOverdueFinesDb } = require('./mysqlHelpers');
const { listBooks } = require('./bookService');
const { listStudents } = require('./studentService');
const { listIssues } = require('./circulationService');
const { listFines } = require('./fineService');

async function getDashboardSummary() {
  const today = todayIso();

  if (isDatabaseConfigured()) {
    await syncOverdueFinesDb();

    const [bookStats = {}] = await query(
      `SELECT COUNT(*) AS totalTitles,
              COALESCE(SUM(total_quantity), 0) AS totalBooks,
              COALESCE(SUM(available_quantity), 0) AS availableBooks
       FROM books`
    );
    const [studentStats = {}] = await query(`SELECT COUNT(*) AS totalStudents FROM students`);
    const [issueStats = {}] = await query(
      `SELECT SUM(CASE WHEN status = 'Issued' THEN 1 ELSE 0 END) AS issuedBooks,
              SUM(CASE WHEN status = 'Issued' AND due_date < ? THEN 1 ELSE 0 END) AS overdueBooks
       FROM book_issues`,
      [today]
    );
    const [fineStats = {}] = await query(
      `SELECT COALESCE(SUM(amount), 0) AS pendingFines
       FROM fines
       WHERE status = 'Pending'`
    );
    const activityRows = await query(
      `SELECT id, activity_type, description, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS timestamp
       FROM activity_logs
       ORDER BY id DESC
       LIMIT 8`
    );

    const overdueList = await listIssues({ status: 'Overdue' });

    return {
      stats: {
        totalTitles: Number(bookStats.totalTitles || 0),
        totalBooks: Number(bookStats.totalBooks || 0),
        totalStudents: Number(studentStats.totalStudents || 0),
        availableBooks: Number(bookStats.availableBooks || 0),
        issuedBooks: Number(issueStats.issuedBooks || 0),
        overdueBooks: Number(issueStats.overdueBooks || 0),
        pendingFines: Number(fineStats.pendingFines || 0)
      },
      activities: activityRows.map((row) => ({
        id: Number(row.id),
        type: row.activity_type,
        text: row.description,
        timestamp: row.timestamp
      })),
      overdueList
    };
  }

  const state = getState();
  syncOverdueFines();

  const totalBooks = state.books.reduce((sum, b) => sum + b.totalQuantity, 0);
  const availableBooks = state.books.reduce((sum, b) => sum + b.availableQuantity, 0);
  const issuedBooks = state.issues.filter((i) => i.status === 'Issued').length;
  const overdueBooks = state.issues.filter((i) => i.status === 'Issued' && i.dueDate < today).length;
  const pendingFines = state.fines
    .filter((f) => f.status === 'Pending')
    .reduce((sum, f) => sum + f.amount, 0);

  return {
    stats: {
      totalTitles: state.books.length,
      totalBooks,
      totalStudents: state.students.length,
      availableBooks,
      issuedBooks,
      overdueBooks,
      pendingFines
    },
    activities: state.activities.slice(0, 8),
    overdueList: await listIssues({ status: 'Overdue' })
  };
}

async function getReportByType(type) {
  const issues = await listIssues({ status: 'All' });
  const { fines } = await listFines({ status: 'All' });

  switch (type) {
    case 'total-books':
      return listBooks();
    case 'student-borrowing': {
      const students = await listStudents();
      return students.map((s) => {
        const studentIssues = issues.filter((i) => i.studentId === s.id);
        const activeLoans = studentIssues.filter((i) => i.status === 'Issued').length;
        const pendingFine = fines
          .filter((f) => f.studentId === s.id && f.status === 'Pending')
          .reduce((sum, f) => sum + Number(f.amount), 0);
        return {
          ...s,
          totalBorrowed: studentIssues.length,
          activeLoans,
          returnedLoans: studentIssues.length - activeLoans,
          pendingFine
        };
      });
    }
    case 'issued-books':
      return issues.filter((i) => i.status === 'Issued');
    case 'returned-books':
      return issues.filter((i) => i.status === 'Returned');
    case 'overdue-books':
      return issues.filter((i) => i.isOverdue);
    case 'fine-collection':
      return fines;
    default:
      throw new ApiError(400, `Unsupported report type: ${type}`);
  }
}

module.exports = {
  getDashboardSummary,
  getReportByType
};
