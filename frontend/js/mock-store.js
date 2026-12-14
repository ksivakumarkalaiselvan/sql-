/* ==========================================================================
   Smart Library Management System — Phase 2 Temporary Mock Data Store
   Note: Purely client-side mock data (persisted in localStorage) used until
   the Express REST API and MySQL database are integrated in later phases.
   ========================================================================== */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'smartlib_mock_db_v1';
  const SESSION_KEY = 'smartlib_mock_session_v1';

  function formatDate(date) {
    return date.toISOString().split('T')[0];
  }

  function addDays(baseDate, days) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + days);
    return d;
  }

  function createSeedData() {
    const today = new Date();
    const todayStr = formatDate(today);
    const daysAgo = (n) => formatDate(addDays(today, -n));
    const daysFromNow = (n) => formatDate(addDays(today, n));

    return {
      finePerDay: 10,
      nextIds: { book: 107, student: 206, issue: 306, fine: 404 },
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
          ratePerDay: 10,
          amount: 40,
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
          ratePerDay: 10,
          amount: 40,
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
          ratePerDay: 10,
          amount: 60,
          status: 'Pending',
          createdDate: todayStr,
          paidDate: null,
          paymentMethod: null
        }
      ],
      activities: [
        { id: 1, type: 'issue', text: 'Issued "Domain-Driven Design" to Meera Iyer', timestamp: `${daysAgo(3)} 10:15` },
        { id: 2, type: 'issue', text: 'Issued "Introduction to Algorithms" to Karthik Reddy', timestamp: `${daysAgo(5)} 14:40` },
        { id: 3, type: 'fine', text: 'Collected ₹40 fine from Aarav Sharma via UPI', timestamp: `${daysAgo(6)} 11:20` },
        { id: 4, type: 'return', text: 'Returned "Effective Java" from Aarav Sharma (4 days overdue)', timestamp: `${daysAgo(7)} 16:05` }
      ]
    };
  }

  function loadDb() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  }

  function saveDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function todayIso() {
    return formatDate(new Date());
  }

  function diffDays(laterDateStr, earlierDateStr) {
    const a = new Date(`${laterDateStr}T00:00:00`);
    const b = new Date(`${earlierDateStr}T00:00:00`);
    const ms = a.getTime() - b.getTime();
    return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
  }

  function recordActivity(db, type, text) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    db.activities.unshift({
      id: Date.now(),
      type,
      text,
      timestamp: `${todayIso()} ${hh}:${mm}`
    });
    if (db.activities.length > 20) {
      db.activities = db.activities.slice(0, 20);
    }
  }

  function syncOverdueFines(db) {
    const today = todayIso();
    let changed = false;

    db.issues.forEach((issue) => {
      if (issue.status !== 'Issued') return;
      const overdueDays = diffDays(today, issue.dueDate);
      if (overdueDays <= 0) return;

      const existingFine = db.fines.find((f) => f.issueId === issue.id && f.status === 'Pending');
      const expectedAmount = overdueDays * db.finePerDay;

      if (existingFine) {
        if (existingFine.overdueDays !== overdueDays || existingFine.amount !== expectedAmount) {
          existingFine.overdueDays = overdueDays;
          existingFine.ratePerDay = db.finePerDay;
          existingFine.amount = expectedAmount;
          changed = true;
        }
      } else {
        const hasAnyFine = db.fines.some((f) => f.issueId === issue.id);
        if (!hasAnyFine) {
          db.fines.push({
            id: db.nextIds.fine++,
            issueId: issue.id,
            studentId: issue.studentId,
            bookId: issue.bookId,
            overdueDays,
            ratePerDay: db.finePerDay,
            amount: expectedAmount,
            status: 'Pending',
            createdDate: today,
            paidDate: null,
            paymentMethod: null
          });
          changed = true;
        }
      }
    });

    if (changed) saveDb(db);
  }

  // ---------- Authentication (Temporary Mock Session) ----------
  function login(username, password) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');
    if (!cleanUser) {
      throw new Error('Please enter an admin username or email.');
    }
    if (cleanPass.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const session = {
      adminName: cleanUser === 'admin' ? 'Library Administrator' : cleanUser,
      username: cleanUser,
      role: 'Head Librarian',
      loggedInAt: new Date().toISOString()
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function getSession() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function requireAuth() {
    const session = getSession();
    if (!session) {
      window.location.replace('./login.html');
      return null;
    }
    return session;
  }

  // ---------- Books CRUD ----------
  function getBooks() {
    return loadDb().books;
  }

  function addBook(payload) {
    const db = loadDb();
    const total = Number(payload.totalQuantity);
    const available = payload.availableQuantity !== undefined
      ? Number(payload.availableQuantity)
      : total;

    if (!payload.isbn.trim() || !payload.name.trim() || !payload.author.trim() || !payload.category.trim() || !payload.publisher.trim()) {
      throw new Error('All book fields are required.');
    }
    if (!Number.isInteger(total) || total < 1) {
      throw new Error('Total quantity must be at least 1.');
    }
    if (!Number.isInteger(available) || available < 0 || available > total) {
      throw new Error('Available quantity must be between 0 and total quantity.');
    }
    if (db.books.some((b) => b.isbn.toLowerCase() === payload.isbn.trim().toLowerCase())) {
      throw new Error('A book with this ISBN already exists.');
    }

    const book = {
      id: db.nextIds.book++,
      isbn: payload.isbn.trim(),
      name: payload.name.trim(),
      author: payload.author.trim(),
      category: payload.category.trim(),
      publisher: payload.publisher.trim(),
      totalQuantity: total,
      availableQuantity: available
    };
    db.books.unshift(book);
    recordActivity(db, 'book', `Added book "${book.name}" (${book.totalQuantity} copies)`);
    saveDb(db);
    return book;
  }

  function updateBook(id, payload) {
    const db = loadDb();
    const idx = db.books.findIndex((b) => b.id === Number(id));
    if (idx === -1) throw new Error('Book not found.');

    const current = db.books[idx];
    const issuedCount = current.totalQuantity - current.availableQuantity;
    const total = Number(payload.totalQuantity);
    const available = Number(payload.availableQuantity);

    if (!Number.isInteger(total) || total < issuedCount) {
      throw new Error(`Total quantity cannot be less than currently issued copies (${issuedCount}).`);
    }
    if (!Number.isInteger(available) || available < 0 || available > total) {
      throw new Error('Available quantity must be between 0 and total quantity.');
    }
    if (db.books.some((b) => b.id !== current.id && b.isbn.toLowerCase() === payload.isbn.trim().toLowerCase())) {
      throw new Error('Another book already uses this ISBN.');
    }

    db.books[idx] = {
      ...current,
      isbn: payload.isbn.trim(),
      name: payload.name.trim(),
      author: payload.author.trim(),
      category: payload.category.trim(),
      publisher: payload.publisher.trim(),
      totalQuantity: total,
      availableQuantity: available
    };
    recordActivity(db, 'book', `Updated book "${db.books[idx].name}"`);
    saveDb(db);
    return db.books[idx];
  }

  function deleteBook(id) {
    const db = loadDb();
    const bookId = Number(id);
    const hasActiveIssue = db.issues.some((i) => i.bookId === bookId && i.status === 'Issued');
    if (hasActiveIssue) {
      throw new Error('Cannot delete a book that currently has active issued copies.');
    }
    const target = db.books.find((b) => b.id === bookId);
    if (!target) throw new Error('Book not found.');
    db.books = db.books.filter((b) => b.id !== bookId);
    recordActivity(db, 'book', `Removed book "${target.name}" from catalog`);
    saveDb(db);
  }

  // ---------- Students CRUD ----------
  function getStudents() {
    return loadDb().students;
  }

  function addStudent(payload) {
    const db = loadDb();
    const regNo = payload.registerNumber.trim();
    const email = payload.email.trim();
    if (!payload.name.trim() || !regNo || !payload.department.trim() || !payload.year.trim() || !email || !payload.phone.trim()) {
      throw new Error('All student fields are required.');
    }
    if (db.students.some((s) => s.registerNumber.toLowerCase() === regNo.toLowerCase())) {
      throw new Error('A student with this Register Number already exists.');
    }

    const student = {
      id: db.nextIds.student++,
      name: payload.name.trim(),
      registerNumber: regNo.toUpperCase(),
      department: payload.department.trim(),
      year: payload.year.trim(),
      email,
      phone: payload.phone.trim()
    };
    db.students.unshift(student);
    recordActivity(db, 'student', `Registered student ${student.name} (${student.registerNumber})`);
    saveDb(db);
    return student;
  }

  function updateStudent(id, payload) {
    const db = loadDb();
    const idx = db.students.findIndex((s) => s.id === Number(id));
    if (idx === -1) throw new Error('Student not found.');
    const regNo = payload.registerNumber.trim().toUpperCase();
    if (db.students.some((s) => s.id !== Number(id) && s.registerNumber.toLowerCase() === regNo.toLowerCase())) {
      throw new Error('Another student already has this Register Number.');
    }

    db.students[idx] = {
      ...db.students[idx],
      name: payload.name.trim(),
      registerNumber: regNo,
      department: payload.department.trim(),
      year: payload.year.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim()
    };
    recordActivity(db, 'student', `Updated profile for ${db.students[idx].name}`);
    saveDb(db);
    return db.students[idx];
  }

  function deleteStudent(id) {
    const db = loadDb();
    const studentId = Number(id);
    const hasActiveIssue = db.issues.some((i) => i.studentId === studentId && i.status === 'Issued');
    if (hasActiveIssue) {
      throw new Error('Cannot delete student with unreturned books.');
    }
    const target = db.students.find((s) => s.id === studentId);
    if (!target) throw new Error('Student not found.');
    db.students = db.students.filter((s) => s.id !== studentId);
    recordActivity(db, 'student', `Deleted student record for ${target.name}`);
    saveDb(db);
  }

  function getStudentBorrowingHistory(studentId) {
    const db = loadDb();
    syncOverdueFines(db);
    const today = todayIso();
    return db.issues
      .filter((i) => i.studentId === Number(studentId))
      .map((i) => {
        const book = db.books.find((b) => b.id === i.bookId);
        const fine = db.fines.find((f) => f.issueId === i.id);
        const overdueDays = i.status === 'Issued'
          ? diffDays(today, i.dueDate)
          : diffDays(i.returnDate, i.dueDate);
        return {
          ...i,
          bookName: book ? book.name : `Book #${i.bookId}`,
          isbn: book ? book.isbn : '-',
          overdueDays,
          fineAmount: fine ? fine.amount : 0,
          fineStatus: fine ? fine.status : 'None'
        };
      });
  }

  // ---------- Issue & Return Management ----------
  function getEnrichedIssues() {
    const db = loadDb();
    syncOverdueFines(db);
    const today = todayIso();
    return db.issues.map((issue) => {
      const book = db.books.find((b) => b.id === issue.bookId);
      const student = db.students.find((s) => s.id === issue.studentId);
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
        estimatedFine: overdueDays * db.finePerDay
      };
    });
  }

  function issueBook({ studentId, bookId, issueDate, dueDate }) {
    const db = loadDb();
    const book = db.books.find((b) => b.id === Number(bookId));
    const student = db.students.find((s) => s.id === Number(studentId));

    if (!student) throw new Error('Please select a valid student.');
    if (!book) throw new Error('Please select a valid book.');
    if (book.availableQuantity <= 0) {
      throw new Error(`"${book.name}" is currently unavailable (0 copies in stock).`);
    }
    if (!issueDate || !dueDate) {
      throw new Error('Issue date and due date are required.');
    }
    if (dueDate < issueDate) {
      throw new Error('Due date cannot be earlier than issue date.');
    }

    const alreadyIssued = db.issues.some(
      (i) => i.studentId === student.id && i.bookId === book.id && i.status === 'Issued'
    );
    if (alreadyIssued) {
      throw new Error(`${student.name} already has an active copy of "${book.name}".`);
    }

    book.availableQuantity -= 1;
    const issue = {
      id: db.nextIds.issue++,
      bookId: book.id,
      studentId: student.id,
      issueDate,
      dueDate,
      returnDate: null,
      status: 'Issued'
    };

    db.issues.unshift(issue);
    recordActivity(db, 'issue', `Issued "${book.name}" to ${student.name}`);
    saveDb(db);
    return issue;
  }

  function returnBook(issueId, returnDate = todayIso()) {
    const db = loadDb();
    const issue = db.issues.find((i) => i.id === Number(issueId));
    if (!issue) throw new Error('Issue record not found.');
    if (issue.status === 'Returned') throw new Error('This book has already been returned.');
    if (returnDate < issue.issueDate) throw new Error('Return date cannot be before issue date.');

    const book = db.books.find((b) => b.id === issue.bookId);
    const student = db.students.find((s) => s.id === issue.studentId);

    issue.status = 'Returned';
    issue.returnDate = returnDate;
    if (book && book.availableQuantity < book.totalQuantity) {
      book.availableQuantity += 1;
    }

    const overdueDays = diffDays(returnDate, issue.dueDate);
    let fineRecord = db.fines.find((f) => f.issueId === issue.id);

    if (overdueDays > 0) {
      const amount = overdueDays * db.finePerDay;
      if (fineRecord) {
        fineRecord.overdueDays = overdueDays;
        fineRecord.ratePerDay = db.finePerDay;
        fineRecord.amount = amount;
      } else {
        fineRecord = {
          id: db.nextIds.fine++,
          issueId: issue.id,
          studentId: issue.studentId,
          bookId: issue.bookId,
          overdueDays,
          ratePerDay: db.finePerDay,
          amount,
          status: 'Pending',
          createdDate: returnDate,
          paidDate: null,
          paymentMethod: null
        };
        db.fines.unshift(fineRecord);
      }
    }

    const bookTitle = book ? book.name : `Book #${issue.bookId}`;
    const studentName = student ? student.name : `Student #${issue.studentId}`;
    const suffix = overdueDays > 0 ? ` (${overdueDays} days overdue, ₹${overdueDays * db.finePerDay} fine)` : '';
    recordActivity(db, 'return', `Returned "${bookTitle}" from ${studentName}${suffix}`);
    saveDb(db);

    return { issue, overdueDays, fineAmount: overdueDays * db.finePerDay };
  }

  // ---------- Fine Management ----------
  function getFineRate() {
    return loadDb().finePerDay;
  }

  function setFineRate(newRate) {
    const rate = Number(newRate);
    if (Number.isNaN(rate) || rate < 0) {
      throw new Error('Fine per overdue day must be 0 or greater.');
    }
    const db = loadDb();
    db.finePerDay = rate;
    syncOverdueFines(db);
    recordActivity(db, 'fine', `Updated overdue fine rate to ₹${rate}/day`);
    saveDb(db);
    return rate;
  }

  function getFines() {
    const db = loadDb();
    syncOverdueFines(db);
    return db.fines.map((fine) => {
      const student = db.students.find((s) => s.id === fine.studentId);
      const book = db.books.find((b) => b.id === fine.bookId);
      const issue = db.issues.find((i) => i.id === fine.issueId);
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

  function payFine(fineId, paymentMethod = 'Cash') {
    const db = loadDb();
    const fine = db.fines.find((f) => f.id === Number(fineId));
    if (!fine) throw new Error('Fine record not found.');
    if (fine.status === 'Paid') throw new Error('This fine is already marked as paid.');

    fine.status = 'Paid';
    fine.paidDate = todayIso();
    fine.paymentMethod = paymentMethod;

    const student = db.students.find((s) => s.id === fine.studentId);
    recordActivity(db, 'fine', `Recorded ₹${fine.amount} fine payment from ${student ? student.name : 'Student'} (${paymentMethod})`);
    saveDb(db);
    return fine;
  }

  // ---------- Dashboard & Reports ----------
  function getDashboardData() {
    const db = loadDb();
    syncOverdueFines(db);
    const today = todayIso();

    const totalBooks = db.books.reduce((sum, b) => sum + b.totalQuantity, 0);
    const availableBooks = db.books.reduce((sum, b) => sum + b.availableQuantity, 0);
    const issuedBooks = db.issues.filter((i) => i.status === 'Issued').length;
    const overdueBooks = db.issues.filter((i) => i.status === 'Issued' && i.dueDate < today).length;
    const pendingFines = db.fines.filter((f) => f.status === 'Pending').reduce((sum, f) => sum + f.amount, 0);

    return {
      stats: {
        totalTitles: db.books.length,
        totalBooks,
        totalStudents: db.students.length,
        availableBooks,
        issuedBooks,
        overdueBooks,
        pendingFines
      },
      activities: db.activities.slice(0, 8),
      overdueList: getEnrichedIssues().filter((i) => i.isOverdue)
    };
  }

  function getReportData(reportType) {
    const db = loadDb();
    syncOverdueFines(db);
    const issues = getEnrichedIssues();
    const fines = getFines();

    switch (reportType) {
      case 'total-books':
        return db.books;
      case 'student-borrowing':
        return db.students.map((s) => {
          const studentIssues = issues.filter((i) => i.studentId === s.id);
          const activeCount = studentIssues.filter((i) => i.status === 'Issued').length;
          const studentPendingFine = fines
            .filter((f) => f.studentId === s.id && f.status === 'Pending')
            .reduce((sum, f) => sum + f.amount, 0);
          return {
            ...s,
            totalBorrowed: studentIssues.length,
            activeLoans: activeCount,
            returnedLoans: studentIssues.length - activeCount,
            pendingFine: studentPendingFine
          };
        });
      case 'issued-books':
        return issues.filter((i) => i.status === 'Issued');
      case 'returned-books':
        return issues.filter((i) => i.status === 'Returned');
      case 'overdue-books':
        return issues.filter((i) => i.isOverdue);
      case 'fine-collection':
        return fines;
      default:
        return [];
    }
  }

  function resetDemoData() {
    const seed = createSeedData();
    saveDb(seed);
    return seed;
  }

  window.LibraryMockStore = {
    todayIso,
    login,
    logout,
    getSession,
    requireAuth,
    getBooks,
    addBook,
    updateBook,
    deleteBook,
    getStudents,
    addStudent,
    updateStudent,
    deleteStudent,
    getStudentBorrowingHistory,
    getEnrichedIssues,
    issueBook,
    returnBook,
    getFineRate,
    setFineRate,
    getFines,
    payFine,
    getDashboardData,
    getReportData,
    resetDemoData
  };
})(window);
