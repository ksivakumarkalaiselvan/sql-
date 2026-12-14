'use strict';

const bcrypt = require('bcryptjs');
const env = require('../config/env');

/**
 * Temporary In-Memory Data Store (Phase 4)
 *
 * Used strictly before Phase 6/7 MySQL integration.
 * Holds normalized entity arrays mirroring the future MySQL tables.
 */

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d;
}

function createInitialState() {
  const today = new Date();
  const todayStr = formatDate(today);
  const daysAgo = (n) => formatDate(addDays(today, -n));
  const daysFromNow = (n) => formatDate(addDays(today, n));

  const initialDemoPassword = process.env.DEMO_ADMIN_PASSWORD || 'admin123';
  const adminHash = bcrypt.hashSync(initialDemoPassword, 10);

  return {
    finePerDay: env.finePerDay,
    nextIds: {
      admin: 2,
      book: 107,
      student: 206,
      issue: 306,
      fine: 404,
      activity: 5
    },
    admins: [
      {
        id: 1,
        name: 'Library Administrator',
        username: 'admin',
        email: 'admin@smartlib.local',
        role: 'Head Librarian',
        passwordHash: adminHash
      }
    ],
    books: [
      {
        id: 101,
        isbn: '978-0132350884',
        name: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        author: 'Robert C. Martin',
        category: 'Computer Science',
        publisher: 'Prentice Hall',
        totalQuantity: 8,
        availableQuantity: 6
      },
      {
        id: 102,
        isbn: '978-0262046305',
        name: 'Introduction to Algorithms (4th Edition)',
        author: 'Thomas H. Cormen',
        category: 'Computer Science',
        publisher: 'MIT Press',
        totalQuantity: 6,
        availableQuantity: 5
      },
      {
        id: 103,
        isbn: '978-0131103627',
        name: 'The C Programming Language',
        author: 'Brian W. Kernighan & Dennis M. Ritchie',
        category: 'Programming',
        publisher: 'Pearson',
        totalQuantity: 5,
        availableQuantity: 5
      },
      {
        id: 104,
        isbn: '978-0321125217',
        name: 'Domain-Driven Design',
        author: 'Eric Evans',
        category: 'Software Engineering',
        publisher: 'Addison-Wesley',
        totalQuantity: 4,
        availableQuantity: 3
      },
      {
        id: 105,
        isbn: '978-0596517748',
        name: 'JavaScript: The Good Parts',
        author: 'Douglas Crockford',
        category: 'Web Development',
        publisher: "O'Reilly Media",
        totalQuantity: 3,
        availableQuantity: 0
      },
      {
        id: 106,
        isbn: '978-0134685991',
        name: 'Effective Java',
        author: 'Joshua Bloch',
        category: 'Programming',
        publisher: 'Addison-Wesley',
        totalQuantity: 7,
        availableQuantity: 6
      }
    ],
    students: [
      {
        id: 201,
        name: 'Aarav Sharma',
        registerNumber: 'REG2024CS001',
        department: 'Computer Science',
        year: '3rd Year',
        email: 'aarav.sharma@college.edu',
        phone: '9876543210'
      },
      {
        id: 202,
        name: 'Priya Nair',
        registerNumber: 'REG2024IT014',
        department: 'Information Technology',
        year: '2nd Year',
        email: 'priya.nair@college.edu',
        phone: '9876501234'
      },
      {
        id: 203,
        name: 'Karthik Reddy',
        registerNumber: 'REG2023EC042',
        department: 'Electronics',
        year: '4th Year',
        email: 'karthik.reddy@college.edu',
        phone: '9845011223'
      },
      {
        id: 204,
        name: 'Meera Iyer',
        registerNumber: 'REG2025CS019',
        department: 'Computer Science',
        year: '1st Year',
        email: 'meera.iyer@college.edu',
        phone: '9731098765'
      },
      {
        id: 205,
        name: 'Rohan Verma',
        registerNumber: 'REG2024ME008',
        department: 'Mechanical',
        year: '3rd Year',
        email: 'rohan.verma@college.edu',
        phone: '9900112233'
      }
    ],
    issues: [
      {
        id: 301,
        bookId: 101,
        studentId: 201,
        issueDate: daysAgo(18),
        dueDate: daysAgo(4),
        returnDate: null,
        status: 'Issued'
      },
      {
        id: 302,
        bookId: 105,
        studentId: 202,
        issueDate: daysAgo(20),
        dueDate: daysAgo(6),
        returnDate: null,
        status: 'Issued'
      },
      {
        id: 303,
        bookId: 102,
        studentId: 203,
        issueDate: daysAgo(5),
        dueDate: daysFromNow(9),
        returnDate: null,
        status: 'Issued'
      },
      {
        id: 304,
        bookId: 104,
        studentId: 204,
        issueDate: daysAgo(3),
        dueDate: daysFromNow(11),
        returnDate: null,
        status: 'Issued'
      },
      {
        id: 305,
        bookId: 106,
        studentId: 201,
        issueDate: daysAgo(25),
        dueDate: daysAgo(11),
        returnDate: daysAgo(7),
        status: 'Returned'
      }
    ],
    fines: [
      {
        id: 401,
        issueId: 305,
        studentId: 201,
        bookId: 106,
        overdueDays: 4,
        ratePerDay: env.finePerDay,
        amount: 4 * env.finePerDay,
        status: 'Paid',
        createdDate: daysAgo(7),
        paidDate: daysAgo(6),
        paymentMethod: 'UPI'
      },
      {
        id: 402,
        issueId: 301,
        studentId: 201,
        bookId: 101,
        overdueDays: 4,
        ratePerDay: env.finePerDay,
        amount: 4 * env.finePerDay,
        status: 'Pending',
        createdDate: todayStr,
        paidDate: null,
        paymentMethod: null
      },
      {
        id: 403,
        issueId: 302,
        studentId: 202,
        bookId: 105,
        overdueDays: 6,
        ratePerDay: env.finePerDay,
        amount: 6 * env.finePerDay,
        status: 'Pending',
        createdDate: todayStr,
        paidDate: null,
        paymentMethod: null
      }
    ],
    activities: [
      { id: 1, type: 'issue', text: 'Issued "Domain-Driven Design" to Meera Iyer', timestamp: `${daysAgo(3)} 10:15` },
      { id: 2, type: 'issue', text: 'Issued "Introduction to Algorithms" to Karthik Reddy', timestamp: `${daysAgo(5)} 14:40` },
      { id: 3, type: 'fine', text: `Collected ₹${4 * env.finePerDay} fine from Aarav Sharma via UPI`, timestamp: `${daysAgo(6)} 11:20` },
      { id: 4, type: 'return', text: 'Returned "Effective Java" from Aarav Sharma (4 days overdue)', timestamp: `${daysAgo(7)} 16:05` }
    ]
  };
}

