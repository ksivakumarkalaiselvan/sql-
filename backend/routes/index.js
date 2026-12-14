'use strict';

const express = require('express');
const authRoutes = require('./authRoutes');
const bookRoutes = require('./bookRoutes');
const studentRoutes = require('./studentRoutes');
const circulationRoutes = require('./circulationRoutes');
const fineRoutes = require('./fineRoutes');
const reportRoutes = require('./reportRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/books', bookRoutes);
router.use('/students', studentRoutes);
router.use('/', circulationRoutes);
router.use('/fines', fineRoutes);
router.use('/', reportRoutes);

module.exports = router;
