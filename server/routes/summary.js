const router = require('express').Router();
const { User, Record, Audit } = require('../models');
const { auth, activeConsent } = require('../middleware/auth');

const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const toList = (v) => {
  const arr = Array.isArray(v) ? v : String(v || '').split(/[,\n]/);
  return [...new Set(arr.map((s) => String(s).trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
};

const pick = (r) =>
  r ? { testName: r.testName, hospital: r.hospital, date: r.date, notes: r.notes } : null;

async function build(patientId) {
  const [p, recs] = await Promise.all([
    User.findById(patientId).select('name healthId profile').lean(),
    Record.find({ patient: patientId })
      .select('category testName hospital date notes')
      .sort({ date: -1 })
      .limit(500)
      .lean(),
  ]);
  if (!p) return null;
  const pr = p.profile || {};
  const latest = (cat) => recs.find((r) => r.category === cat);
  return {
    patient: { name: p.name, healthId: p.healthId },
    profile: {
      bloodGroup: pr.bloodGroup || '',
      conditions: pr.conditions || [],
      allergies: pr.allergies || [],
      medications: pr.medications || [],
      emergencyName: pr.emergencyName || '',
      emergencyPhone: pr.emergencyPhone || '',
    },
    latestECG: pick(latest('ECG')),
    latestEcho: pick(latest('Echo')),
    latestPrescription: pick(latest('Prescription')),
    totalRecords: recs.length,
  };
}

// patient views and edits their own profile
router.get('/me', auth(['patient']), async (req, res) => {
  res.json(await build(req.user._id));
});

router.put('/profile', auth(['patient']), async (req, res) => {
  const bloodGroup = String(req.body.bloodGroup || '').trim();
  if (bloodGroup && !BLOOD.includes(bloodGroup))
    return res.status(400).json({ msg: 'Choose a valid blood group' });

  let phone = String(req.body.emergencyPhone || '').replace(/\D/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (phone && !/^[6-9]\d{9}$/.test(phone))
    return res.status(400).json({ msg: 'Enter a valid 10-digit emergency contact number' });

  await User.updateOne(
    { _id: req.user._id },
    {
      $set: {
        profile: {
          bloodGroup,
          conditions: toList(req.body.conditions),
          allergies: toList(req.body.allergies),
          medications: toList(req.body.medications),
          emergencyName: String(req.body.emergencyName || '').trim().slice(0, 60),
          emergencyPhone: phone,
        },
      },
    }
  );
  res.json({ ok: true });
});

// doctor views the summary, only with active consent, and it is logged
router.get('/patient/:patientId', auth(['doctor']), async (req, res) => {
  try {
    if (!(await activeConsent(req.user._id, req.params.patientId)))
      return res.status(403).json({ msg: 'No active consent' });
    const out = await build(req.params.patientId);
    if (!out) return res.status(404).json({ msg: 'Patient not found' });
    await Audit.create({
      patient: req.params.patientId, doctor: req.user._id,
      doctorName: req.user.name, hospital: req.user.hospital,
      action: 'viewed', detail: 'Emergency summary',
    });
    res.json(out);
  } catch {
    res.status(400).json({ msg: 'Bad request' });
  }
});

module.exports = router;