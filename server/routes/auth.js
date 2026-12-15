const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { auth } = require('../middleware/auth');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const rand4 = () => String(Math.floor(1000 + Math.random() * 9000));
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const clean = (u) => ({
  _id: u._id, name: u.name, email: u.email, role: u.role,
  healthId: u.healthId, hospital: u.hospital,
});

// every patient gets a unique Health ID
async function newHealthId() {
  for (let i = 0; i < 10; i++) {
    const id = `91-${rand4()}-${rand4()}-${rand4()}`;
    if (!(await User.exists({ healthId: id }))) return id;
  }
  throw new Error('Could not generate a Health ID, try again');
}

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = req.body.role;
    const hospital = String(req.body.hospital || '').trim();

    if (!name) return res.status(400).json({ msg: 'Name is required' });
    if (!EMAIL.test(email)) return res.status(400).json({ msg: 'Enter a valid email' });
    if (password.length < 6) return res.status(400).json({ msg: 'Password must be at least 6 characters' });
    if (!['patient', 'doctor'].includes(role)) return res.status(400).json({ msg: 'Choose patient or doctor' });
    if (role === 'doctor' && !hospital) return res.status(400).json({ msg: 'Hospital name is required for doctors' });
    if (await User.findOne({ email })) return res.status(400).json({ msg: 'Email already used' });

    const user = await User.create({
      name, email, role,
      hospital: role === 'doctor' ? hospital : undefined,
      password: await bcrypt.hash(password, 10),
      healthId: role === 'patient' ? await newHealthId() : undefined,
    });
    res.json({ token: sign(user), user: clean(user) });
  } catch (e) {
    res.status(500).json({ msg: e.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(400).json({ msg: 'Invalid email or password' });
    if (req.body.role && user.role !== req.body.role)
      return res.status(400).json({ msg: `This is a ${user.role} account. Switch to the ${user.role} tab.` });
    res.json({ token: sign(user), user: clean(user) });
  } catch (e) {
    res.status(500).json({ msg: e.message });
  }
});

router.get('/me', auth(), (req, res) => res.json(clean(req.user)));

module.exports = router;