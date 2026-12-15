const jwt = require('jsonwebtoken');
const { User, Consent } = require('../models');

const cache = new Map(); // userId -> { user, at }
const TTL = 60 * 1000;

exports.auth = (roles = []) => async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    let hit = cache.get(id);
    if (!hit || Date.now() - hit.at > TTL) {
      const user = await User.findById(id).select('-password').lean();
      if (!user) {
        cache.delete(id);
        return res.status(401).json({ msg: 'Unauthorized' });
      }
      hit = { user, at: Date.now() };
      cache.set(id, hit);
    }
    req.user = hit.user;
    if (roles.length && !roles.includes(req.user.role))
      return res.status(403).json({ msg: 'Forbidden' });
    next();
  } catch {
    res.status(401).json({ msg: 'Unauthorized' });
  }
};

exports.activeConsent = (doctorId, patientId) =>
  Consent.findOne({
    doctor: doctorId,
    patient: patientId,
    status: 'approved',
    expiresAt: { $gt: new Date() },
  });