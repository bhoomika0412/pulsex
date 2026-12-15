const router = require('express').Router();
const { Record, Audit } = require('../models');
const { auth, activeConsent } = require('../middleware/auth');

// keyword -> [validity in days, approx cost in INR]
const RULES = [
  ['hba1c', 90, 600],
  ['sugar', 3, 150],
  ['glucose', 3, 150],
  ['ecg', 7, 400],
  ['echo', 180, 2000],
  ['lipid', 90, 700],
  ['blood', 7, 500],
  ['x-ray', 30, 500],
];
const ruleFor = (name) => {
  const n = name.toLowerCase();
  const r = RULES.find(([k]) => n.includes(k));
  return r ? { key: r[0], days: r[1], cost: r[2] } : { key: n, days: 30, cost: 500 };
};

// Check duplicate before ordering
router.post('/check', auth(['doctor']), async (req, res) => {
  const { patientId, testName } = req.body;
  if (!(await activeConsent(req.user._id, patientId)))
    return res.status(403).json({ msg: 'No active consent' });

  const rule = ruleFor(testName);
  const since = new Date(Date.now() - rule.days * 86400000);
  const rec = await Record.findOne({
    patient: patientId,
    testName: new RegExp(rule.key, 'i'),
    date: { $gte: since },
  }).select('-image').sort({ date: -1 });

  if (!rec) return res.json({ duplicate: false });
  const daysAgo = Math.floor((Date.now() - new Date(rec.date)) / 86400000);
  res.json({ duplicate: true, record: rec, daysAgo, cost: rule.cost });
});

// Place order (logged in audit)
router.post('/', auth(['doctor']), async (req, res) => {
  const { patientId, testName, override } = req.body;
  if (!(await activeConsent(req.user._id, patientId)))
    return res.status(403).json({ msg: 'No active consent' });
  await Audit.create({
    patient: patientId, doctor: req.user._id,
    doctorName: req.user.name, hospital: req.user.hospital,
    action: override ? 'ordered (override)' : 'ordered', detail: testName,
  });
  res.json({ ok: true });
});

module.exports = router;