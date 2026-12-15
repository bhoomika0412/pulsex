const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (m) => ({ type: Schema.Types.ObjectId, ref: m });

const User = mongoose.model('User', new Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, enum: ['patient', 'doctor'] },
  healthId: { type: String, unique: true, sparse: true },
  hospital: String,
  profile: {
    bloodGroup: String,
    conditions: [String],
    allergies: [String],
    medications: [String],
    emergencyName: String,
    emergencyPhone: String,
  },
}, { timestamps: true }));

const recordSchema = new Schema({
  patient: ref('User'),
  category: String,
  testName: String,
  hospital: String,
  date: Date,
  notes: String,
  fileUrl: String,
  image: String, // legacy: old records kept the photo here
  hasImage: Boolean,
  source: String,
}, { timestamps: true });
recordSchema.index({ patient: 1, date: -1 });
const Record = mongoose.model('Record', recordSchema);

// report photos live in their own collection so record lists stay small and fast
const Image = mongoose.model('Image', new Schema({
  record: { ...ref('Record'), index: true },
  patient: ref('User'),
  data: String,
}, { timestamps: true }));

const consentSchema = new Schema({
  patient: ref('User'),
  doctor: ref('User'),
  scope: { type: String, default: 'All records' },
  status: { type: String, default: 'pending' },
  expiresAt: Date,
}, { timestamps: true });
consentSchema.index({ patient: 1, createdAt: -1 });
consentSchema.index({ doctor: 1, patient: 1, createdAt: -1 });
const Consent = mongoose.model('Consent', consentSchema);

const auditSchema = new Schema({
  patient: ref('User'),
  doctor: ref('User'),
  doctorName: String,
  hospital: String,
  action: String,
  detail: String,
}, { timestamps: true });
auditSchema.index({ patient: 1, createdAt: -1 });
const Audit = mongoose.model('Audit', auditSchema);

module.exports = { User, Record, Image, Consent, Audit };