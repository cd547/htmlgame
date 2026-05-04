const express = require('express');
const cors = require('cors');
const path = require('path');
const initDb = require('./db/init');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/games', express.static(path.join(__dirname, '..', 'games')));

initDb;

const gameRoutes = require('./routes/game');
const assetRoutes = require('./routes/asset');
const saveRoutes = require('./routes/save');

app.use('/api/games', gameRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/saves', saveRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});