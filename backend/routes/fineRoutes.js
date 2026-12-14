'use strict';

const express = require('express');
const fineController = require('../controllers/fineController');
const { authenticateAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateAdmin);
router.get('/', fineController.list);
router.put('/config', fineController.updateRate);
router.post('/:id/pay', fineController.pay);

module.exports = router;
