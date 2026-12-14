'use strict';

const { isDatabaseConfigured, query, withTransaction } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState, recordActivity } = require('./libraryStore');
const { mapBookRow, recordActivityDb } = require('./mysqlHelpers');

function validateBookPayload(payload, existingBook = null) {
  const isbn = String(payload.isbn || '').trim();
  const name = String(payload.name || '').trim();
  const author = String(payload.author || '').trim();
  const category = String(payload.category || '').trim();
  const publisher = String(payload.publisher || '').trim();
  const totalQuantity = Number(payload.totalQuantity);
  const availableQuantity = payload.availableQuantity !== undefined
    ? Number(payload.availableQuantity)
    : totalQuantity;

  if (!isbn || !name || !author || !category || !publisher) {
    throw new ApiError(400, 'ISBN, name, author, category, and publisher are required.');
  }

  if (!Number.isInteger(totalQuantity) || totalQuantity < 1) {
    throw new ApiError(400, 'Total quantity must be an integer of at least 1.');
  }

  if (!Number.isInteger(availableQuantity) || availableQuantity < 0 || availableQuantity > totalQuantity) {
    throw new ApiError(400, 'Available quantity must be between 0 and total quantity.');
  }

  if (existingBook) {
    const issuedCount = existingBook.totalQuantity - existingBook.availableQuantity;
    if (totalQuantity < issuedCount) {
      throw new ApiError(400, `Total quantity cannot be less than currently issued copies (${issuedCount}).`);
    }
  }

  return { isbn, name, author, category, publisher, totalQuantity, availableQuantity };
}

