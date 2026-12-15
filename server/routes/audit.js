const router = require('express').Router();
const { Audit } = require('../models');
const { auth } = require('../middleware/auth');

router.get('/me', auth(['patient']), async (req, res) => {
  res.json(await Audit.find({ patient: req.user._id }).sort({ createdAt: -1 }).limit(50));
});

module.exports = router;