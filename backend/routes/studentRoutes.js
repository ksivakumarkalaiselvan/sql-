'use strict';

const express = require('express');
const studentController = require('../controllers/studentController');
const { authenticateAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateAdmin);
router.get('/', studentController.list);
router.get('/:id', studentController.getById);
router.get('/:id/history', studentController.history);
router.post('/', studentController.create);
router.put('/:id', studentController.update);
router.delete('/:id', studentController.remove);

module.exports = router;