async function listBooks({ search = '', category = '' } = {}) {
  const q = String(search).trim().toLowerCase();
  const cat = String(category).trim();

  if (isDatabaseConfigured()) {
    const clauses = [];
    const params = [];

    if (cat) {
      clauses.push('category = ?');
      params.push(cat);
    }

    if (q) {
      const like = `%${q}%`;
      clauses.push(
        '(CAST(id AS CHAR) LIKE ? OR LOWER(isbn) LIKE ? OR LOWER(book_name) LIKE ? OR LOWER(author) LIKE ? OR LOWER(category) LIKE ? OR LOWER(publisher) LIKE ?)'
      );
      params.push(like, like, like, like, like, like);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await query(`SELECT * FROM books ${whereSql} ORDER BY id DESC`, params);
    return rows.map(mapBookRow);
  }

  const { books } = getState();
  return books.filter((b) => {
    const matchesCat = !cat || b.category === cat;
    const matchesSearch = !q || [
      String(b.id),
      b.isbn,
      b.name,
      b.author,
      b.category,
      b.publisher
    ].some((field) => field.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });
}

async function getBookById(id) {
  const bookId = Number(id);
  if (isDatabaseConfigured()) {
    const rows = await query(`SELECT * FROM books WHERE id = ? LIMIT 1`, [bookId]);
    if (!rows.length) throw new ApiError(404, 'Book not found.');
    return mapBookRow(rows[0]);
  }

  const { books } = getState();
  const book = books.find((b) => b.id === bookId);
  if (!book) throw new ApiError(404, 'Book not found.');
  return book;
}

async function createBook(payload) {
  const clean = validateBookPayload(payload);

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const dup = await query(
        `SELECT id FROM books WHERE LOWER(isbn) = LOWER(?) LIMIT 1`,
        [clean.isbn],
        conn
      );
      if (dup.length) {
        throw new ApiError(409, 'A book with this ISBN already exists.');
      }

      const result = await query(
        `INSERT INTO books (isbn, book_name, author, category, publisher, total_quantity, available_quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [clean.isbn, clean.name, clean.author, clean.category, clean.publisher, clean.totalQuantity, clean.availableQuantity],
        conn
      );

      const book = { id: Number(result.insertId), ...clean };
      await recordActivityDb('book', `Added book "${book.name}" (${book.totalQuantity} copies)`, conn);
      return book;
    });
  }

  const state = getState();
  if (state.books.some((b) => b.isbn.toLowerCase() === clean.isbn.toLowerCase())) {
    throw new ApiError(409, 'A book with this ISBN already exists.');
  }

  const book = {
    id: state.nextIds.book++,
    ...clean
  };

  state.books.unshift(book);
  recordActivity('book', `Added book "${book.name}" (${book.totalQuantity} copies)`);
  return book;
}

async function updateBook(id, payload) {
  const bookId = Number(id);

  if (isDatabaseConfigured()) {
    return withTransaction(async (conn) => {
      const rows = await query(`SELECT * FROM books WHERE id = ? FOR UPDATE`, [bookId], conn);
      if (!rows.length) throw new ApiError(404, 'Book not found.');

      const existing = mapBookRow(rows[0]);
      const clean = validateBookPayload(payload, existing);

      const dup = await query(
        `SELECT id FROM books WHERE id <> ? AND LOWER(isbn) = LOWER(?) LIMIT 1`,
        [bookId, clean.isbn],
        conn
      );
      if (dup.length) {
        throw new ApiError(409, 'Another book already uses this ISBN.');
      }

      await query(
        `UPDATE books
         SET isbn = ?, book_name = ?, author = ?, category = ?, publisher = ?, total_quantity = ?, available_quantity = ?
         WHERE id = ?`,
        [clean.isbn, clean.name, clean.author, clean.category, clean.publisher, clean.totalQuantity, clean.availableQuantity, bookId],
        conn
      );

      await recordActivityDb('book', `Updated book "${clean.name}"`, conn);
      return { id: bookId, ...clean };
    });
  }

  const state = getState();
  const idx = state.books.findIndex((b) => b.id === bookId);
  if (idx === -1) throw new ApiError(404, 'Book not found.');

  const existing = state.books[idx];
  const clean = validateBookPayload(payload, existing);

  if (state.books.some((b) => b.id !== existing.id && b.isbn.toLowerCase() === clean.isbn.toLowerCase())) {
    throw new ApiError(409, 'Another book already uses this ISBN.');
  }

  state.books[idx] = { id: existing.id, ...clean };
  recordActivity('book', `Updated book "${clean.name}"`);
  return state.books[idx];
}

async function deleteBook(id) {
  const bookId = Number(id);

  if (isDatabaseConfigured()) {
    try {
      return await withTransaction(async (conn) => {
        const rows = await query(`SELECT * FROM books WHERE id = ? FOR UPDATE`, [bookId], conn);
        if (!rows.length) throw new ApiError(404, 'Book not found.');
        const target = mapBookRow(rows[0]);

        const active = await query(
          `SELECT id FROM book_issues WHERE book_id = ? AND status = 'Issued' LIMIT 1`,
          [bookId],
          conn
        );
        if (active.length) {
          throw new ApiError(400, 'Cannot delete a book that currently has active issued copies.');
        }

        await query(`DELETE FROM books WHERE id = ?`, [bookId], conn);
        await recordActivityDb('book', `Removed book "${target.name}" from catalog`, conn);
        return { deletedId: bookId };
      });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new ApiError(400, 'Cannot delete this book because it has borrowing or fine history records.');
      }
      throw err;
    }
  }

  const state = getState();
  const target = state.books.find((b) => b.id === bookId);
  if (!target) throw new ApiError(404, 'Book not found.');

  const hasActiveIssue = state.issues.some((i) => i.bookId === bookId && i.status === 'Issued');
  if (hasActiveIssue) {
    throw new ApiError(400, 'Cannot delete a book that currently has active issued copies.');
  }

  state.books = state.books.filter((b) => b.id !== bookId);
  recordActivity('book', `Removed book "${target.name}" from catalog`);
  return { deletedId: bookId };
}

module.exports = {
  listBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook
};
