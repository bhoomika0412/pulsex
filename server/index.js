require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.send('PulseX API is running'));
app.get('/api/health', (req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 })
);

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('DB connected'))
  .catch(console.error);

app.listen(process.env.PORT || 5000, () => console.log('Server running'));