require('node:dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors({ origin: true, maxAge: 86400 }));
app.use(express.json({ limit: '10mb' }));

app.get('/', (_, res) => res.send('AyuHealth API running'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/records', require('./routes/records'));
app.use('/api/consent', require('./routes/consent'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/summary', require('./routes/summary'));

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Mongo connected');
    app.listen(process.env.PORT || 5000, () => console.log('Server up'));
  })
  .catch((e) => console.error(e));