const router = require('express').Router();
const { User, Consent } = require('../models');
const { auth } = require('../middleware/auth');

const computeStatus = (c) => {
  if (!c) return 'none';
  if (c.status === 'approved' && c.expiresAt < new Date()) return 'expired';
  return c.status;
};

// Doctor: look up patient + consent status
router.get('/status/:healthId', auth(['doctor']), async (req, res) => {
  const patient = await User.findOne({ healthId: req.params.healthId, role: 'patient' });
  if (!patient) return res.status(404).json({ msg: 'Patient not found' });
  const c = await Consent.findOne({ doctor: req.user._id, patient: patient._id }).sort({ createdAt: -1 });
  res.json({
    patient: { _id: patient._id, name: patient.name, healthId: patient.healthId },
    status: computeStatus(c),
    expiresAt: c?.expiresAt,
  });
});

// Doctor: request access
router.post('/request', auth(['doctor']), async (req, res) => {
  const patient = await User.findOne({ healthId: req.body.healthId, role: 'patient' });
  if (!patient) return res.status(404).json({ msg: 'Patient not found' });
  const last = await Consent.findOne({ doctor: req.user._id, patient: patient._id }).sort({ createdAt: -1 });
  const s = computeStatus(last);
  if (s === 'pending' || s === 'approved') return res.json(last);
  res.json(await Consent.create({ doctor: req.user._id, patient: patient._id }));
});

// Patient: list requests
router.get('/mine', auth(['patient']), async (req, res) => {
  const list = await Consent.find({ patient: req.user._id })
    .populate('doctor', 'name hospital')
    .sort({ createdAt: -1 });
  res.json(list);
});

// Patient: approve / deny / revoke
router.put('/:id', auth(['patient']), async (req, res) => {
  const c = await Consent.findOne({ _id: req.params.id, patient: req.user._id });
  if (!c) return res.status(404).json({ msg: 'Not found' });
  const { action } = req.body;
  if (action === 'approve') {
    c.status = 'approved';
    c.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  } else if (action === 'deny') c.status = 'denied';
  else if (action === 'revoke') c.status = 'revoked';
  await c.save();
  res.json(c);
});

module.exports = router;