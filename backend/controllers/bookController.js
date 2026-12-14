'use strict';

const bookService = require('../services/bookService');

async function list(req, res, next) {
  try {
    const books = await bookService.listBooks({
      search: req.query.search,
      category: req.query.category
    });
    res.json({ success: true, books });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const book = await bookService.getBookById(req.params.id);
    res.json({ success: true, book });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const book = await bookService.createBook(req.body || {});
    res.status(201).json({ success: true, book });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const book = await bookService.updateBook(req.params.id, req.body || {});
    res.json({ success: true, book });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await bookService.deleteBook(req.params.id);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getById, create, update, remove };
