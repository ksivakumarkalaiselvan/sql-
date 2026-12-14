'use strict';

const studentService = require('../services/studentService');

async function list(req, res, next) {
  try {
    const students = await studentService.listStudents({ search: req.query.search });
    res.json({ success: true, students });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const student = await studentService.getStudentById(req.params.id);
    res.json({ success: true, student });
  } catch (err) {
    next(err);
  }
}

async function history(req, res, next) {
  try {
    const data = await studentService.getStudentBorrowingHistory(req.params.id);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const student = await studentService.createStudent(req.body || {});
    res.status(201).json({ success: true, student });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const student = await studentService.updateStudent(req.params.id, req.body || {});
    res.json({ success: true, student });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await studentService.deleteStudent(req.params.id);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getById, history, create, update, remove };
