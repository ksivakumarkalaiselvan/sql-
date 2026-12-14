'use strict';

const { isDatabaseConfigured, query, withTransaction } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState, todayIso, diffDays, recordActivity, syncOverdueFines } = require('./libraryStore');
const { mapStudentRow, recordActivityDb, syncOverdueFinesDb } = require('./mysqlHelpers');

function validateStudentPayload(payload) {
  const name = String(payload.name || '').trim();
  const registerNumber = String(payload.registerNumber || '').trim().toUpperCase();
  const department = String(payload.department || '').trim();
  const year = String(payload.year || '').trim();
  const email = String(payload.email || '').trim();
  const phone = String(payload.phone || '').trim();

  if (!name || !registerNumber || !department || !year || !email || !phone) {
    throw new ApiError(400, 'Name, register number, department, year, email, and phone are required.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  return { name, registerNumber, department, year, email, phone };
}

async function listStudents({ search = '' } = {}) {
  const q = String(search).trim().toLowerCase();

  if (isDatabaseConfigured()) {
    const params = [];
    let whereSql = '';
    if (q) {
      const like = `%${q}%`;
      whereSql = `WHERE (CAST(id AS CHAR) LIKE ? OR LOWER(name) LIKE ? OR LOWER(register_number) LIKE ? OR LOWER(department) LIKE ? OR LOWER(year) LIKE ? OR LOWER(email) LIKE ? OR LOWER(phone) LIKE ?)`;
      params.push(like, like, like, like, like, like, like);
    }
    const rows = await query(`SELECT * FROM students ${whereSql} ORDER BY id DESC`, params);
    return rows.map(mapStudentRow);
  }

  const { students } = getState();
  return students.filter((s) => {
    return !q || [
      String(s.id),
      s.name,
      s.registerNumber,
      s.department,
      s.year,
      s.email,
      s.phone
    ].some((field) => field.toLowerCase().includes(q));
  });
}

async function getStudentById(id) {
  const studentId = Number(id);

  if (isDatabaseConfigured()) {
    const rows = await query(`SELECT * FROM students WHERE id = ? LIMIT 1`, [studentId]);
    if (!rows.length) throw new ApiError(404, 'Student not found.');
    return mapStudentRow(rows[0]);
  }

  const { students } = getState();
  const student = students.find((s) => s.id === studentId);
  if (!student) throw new ApiError(404, 'Student not found.');
  return student;
}

async function createStudent(payload) {
  const clean = validateStudentPayload(payload);

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const dupReg = await query(
        `SELECT id FROM students WHERE LOWER(register_number) = LOWER(?) LIMIT 1`,
        [clean.registerNumber],
        conn
      );
      if (dupReg.length) {
        throw new ApiError(409, 'A student with this Register Number already exists.');
      }

      const dupEmail = await query(
        `SELECT id FROM students WHERE LOWER(email) = LOWER(?) LIMIT 1`,
        [clean.email],
        conn
      );
      if (dupEmail.length) {
        throw new ApiError(409, 'A student with this email already exists.');
      }

      const result = await query(
        `INSERT INTO students (name, register_number, department, year, email, phone)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [clean.name, clean.registerNumber, clean.department, clean.year, clean.email, clean.phone],
        conn
      );

      const student = { id: Number(result.insertId), ...clean };
      await recordActivityDb('student', `Registered student ${student.name} (${student.registerNumber})`, conn);
      return student;
    });
  }

  const state = getState();
  if (state.students.some((s) => s.registerNumber.toLowerCase() === clean.registerNumber.toLowerCase())) {
    throw new ApiError(409, 'A student with this Register Number already exists.');
  }

  const student = {
    id: state.nextIds.student++,
    ...clean
  };

  state.students.unshift(student);
  recordActivity('student', `Registered student ${student.name} (${student.registerNumber})`);
  return student;
}

async function updateStudent(id, payload) {
  const studentId = Number(id);
  const clean = validateStudentPayload(payload);

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const rows = await query(`SELECT * FROM students WHERE id = ? FOR UPDATE`, [studentId], conn);
      if (!rows.length) throw new ApiError(404, 'Student not found.');

      const dupReg = await query(
        `SELECT id FROM students WHERE id <> ? AND LOWER(register_number) = LOWER(?) LIMIT 1`,
        [studentId, clean.registerNumber],
        conn
      );
      if (dupReg.length) {
        throw new ApiError(409, 'Another student already uses this Register Number.');
      }

      const dupEmail = await query(
        `SELECT id FROM students WHERE id <> ? AND LOWER(email) = LOWER(?) LIMIT 1`,
        [studentId, clean.email],
        conn
      );
      if (dupEmail.length) {
        throw new ApiError(409, 'Another student already uses this email.');
      }

      await query(
        `UPDATE students
         SET name = ?, register_number = ?, department = ?, year = ?, email = ?, phone = ?
         WHERE id = ?`,
        [clean.name, clean.registerNumber, clean.department, clean.year, clean.email, clean.phone, studentId],
        conn
      );

      await recordActivityDb('student', `Updated profile for ${clean.name}`, conn);
      return { id: studentId, ...clean };
    });
  }

  const state = getState();
  const idx = state.students.findIndex((s) => s.id === studentId);
  if (idx === -1) throw new ApiError(404, 'Student not found.');

  if (state.students.some((s) => s.id !== studentId && s.registerNumber.toLowerCase() === clean.registerNumber.toLowerCase())) {
    throw new ApiError(409, 'Another student already uses this Register Number.');
  }

  state.students[idx] = { id: studentId, ...clean };
  recordActivity('student', `Updated profile for ${clean.name}`);
  return state.students[idx];
}

async function deleteStudent(id) {
  const studentId = Number(id);

  if (isDatabaseConfigured()) {
    try {
      return await withTransaction(async (conn) => {
        const rows = await query(`SELECT * FROM students WHERE id = ? FOR UPDATE`, [studentId], conn);
        if (!rows.length) throw new ApiError(404, 'Student not found.');
        const target = mapStudentRow(rows[0]);

        const active = await query(
          `SELECT id FROM book_issues WHERE student_id = ? AND status = 'Issued' LIMIT 1`,
          [studentId],
          conn
        );
        if (active.length) {
          throw new ApiError(400, 'Cannot delete a student with unreturned books.');
        }

        await query(`DELETE FROM students WHERE id = ?`, [studentId], conn);
        await recordActivityDb('student', `Deleted student record for ${target.name}`, conn);
        return { deletedId: studentId };
      });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new ApiError(400, 'Cannot delete this student because they have borrowing or fine history records.');
      }
      throw err;
    }
  }

  const state = getState();
  const target = state.students.find((s) => s.id === studentId);
  if (!target) throw new ApiError(404, 'Student not found.');

  const hasActiveIssue = state.issues.some((i) => i.studentId === studentId && i.status === 'Issued');
  if (hasActiveIssue) {
    throw new ApiError(400, 'Cannot delete a student with unreturned books.');
  }

  state.students = state.students.filter((s) => s.id !== studentId);
  recordActivity('student', `Deleted student record for ${target.name}`);
  return { deletedId: studentId };
}

async function getStudentBorrowingHistory(id) {
  const student = await getStudentById(id);
  const today = todayIso();

  if (isDatabaseConfigured()) {
    await syncOverdueFinesDb();
    const rows = await query(
      `SELECT bi.*, b.book_name, b.isbn, f.amount AS fine_amount, f.status AS fine_status
       FROM book_issues bi
       LEFT JOIN books b ON b.id = bi.book_id
       LEFT JOIN fines f ON f.issue_id = bi.id
       WHERE bi.student_id = ?
       ORDER BY bi.id DESC`,
      [student.id]
    );

    const history = rows.map((row) => {
      const overdueDays = row.status === 'Issued'
        ? diffDays(today, row.due_date)
        : diffDays(row.return_date, row.due_date);

      return {
        id: Number(row.id),
        bookId: Number(row.book_id),
        studentId: Number(row.student_id),
        issueDate: row.issue_date,
        dueDate: row.due_date,
        returnDate: row.return_date || null,
        status: row.status,
        bookName: row.book_name || `Book #${row.book_id}`,
        isbn: row.isbn || '-',
        overdueDays,
        fineAmount: row.fine_amount !== null && row.fine_amount !== undefined ? Number(row.fine_amount) : 0,
        fineStatus: row.fine_status || 'None'
      };
    });

    return { student, history };
  }

  const state = getState();
  syncOverdueFines();

  const history = state.issues
    .filter((i) => i.studentId === student.id)
    .map((i) => {
      const book = state.books.find((b) => b.id === i.bookId);
      const fine = state.fines.find((f) => f.issueId === i.id);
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

  return { student, history };
}

module.exports = {
  listStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentBorrowingHistory
};