let state = createInitialState();

function todayIso() {
  return formatDate(new Date());
}

function diffDays(laterDateStr, earlierDateStr) {
  const a = new Date(`${laterDateStr}T00:00:00`);
  const b = new Date(`${earlierDateStr}T00:00:00`);
  return Math.max(0, Math.floor((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24)));
}

function recordActivity(type, text) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  state.activities.unshift({
    id: state.nextIds.activity++,
    type,
    text,
    timestamp: `${todayIso()} ${hh}:${mm}`
  });
  if (state.activities.length > 30) {
    state.activities = state.activities.slice(0, 30);
  }
}

function syncOverdueFines() {
  const today = todayIso();

  state.issues.forEach((issue) => {
    if (issue.status !== 'Issued') return;
    const overdueDays = diffDays(today, issue.dueDate);
    if (overdueDays <= 0) return;

    const existingPending = state.fines.find((f) => f.issueId === issue.id && f.status === 'Pending');
    const amount = overdueDays * state.finePerDay;

    if (existingPending) {
      existingPending.overdueDays = overdueDays;
      existingPending.ratePerDay = state.finePerDay;
      existingPending.amount = amount;
      return;
    }

    const hasAnyFine = state.fines.some((f) => f.issueId === issue.id);
    if (!hasAnyFine) {
      state.fines.push({
        id: state.nextIds.fine++,
        issueId: issue.id,
        studentId: issue.studentId,
        bookId: issue.bookId,
        overdueDays,
        ratePerDay: state.finePerDay,
        amount,
        status: 'Pending',
        createdDate: today,
        paidDate: null,
        paymentMethod: null
      });
    }
  });
}

function getState() {
  return state;
}

function resetState() {
  state = createInitialState();
  return state;
}

module.exports = {
  getState,
  resetState,
  todayIso,
  diffDays,
  recordActivity,
  syncOverdueFines
};
