const router = require('express').Router();
const { Record, Image, Audit } = require('../models');
const { auth, activeConsent } = require('../middleware/auth');

const CATS = ['Prescription', 'Lab Test', 'ECG', 'Echo', 'Imaging'];

const PROMPT = `You are reading a photo of a medical report. Return ONLY a JSON object with these keys:
"category": one of "Prescription", "Lab Test", "ECG", "Echo", "Imaging"
"testName": short standard name, e.g. "HbA1c", "Blood Sugar", "Lipid Profile", "ECG", "Echocardiography", "CBC", "X-Ray Chest", or the medicine names for a prescription
"hospital": hospital or lab name printed on the report, or "Unknown"
"date": report date as YYYY-MM-DD, or "" if not visible
"notes": one line with the key results, e.g. "HbA1c 7.2%, LDL 130"
If the image is not a medical report, return {"error":"not a medical report"}.`;

// Sends the photo to the chosen AI and returns the reply text
async function askAI(image) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const [meta, b64] = image.split(',');
  const mime = meta.match(/data:(.*);base64/)[1];
  const signal = AbortSignal.timeout(60000);

  if (provider === 'claude') {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error('ANTHROPIC_API_KEY missing on server');
    const model = process.env.AI_MODEL || 'claude-haiku-5-5';
    console.log('SCAN calling claude', model);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 600,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mime, data: b64 } },
            { type: 'text', text: PROMPT },
          ],
        }],
      }),
    });
    const j = await r.json();
    console.log('Claude', r.status, JSON.stringify(j).slice(0, 300));
    if (!r.ok) throw new Error(j.error?.message || 'Claude API error');
    return (j.content || []).map((p) => p.text || '').join('');
  }

  if (provider === 'openai') {
    const key = process.env.AI_API_KEY;
    const base = (process.env.AI_BASE_URL || '').replace(/\/$/, '');
    const model = process.env.AI_MODEL;
    if (!key || !base || !model) throw new Error('AI_API_KEY, AI_BASE_URL or AI_MODEL missing on server');
    console.log('SCAN calling', base, model);
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: image } },
          ],
        }],
      }),
    });
    const j = await r.json();
    console.log('AI', r.status, JSON.stringify(j).slice(0, 300));
    if (!r.ok) throw new Error(j.error?.message || 'AI service error');
    return j.choices?.[0]?.message?.content || '';
  }

  // default: gemini
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY missing on server');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  console.log('SCAN calling gemini', model);
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: b64 } }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
  const j = await r.json();
  console.log('Gemini', r.status, JSON.stringify(j).slice(0, 300));
  if (!r.ok) throw new Error(j.error?.message || 'Gemini API error');
  return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
}

router.post('/', auth(['patient']), async (req, res) => {
  const { category, testName, hospital, date, notes, fileUrl } = req.body;
  const rec = await Record.create({
    patient: req.user._id, category, testName, hospital,
    date: date || new Date(), notes, fileUrl, source: 'manual',
  });
  res.json(rec);
});

router.post('/scan', auth(['patient']), async (req, res) => {
  try {
    console.log('SCAN request received');
    const { image } = req.body;
    if (!image || !image.startsWith('data:image/'))
      return res.status(400).json({ msg: 'Send a photo' });

    const text = await askAI(image);
    const found = text.match(/\{[\s\S]*\}/);
    if (!found) throw new Error('AI did not return JSON');
    const d = JSON.parse(found[0]);
    if (d.error) return res.status(422).json({ msg: 'This does not look like a medical report' });

    const when = d.date && !isNaN(new Date(d.date)) ? new Date(d.date) : new Date();
    const rec = await Record.create({
      patient: req.user._id,
      category: CATS.includes(d.category) ? d.category : 'Lab Test',
      testName: d.testName || 'Medical report',
      hospital: d.hospital || 'Unknown',
      date: when,
      notes: d.notes || '',
      hasImage: true,
      source: 'ai-scan',
    });
    await Image.create({ record: rec._id, patient: req.user._id, data: image });
    res.json(rec);
  } catch (e) {
    console.error('SCAN error', e);
    res.status(500).json({ msg: 'Scan failed: ' + e.message });
  }
});

router.get('/me', auth(['patient']), async (req, res) => {
  res.json(
    await Record.find({ patient: req.user._id }).select('-image').sort({ date: -1 }).limit(500).lean()
  );
});

router.get('/patient/:patientId', auth(['doctor']), async (req, res) => {
  const consent = await activeConsent(req.user._id, req.params.patientId);
  if (!consent) return res.status(403).json({ msg: 'No active consent' });
  await Audit.create({
    patient: req.params.patientId, doctor: req.user._id,
    doctorName: req.user.name, hospital: req.user.hospital,
    action: 'viewed', detail: 'Medical records',
  });
  res.json(
    await Record.find({ patient: req.params.patientId }).select('-image').sort({ date: -1 }).limit(500).lean()
  );
});

router.get('/:id/image', auth(), async (req, res) => {
  const rec = await Record.findById(req.params.id).select('-image').lean();
  if (!rec) return res.status(404).json({ msg: 'Not found' });
  if (req.user.role === 'patient') {
    if (String(rec.patient) !== String(req.user._id)) return res.status(403).json({ msg: 'Forbidden' });
  } else {
    if (!(await activeConsent(req.user._id, rec.patient))) return res.status(403).json({ msg: 'No active consent' });
    await Audit.create({
      patient: rec.patient, doctor: req.user._id,
      doctorName: req.user.name, hospital: req.user.hospital,
      action: 'opened report', detail: rec.testName,
    });
  }
  const img = await Image.findOne({ record: rec._id }).lean();
  let data = img?.data;
  if (!data) {
    const old = await Record.findById(rec._id).select('image').lean(); // legacy records
    data = old?.image;
  }
  res.json({ image: data || null });
});

module.exports = router;