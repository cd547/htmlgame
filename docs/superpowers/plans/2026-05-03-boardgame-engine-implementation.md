# 桌游游戏引擎实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现一个前后端分离的桌游游戏引擎，支持游戏开发（脚本编辑、物品管理、素材上传、剧情可视化）和游戏运行（多人本地游戏、语音朗读、存档管理）。

**Architecture:** 采用前后端分离架构，后端使用 Node.js + Express + SQLite，前端使用模块化 JavaScript。核心模块包括：游戏引擎、脚本加载器、玩家管理器、事件系统、随机引擎、语音引擎、日志系统。

**Tech Stack:** Node.js, Express, SQLite (better-sqlite3), HTML/CSS/JS (ES Modules), Web Speech API

---

## 第一阶段：后端基础设施

### Task 1: 项目初始化与数据库设计

**Files:**
- Create: `package.json`
- Create: `server/index.js`
- Create: `server/db/init.js`
- Create: `server/db/schema.sql`

- [ ] **Step 1: 创建 package.json 并安装依赖**

```bash
npm init -y
npm install express better-sqlite3 cors multer uuid
```

- [ ] **Step 2: 创建数据库初始化脚本 server/db/init.js**

```javascript
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '../database/games.db');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// 读取并执行 schema
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
db.exec(schema);

console.log('数据库初始化完成');
module.exports = db;
```

- [ ] **Step 3: 创建数据库表结构 server/db/schema.sql**

```sql
-- 游戏表
CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    version TEXT DEFAULT '1.0.0',
    description TEXT,
    min_players INTEGER DEFAULT 2,
    max_players INTEGER DEFAULT 8,
    script TEXT,
    status TEXT DEFAULT 'draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 物品表
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    stackable INTEGER DEFAULT 1,
    max_stack INTEGER DEFAULT 99,
    icon TEXT,
    effects TEXT,
    use_random_results TEXT,
    passive_effects TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- 素材表
CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    type TEXT NOT NULL,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL,
    size INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- 存档表
CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    save_name TEXT NOT NULL,
    player_count INTEGER,
    round_number INTEGER,
    current_node TEXT,
    players TEXT,
    game_state TEXT,
    random_seed INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- 用户表 (可选)
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'developer',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

- [ ] **Step 4: 创建 Express 服务器 server/index.js**

```javascript
const express = require('express');
const cors = require('cors');
const path = require('path');
const initDb = require('./db/init');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// 初始化数据库
initDb;

// 路由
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
```

- [ ] **Step 5: 启动服务器测试**

```bash
node server/index.js
```

预期输出：服务器启动成功

---

### Task 2: 后端 API 实现

**Files:**
- Create: `server/routes/game.js`
- Create: `server/routes/asset.js`
- Create: `server/routes/save.js`
- Create: `server/utils/file.js`

- [ ] **Step 1: 创建游戏路由 server/routes/game.js**

```javascript
const express = require('express');
const router = express.Router();
const db = require('../db/init');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

// 获取游戏列表
router.get('/', (req, res) => {
    const games = db.prepare('SELECT id, name, version, description, status, created_at FROM games ORDER BY created_at DESC').all();
    res.json(games);
});

// 获取游戏详情
router.get('/:id', (req, res) => {
    const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    res.json(game);
});

// 创建新游戏
router.post('/', (req, res) => {
    const { name, description, minPlayers, maxPlayers, script } = req.body;
    const id = uuidv4();
    
    const stmt = db.prepare(`
        INSERT INTO games (id, name, description, min_players, max_players, script)
        VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, name, description || '', minPlayers || 2, maxPlayers || 8, JSON.stringify(script || {}));
    
    res.json({ id, name });
});

// 更新游戏
router.put('/:id', (req, res) => {
    const { name, description, script, status } = req.body;
    
    const stmt = db.prepare(`
        UPDATE games SET name = ?, description = ?, script = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `);
    
    const result = stmt.run(name, description, JSON.stringify(script), status, req.params.id);
    
    if (result.changes === 0) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json({ success: true });
});

// 删除游戏
router.delete('/:id', (req, res) => {
    const result = db.prepare('DELETE FROM games WHERE id = ?').run(req.params.id);
    
    if (result.changes === 0) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json({ success: true });
});

module.exports = router;
```

- [ ] **Step 2: 创建素材路由 server/routes/asset.js**

```javascript
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db/init');
const { v4: uuidv4 } = require('uuid');

// 配置上传
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const gameId = req.params.gameId || req.body.gameId;
        const uploadDir = path.join(__dirname, '../../games', gameId, 'assets', file.mimetype.startsWith('image') ? 'images' : file.mimetype.startsWith('audio') ? 'audio' : 'video');
        
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({ storage });

// 获取素材列表
router.get('/:gameId', (req, res) => {
    const assets = db.prepare('SELECT * FROM assets WHERE game_id = ?').all(req.params.gameId);
    res.json(assets);
});

// 上传素材
router.post('/:gameId', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '未上传文件' });
    }
    
    const { gameId } = req.params;
    const { type } = req.body;
    
    const ext = path.extname(req.file.originalname).toLowerCase();
    const fileType = type || (ext.match(/\.(jpg|jpeg|png|gif|svg)$/) ? 'image' : ext.match(/\.(mp3|wav|ogg)$/) ? 'audio' : 'video');
    
    const stmt = db.prepare(`
        INSERT INTO assets (game_id, type, filename, filepath, size)
        VALUES (?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        gameId,
        fileType,
        req.file.filename,
        req.file.path,
        req.file.size
    );
    
    res.json({
        id: result.lastInsertRowid,
        filename: req.file.filename,
        filepath: `/games/${gameId}/assets/${fileType === 'image' ? 'images' : fileType === 'audio' ? 'audio' : 'video'}/${req.file.filename}`
    });
});

// 删除素材
router.delete('/:id', (req, res) => {
    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
    
    if (asset && fs.existsSync(asset.filepath)) {
        fs.unlinkSync(asset.filepath);
    }
    
    db.prepare('DELETE FROM assets WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

module.exports = router;
```

- [ ] **Step 3: 创建存档路由 server/routes/save.js**

```javascript
const express = require('express');
const router = express.Router();
const db = require('../db/init');

// 获取存档列表
router.get('/', (req, res) => {
    const { gameId } = req.query;
    let sql = 'SELECT * FROM saves';
    let params = [];
    
    if (gameId) {
        sql += ' WHERE game_id = ?';
        params.push(gameId);
    }
    
    sql += ' ORDER BY created_at DESC';
    
    const saves = db.prepare(sql).all(...params);
    res.json(saves);
});

// 获取存档详情
router.get('/:id', (req, res) => {
    const save = db.prepare('SELECT * FROM saves WHERE id = ?').get(req.params.id);
    
    if (!save) {
        return res.status(404).json({ error: '存档不存在' });
    }
    
    res.json(save);
});

// 创建存档
router.post('/', (req, res) => {
    const { gameId, saveName, playerCount, roundNumber, currentNode, players, gameState, randomSeed } = req.body;
    
    const stmt = db.prepare(`
        INSERT INTO saves (game_id, save_name, player_count, round_number, current_node, players, game_state, random_seed)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        gameId,
        saveName,
        playerCount,
        roundNumber,
        currentNode,
        JSON.stringify(players),
        JSON.stringify(gameState),
        randomSeed
    );
    
    res.json({ id: result.lastInsertRowid, saveName });
});

// 更新存档
router.put('/:id', (req, res) => {
    const { saveName, roundNumber, currentNode, players, gameState } = req.body;
    
    const stmt = db.prepare(`
        UPDATE saves SET save_name = ?, round_number = ?, current_node = ?, players = ?, game_state = ?
        WHERE id = ?
    `);
    
    stmt.run(saveName, roundNumber, currentNode, JSON.stringify(players), JSON.stringify(gameState), req.params.id);
    res.json({ success: true });
});

// 删除存档
router.delete('/:id', (req, res) => {
    db.prepare('DELETE FROM saves WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

module.exports = router;
```

---

## 第二阶段：前端核心引擎

### Task 3: 游戏引擎核心模块

**Files:**
- Create: `frontend/src/engine/GameEngine.js`
- Create: `frontend/src/engine/ScriptLoader.js`
- Create: `frontend/src/engine/PlayerManager.js`
- Create: `frontend/src/engine/EventSystem.js`
- Create: `frontend/src/engine/RandomEngine.js`

- [ ] **Step 1: 创建随机引擎 frontend/src/engine/RandomEngine.js**

```javascript
export class RandomEngine {
    constructor() {
        this.seed = null;
        this.mt = null;
    }
    
    // 设置随机种子
    setSeed(seed) {
        this.seed = seed;
        this.mt = this.createMT(seed);
    }
    
    // 生成随机种子
    generateSeed() {
        return Math.floor(Math.random() * 2147483647);
    }
    
    // 创建梅森旋转算法
    createMT(seed) {
        const mt = new Array(624);
        mt[0] = seed;
        for (let i = 1; i < 624; i++) {
            mt[i] = (1812433253 * (mt[i-1] ^ (mt[i-1] >>> 30)) + i) >>> 0;
        }
        return mt;
    }
    
    // 生成随机数
    random() {
        if (!this.mt) {
            return Math.random();
        }
        
        let y;
        const { mt } = this;
        const N = 624;
        const M = 397;
        
        if (this.index >= N) {
            for (let i = 0; i < N - M; i++) {
                y = (mt[i] & 0x80000000) | (mt[i+1] & 0x7fffffff);
                mt[i] = mt[i + M] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            }
            for (let i = N - M; i < N - 1; i++) {
                y = (mt[i] & 0x80000000) | (mt[i+1] & 0x7fffffff);
                mt[i] = mt[i + M - N] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            }
            y = (mt[N-1] & 0x80000000) | (mt[0] & 0x7fffffff);
            mt[N-1] = mt[M-1] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            this.index = 0;
        }
        
        y = mt[this.index++];
        y ^= (y >>> 11);
        y ^= (y << 7) & 0x9d2c5680;
        y ^= (y << 15) & 0xefc60000;
        y ^= (y >>> 18);
        
        return (y >>> 0) / 4294967296;
    }
    
    // 加权随机选择
    weightedRandom(results) {
        const total = results.reduce((sum, r) => sum + r.weight, 0);
        const random = this.random() * total;
        
        let sum = 0;
        for (const result of results) {
            sum += result.weight;
            if (random < sum) {
                return result;
            }
        }
        return results[results.length - 1];
    }
    
    // 范围随机
    range(min, max) {
        return Math.floor(this.random() * (max - min + 1)) + min;
    }
    
    // 方差随机
    variance(base, variance) {
        return base + Math.floor(this.random() * (variance * 2 + 1)) - variance;
    }
    
    // 解析值（支持固定值、范围、方差）
    parseValue(value) {
        if (typeof value === 'number') {
            return value;
        }
        if (typeof value === 'object') {
            if (value.min !== undefined && value.max !== undefined) {
                return this.range(value.min, value.max);
            }
            if (value.base !== undefined) {
                return this.variance(value.base, value.variance || 0);
            }
        }
        return 0;
    }
}
```

- [ ] **Step 2: 创建玩家管理器 frontend/src/engine/PlayerManager.js**

```javascript
export class PlayerManager {
    constructor() {
        this.players = [];
    }
    
    // 添加玩家
    addPlayer(name) {
        const id = `player-${this.players.length + 1}`;
        const order = this.players.length + 1;
        
        this.players.push({
            id,
            name,
            order,
            attributes: {},
            inventory: [],
            statusEffects: []
        });
        
        return id;
    }
    
    // 初始化玩家属性
    initAttributes(attributeDefs) {
        for (const player of this.players) {
            player.attributes = {};
            for (const attr of attributeDefs) {
                player.attributes[attr.id] = attr.default || 0;
            }
        }
    }
    
    // 获取玩家
    getPlayer(id) {
        return this.players.find(p => p.id === id);
    }
    
    // 获取所有玩家
    getAllPlayers() {
        return this.players;
    }
    
    // 更新玩家属性
    updateAttribute(playerId, attribute, value) {
        const player = this.getPlayer(playerId);
        if (!player || player.attributes[attribute] === undefined) return;
        
        player.attributes[attribute] = Math.max(0, player.attributes[attribute] + value);
    }
    
    // 设置玩家属性（绝对值）
    setAttribute(playerId, attribute, value) {
        const player = this.getPlayer(playerId);
        if (!player) return;
        
        player.attributes[attribute] = value;
    }
    
    // 添加物品
    addItem(playerId, itemId, quantity = 1) {
        const player = this.getPlayer(playerId);
        if (!player) return;
        
        const existing = player.inventory.find(i => i.itemId === itemId);
        if (existing) {
            existing.quantity += quantity;
        } else {
            player.inventory.push({ itemId, quantity });
        }
    }
    
    // 移除物品
    removeItem(playerId, itemId, quantity = 1) {
        const player = this.getPlayer(playerId);
        if (!player) return false;
        
        const index = player.inventory.findIndex(i => i.itemId === itemId);
        if (index === -1) return false;
        
        const item = player.inventory[index];
        if (item.quantity <= quantity) {
            player.inventory.splice(index, 1);
        } else {
            item.quantity -= quantity;
        }
        return true;
    }
    
    // 转移物品给其他玩家
    transferItem(fromPlayerId, toPlayerId, itemId, quantity) {
        const fromPlayer = this.getPlayer(fromPlayerId);
        const toPlayer = this.getPlayer(toPlayerId);
        
        if (!fromPlayer || !toPlayer) return false;
        
        const removed = this.removeItem(fromPlayerId, itemId, quantity);
        if (removed) {
            this.addItem(toPlayerId, itemId, quantity);
            return true;
        }
        return false;
    }
    
    // 检查玩家是否存活
    isAlive(playerId) {
        const player = this.getPlayer(playerId);
        if (!player) return false;
        
        // 假设健康值为0则死亡
        return player.attributes.health > 0;
    }
    
    // 获取玩家数据（用于存档）
    toJSON() {
        return this.players.map(p => ({
            ...p,
            inventory: [...p.inventory]
        }));
    }
    
    // 从存档加载
    loadFromJSON(data) {
        this.players = data;
    }
}
```

- [ ] **Step 3: 创建事件系统 frontend/src/engine/EventSystem.js**

```javascript
export class EventSystem {
    constructor(gameEngine) {
        this.game = gameEngine;
        this.history = [];  // 节点历史
    }
    
    // 切换到节点
    goToNode(nodeId) {
        const node = this.game.getStoryNode(nodeId);
        if (!node) {
            throw new Error(`节点不存在: ${nodeId}`);
        }
        
        // 检查是否是结局节点
        if (node.isEnding) {
            this.game.setGameState('ending');
            return node;
        }
        
        this.history.push(nodeId);
        this.game.setCurrentNode(nodeId);
        
        return node;
    }
    
    // 条件跳转
    checkConditionJump(node) {
        if (!node.conditions) return null;
        
        for (const condition of node.conditions) {
            if (condition.check(this.game.getGameState())) {
                return condition.nextNode;
            }
        }
        
        return null;
    }
    
    // 获取历史节点
    getHistory() {
        return [...this.history];
    }
    
    // 获取当前节点
    getCurrentNodeId() {
        return this.history[this.history.length - 1];
    }
    
    // 清空历史
    clear() {
        this.history = [];
    }
}
```

- [ ] **Step 4: 创建脚本加载器 frontend/src/engine/ScriptLoader.js**

```javascript
export class ScriptLoader {
    constructor() {
        this.gameData = null;
    }
    
    // 加载脚本
    async load(url) {
        try {
            const response = await fetch(url);
            const module = await response.json();
            
            this.gameData = {
                meta: module.meta,
                config: module.config,
                story: module.story
            };
            
            return this.validate();
        } catch (error) {
            throw new Error(`脚本加载失败: ${error.message}`);
        }
    }
    
    // 验证脚本
    validate() {
        if (!this.gameData) {
            throw new Error('脚本未加载');
        }
        
        if (!this.gameData.meta || !this.gameData.meta.name) {
            throw new Error('脚本缺少元信息');
        }
        
        if (!this.gameData.config) {
            throw new Error('脚本缺少配置');
        }
        
        if (!this.gameData.story || !this.gameData.story.start) {
            throw new Error('脚本缺少剧情节点');
        }
        
        // 验证每个节点至少3个选项
        for (const [nodeId, node] of Object.entries(this.gameData.story)) {
            if (node.choices && node.choices.length < 3) {
                throw new Error(`节点 ${nodeId} 选项少于3个`);
            }
        }
        
        return true;
    }
    
    // 获取元信息
    getMeta() {
        return this.gameData?.meta;
    }
    
    // 获取配置
    getConfig() {
        return this.gameData?.config;
    }
    
    // 获取剧情节点
    getStoryNode(nodeId) {
        return this.gameData?.story[nodeId];
    }
    
    // 获取所有节点
    getAllNodes() {
        return this.gameData?.story || {};
    }
    
    // 获取物品定义
    getItemTypes() {
        return this.gameData?.config?.itemTypes || [];
    }
    
    // 获取玩家属性定义
    getPlayerAttributes() {
        return this.gameData?.config?.playerAttributes || [];
    }
}
```

- [ ] **Step 5: 创建游戏主引擎 frontend/src/engine/GameEngine.js**

```javascript
import { ScriptLoader } from './ScriptLoader.js';
import { PlayerManager } from './PlayerManager.js';
import { EventSystem } from './EventSystem.js';
import { RandomEngine } from './RandomEngine.js';
import { SpeechEngine } from './SpeechEngine.js';
import { GameLogger } from './GameLogger.js';

export class GameEngine {
    constructor() {
        this.loader = new ScriptLoader();
        this.players = new PlayerManager();
        this.events = new EventSystem(this);
        this.random = new RandomEngine();
        this.speech = new SpeechEngine();
        this.logger = new GameLogger();
        
        this.state = 'init';  // init, loaded, playing, paused, ending
        this.currentNodeId = null;
        this.roundNumber = 0;
        this.currentPlayerIndex = 0;
        this.gameState = {};
        this.speechEnabled = true;
    }
    
    // 加载游戏脚本
    async loadGame(gameDataUrl) {
        await this.loader.load(gameDataUrl);
        
        const meta = this.loader.getMeta();
        const config = this.loader.getConfig();
        
        // 初始化游戏状态
        this.gameState = { ...config.gameState };
        
        // 初始化语音
        if (meta.speech) {
            this.speech.setConfig(meta.speech);
            this.speechEnabled = meta.speech.enabled !== false;
        }
        
        // 初始化随机种子
        this.random.setSeed(this.random.generateSeed());
        
        this.state = 'loaded';
        this.logger.info('游戏加载完成', { name: meta.name, players: meta.minPlayers - meta.maxPlayers });
        
        return { meta, config };
    }
    
    // 设置玩家
    addPlayer(name) {
        return this.players.addPlayer(name);
    }
    
    // 初始化玩家属性
    initPlayers() {
        const attributes = this.loader.getPlayerAttributes();
        this.players.initAttributes(attributes);
    }
    
    // 开始游戏
    startGame() {
        if (this.state !== 'loaded') {
            throw new Error('游戏未加载');
        }
        
        this.initPlayers();
        this.roundNumber = 1;
        this.currentPlayerIndex = 0;
        
        // 跳转到开始节点
        this.events.goToNode('start');
        
        this.state = 'playing';
        this.logger.info('游戏开始', { round: this.roundNumber });
        
        // 触发回合开始效果
        this.triggerPassiveEffects('round_start');
        
        return this.getCurrentStoryNode();
    }
    
    // 获取当前剧情节点
    getCurrentStoryNode() {
        return this.loader.getStoryNode(this.currentNodeId);
    }
    
    // 获取当前可选项
    getCurrentChoices() {
        const node = this.getCurrentStoryNode();
        return node?.choices || [];
    }
    
    // 玩家选择
    makeChoice(playerId, choiceId) {
        const choices = this.getCurrentChoices();
        const choice = choices.find(c => c.id === choiceId);
        
        if (!choice) {
            throw new Error('无效的选择');
        }
        
        const player = this.players.getPlayer(playerId);
        this.logger.info('玩家选择', { player: player.name, choice: choice.text });
        
        let nextNodeId = choice.nextNode;
        let result = null;
        
        // 处理即时效果
        if (choice.immediateEffects) {
            this.applyEffects(playerId, choice.immediateEffects);
        }
        
        // 处理随机结果
        if (choice.randomResults) {
            result = this.random.weightedRandom(choice.randomResults);
            this.logger.change('随机结果', { outcome: result.outcome, weight: result.weight });
            
            if (result.effects) {
                this.applyEffects(playerId, result.effects);
            }
            
            // 如果有不同结果的跳转
            if (choice.nextNodes && choice.nextNodes[result.outcome]) {
                nextNodeId = choice.nextNodes[result.outcome];
            }
        }
        
        // 切换到下一节点
        if (nextNodeId) {
            const nextNode = this.events.goToNode(nextNodeId);
            
            // 检查是否结束
            if (nextNode?.isEnding) {
                this.state = 'ending';
                this.logger.info('游戏结束', { type: nextNode.endingType });
                return { ending: true, node: nextNode };
            }
        }
        
        // 触发回合结束效果
        this.triggerPassiveEffects('round_end');
        
        return {
            choice,
            result,
            nextNode: this.getCurrentStoryNode()
        };
    }
    
    // 应用效果
    applyEffects(playerId, effects) {
        for (const effect of effects) {
            if (effect.type === 'attribute') {
                const value = this.random.parseValue(effect.value);
                this.players.updateAttribute(playerId, effect.target, value);
                this.logger.change('属性变化', { player: this.players.getPlayer(playerId).name, attribute: effect.target, value });
            } else if (effect.type === 'inventory') {
                if (effect.action === 'add') {
                    const quantity = this.random.parseValue(effect.quantity || 1);
                    this.players.addItem(playerId, effect.itemId, quantity);
                    this.logger.item('获得物品', { player: this.players.getPlayer(playerId).name, item: effect.itemId, quantity });
                } else if (effect.action === 'remove') {
                    const quantity = this.random.parseValue(effect.quantity || 1);
                    this.players.removeItem(playerId, effect.itemId, quantity);
                    this.logger.item('失去物品', { player: this.players.getPlayer(playerId).name, item: effect.itemId, quantity });
                }
            }
        }
    }
    
    // 触发被动效果
    triggerPassiveEffects(trigger) {
        const itemTypes = this.loader.getItemTypes();
        
        for (const player of this.players.getAllPlayers()) {
            for (const invItem of player.inventory) {
                const itemDef = itemTypes.find(i => i.id === invItem.itemId);
                if (!itemDef?.passiveEffects) continue;
                
                for (const passive of itemDef.passiveEffects) {
                    if (passive.trigger === trigger) {
                        this.applyEffects(player.id, [passive.effect]);
                    }
                }
            }
        }
    }
    
    // 获取所有玩家
    getPlayers() {
        return this.players.getAllPlayers();
    }
    
    // 获取当前玩家
    getCurrentPlayer() {
        const players = this.players.getAllPlayers();
        return players[this.currentPlayerIndex];
    }
    
    // 切换到下一个玩家
    nextPlayer() {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.getAllPlayers().length;
        
        // 如果回到第一个玩家，回合+1
        if (this.currentPlayerIndex === 0) {
            this.roundNumber++;
            this.logger.info('回合开始', { round: this.roundNumber });
            this.triggerPassiveEffects('round_start');
        }
        
        return this.getCurrentPlayer();
    }
    
    // 获取游戏数据（用于存档）
    toJSON() {
        return {
            gameId: this.loader.getMeta().id,
            roundNumber: this.roundNumber,
            currentNode: this.currentNodeId,
            currentPlayerIndex: this.currentPlayerIndex,
            players: this.players.toJSON(),
            gameState: this.gameState,
            randomSeed: this.random.seed,
            history: this.events.getHistory()
        };
    }
    
    // 从存档加载
    loadFromJSON(data) {
        this.roundNumber = data.roundNumber;
        this.currentNodeId = data.currentNode;
        this.currentPlayerIndex = data.currentPlayerIndex;
        this.gameState = data.gameState;
        this.random.setSeed(data.randomSeed);
        this.players.loadFromJSON(data.players);
        
        this.state = 'playing';
    }
    
    // 语音控制
    speak(text) {
        if (this.speechEnabled) {
            this.speech.speak(text);
        }
    }
    
    stopSpeech() {
        this.speech.stop();
    }
    
    toggleSpeech() {
        this.speechEnabled = !this.speechEnabled;
        return this.speechEnabled;
    }
    
    setSpeechRate(rate) {
        this.speech.setRate(rate);
    }
}
```

- [ ] **Step 6: 创建语音引擎和日志系统**

```javascript
// SpeechEngine.js
export class SpeechEngine {
    constructor() {
        this.synth = window.speechSynthesis;
        this.utterance = null;
        this.config = {
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            voice: 'zh-CN'
        };
    }
    
    setConfig(config) {
        this.config = { ...this.config, ...config };
    }
    
    speak(text) {
        this.stop();
        
        this.utterance = new SpeechSynthesisUtterance(text);
        this.utterance.rate = this.config.rate;
        this.utterance.pitch = this.config.pitch;
        this.utterance.volume = this.config.volume;
        
        const voices = this.synth.getVoices();
        const zhVoice = voices.find(v => v.lang.includes('zh'));
        if (zhVoice) {
            this.utterance.voice = zhVoice;
        }
        
        this.synth.speak(this.utterance);
    }
    
    stop() {
        this.synth.cancel();
    }
    
    pause() {
        this.synth.pause();
    }
    
    resume() {
        this.synth.resume();
    }
    
    setRate(rate) {
        this.config.rate = rate;
    }
}

// GameLogger.js
export class GameLogger {
    constructor() {
        this.logs = [];
    }
    
    add(level, message, data = {}) {
        const log = {
            timestamp: new Date().toISOString(),
            level,
            message,
            ...data
        };
        this.logs.push(log);
        console.log(`[${log.timestamp}] ${message}`, data);
    }
    
    info(message, data) {
        this.add('info', message, data);
    }
    
    change(message, data) {
        this.add('change', message, data);
    }
    
    item(message, data) {
        this.add('item', message, data);
    }
    
    error(message, data) {
        this.add('error', message, data);
    }
    
    getLogs() {
        return [...this.logs];
    }
    
    clear() {
        this.logs = [];
    }
    
    export() {
        return this.logs.map(l => {
            const time = new Date(l.timestamp).toLocaleTimeString();
            return `[${time}] ${l.message} ${JSON.stringify(l)}`;
        }).join('\n');
    }
}
```

---

## 第三阶段：游戏界面

### Task 4: 游戏主界面实现

**Files:**
- Create: `frontend/index.html`
- Create: `frontend/src/ui/GameUI.js`
- Create: `frontend/src/styles/game.css`

- [ ] **Step 1: 创建主界面 HTML**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>桌游游戏引擎</title>
    <link rel="stylesheet" href="src/styles/game.css">
</head>
<body>
    <div id="app">
        <!-- 主菜单 -->
        <div id="main-menu" class="screen active">
            <h1>桌游游戏引擎</h1>
            <div class="game-list">
                <h2>选择游戏</h2>
                <div id="games-container" class="games-grid"></div>
            </div>
            <div class="save-list">
                <h2>存档管理</h2>
                <div id="saves-container"></div>
                <button id="new-game-btn" class="btn primary">新游戏</button>
                <button id="continue-btn" class="btn" disabled>继续</button>
                <button id="delete-save-btn" class="btn danger" disabled>删除</button>
            </div>
            <button id="editor-btn" class="btn secondary">开发者后台</button>
        </div>
        
        <!-- 玩家设置 -->
        <div id="player-setup" class="screen">
            <h2>新游戏 - <span id="game-name"></span></h2>
            <div class="player-count">
                <label>玩家人数: <span id="player-count-value">2</span></label>
                <input type="range" id="player-count" min="2" max="8" value="2">
            </div>
            <div class="player-names">
                <div class="player-input">
                    <label>玩家1:</label>
                    <input type="text" id="player-1-name" value="玩家1">
                </div>
                <div id="additional-players"></div>
                <button id="add-player-btn" class="btn small">+ 添加玩家</button>
            </div>
            <div class="speech-settings">
                <label>
                    <input type="checkbox" id="speech-enabled" checked>
                    自动朗读剧情文字
                </label>
            </div>
            <button id="start-game-btn" class="btn primary">开始游戏</button>
            <button id="back-to-menu-btn" class="btn">返回</button>
        </div>
        
        <!-- 游戏进行中 -->
        <div id="game-screen" class="screen">
            <header>
                <h2 id="game-title">游戏名称</h2>
                <span id="round-display">回合 1</span>
                <div class="controls">
                    <button id="speak-btn" class="icon-btn" title="朗读">🔊</button>
                    <button id="pause-speech-btn" class="icon-btn" title="暂停">⏸</button>
                    <button id="speech-rate-btn" class="icon-btn" title="语速">1x</button>
                    <button id="player-status-btn" class="icon-btn" title="玩家状态">📊</button>
                    <button id="save-game-btn" class="icon-btn" title="存档">💾</button>
                    <button id="dev-mode-btn" class="icon-btn" title="开发者模式">🔧</button>
                </div>
            </header>
            
            <div id="story-display" class="story-area">
                <h3 id="node-title"></h3>
                <div id="media-container"></div>
                <p id="narrative-text"></p>
            </div>
            
            <div id="players-status" class="players-bar"></div>
            
            <div id="choices-area" class="choices"></div>
            
            <div id="current-player-display"></div>
        </div>
        
        <!-- 玩家状态面板 -->
        <div id="player-status-panel" class="modal">
            <div class="modal-content">
                <h3>玩家状态</h3>
                <div id="player-list"></div>
                <button id="close-status-btn" class="btn">关闭</button>
            </div>
        </div>
        
        <!-- 结果弹窗 -->
        <div id="result-modal" class="modal">
            <div class="modal-content">
                <h3>结果公示</h3>
                <div id="result-content"></div>
                <button id="next-round-btn" class="btn primary">下一轮</button>
            </div>
        </div>
        
        <!-- 存档弹窗 -->
        <div id="save-modal" class="modal">
            <div class="modal-content">
                <h3>保存存档</h3>
                <input type="text" id="save-name" placeholder="存档名称">
                <button id="confirm-save-btn" class="btn primary">保存</button>
                <button id="cancel-save-btn" class="btn">取消</button>
            </div>
        </div>
        
        <!-- 开发者面板 -->
        <div id="dev-panel" class="dev-panel">
            <div class="dev-header">
                <h4>开发者调试面板</h4>
                <button id="close-dev-btn">收起</button>
            </div>
            <div class="dev-content">
                <div class="dev-section">
                    <h5>剧情状态</h5>
                    <div id="dev-story-status"></div>
                </div>
                <div class="dev-section">
                    <h5>玩家状态</h5>
                    <div id="dev-player-status"></div>
                </div>
                <div class="dev-section">
                    <h5>游戏日志</h5>
                    <div id="dev-logs"></div>
                    <button id="clear-logs-btn" class="btn small">清空</button>
                    <button id="export-logs-btn" class="btn small">导出</button>
                </div>
            </div>
        </div>
        
        <!-- 错误弹窗 -->
        <div id="error-modal" class="modal">
            <div class="modal-content error">
                <h3>❌ 游戏错误</h3>
                <p id="error-message"></p>
                <button id="error-back-btn" class="btn">返回主菜单</button>
            </div>
        </div>
        
        <!-- 结局界面 -->
        <div id="ending-screen" class="screen">
            <h2>游戏结束</h2>
            <div id="ending-content"></div>
            <button id="ending-menu-btn" class="btn primary">返回主菜单</button>
        </div>
    </div>
    
    <script type="module" src="src/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建游戏界面逻辑**

```javascript
// frontend/src/ui/GameUI.js
import { GameEngine } from '../engine/GameEngine.js';

export class GameUI {
    constructor() {
        this.engine = new GameEngine();
        this.selectedSaveId = null;
        this.selectedGameId = null;
        this.devMode = false;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadGameList();
    }
    
    bindEvents() {
        // 主菜单事件
        document.getElementById('new-game-btn').addEventListener('click', () => this.showPlayerSetup());
        document.getElementById('continue-btn').addEventListener('click', () => this.continueGame());
        document.getElementById('delete-save-btn').addEventListener('click', () => this.deleteSave());
        document.getElementById('editor-btn').addEventListener('click', () => window.location.href = 'editor.html');
        
        // 玩家设置事件
        document.getElementById('player-count').addEventListener('input', (e) => this.updatePlayerCount(e.target.value));
        document.getElementById('add-player-btn').addEventListener('click', () => this.addPlayerInput());
        document.getElementById('start-game-btn').addEventListener('click', () => this.startGame());
        document.getElementById('back-to-menu-btn').addEventListener('click', () => this.showScreen('main-menu'));
        
        // 游戏控制事件
        document.getElementById('speak-btn').addEventListener('click', () => this.speakCurrentStory());
        document.getElementById('pause-speech-btn').addEventListener('click', () => this.engine.stopSpeech());
        document.getElementById('speech-rate-btn').addEventListener('click', () => this.cycleSpeechRate());
        document.getElementById('player-status-btn').addEventListener('click', () => this.toggleStatusPanel());
        document.getElementById('save-game-btn').addEventListener('click', () => this.showSaveModal());
        document.getElementById('dev-mode-btn').addEventListener('click', () => this.toggleDevMode());
        
        // 结果弹窗
        document.getElementById('next-round-btn').addEventListener('click', () => this.nextRound());
        
        // 存档弹窗
        document.getElementById('confirm-save-btn').addEventListener('click', () => this.saveGame());
        document.getElementById('cancel-save-btn').addEventListener('click', () => this.hideSaveModal());
        
        // 开发者面板
        document.getElementById('close-dev-btn').addEventListener('click', () => this.toggleDevMode());
        document.getElementById('clear-logs-btn').addEventListener('click', () => this.clearLogs());
        document.getElementById('export-logs-btn').addEventListener('click', () => this.exportLogs());
        
        // 错误返回
        document.getElementById('error-back-btn').addEventListener('click', () => this.showScreen('main-menu'));
        
        // 结局返回
        document.getElementById('ending-menu-btn').addEventListener('click', () => this.showScreen('main-menu'));
        
        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'd') {
                e.preventDefault();
                this.toggleDevMode();
            }
        });
    }
    
    async loadGameList() {
        try {
            const response = await fetch('/api/games');
            const games = await response.json();
            
            const container = document.getElementById('games-container');
            container.innerHTML = games.map(game => `
                <div class="game-card" data-id="${game.id}">
                    <h3>${game.name}</h3>
                    <p>${game.description || ''}</p>
                    <span>${game.version}</span>
                </div>
            `).join('');
            
            container.addEventListener('click', (e) => {
                const card = e.target.closest('.game-card');
                if (card) {
                    this.selectGame(card.dataset.id);
                }
            });
        } catch (error) {
            console.error('加载游戏列表失败:', error);
        }
    }
    
    selectGame(gameId) {
        this.selectedGameId = gameId;
        document.querySelectorAll('.game-card').forEach(c => c.classList.remove('selected'));
        document.querySelector(`[data-id="${gameId}"]`).classList.add('selected');
        this.loadSaves(gameId);
    }
    
    async loadSaves(gameId) {
        try {
            const response = await fetch(`/api/saves?gameId=${gameId}`);
            const saves = await response.json();
            
            const container = document.getElementById('saves-container');
            container.innerHTML = saves.map(save => `
                <div class="save-item" data-id="${save.id}">
                    <span>${save.save_name}</span>
                    <span>${new Date(save.created_at).toLocaleString()}</span>
                    <span>第${save.round_number}回合</span>
                </div>
            `).join('') || '<p>暂无存档</p>';
            
            container.addEventListener('click', (e) => {
                const item = e.target.closest('.save-item');
                if (item) {
                    this.selectedSaveId = parseInt(item.dataset.id);
                    document.querySelectorAll('.save-item').forEach(i => i.classList.remove('selected'));
                    item.classList.add('selected');
                    document.getElementById('continue-btn').disabled = false;
                    document.getElementById('delete-save-btn').disabled = false;
                }
            });
        } catch (error) {
            console.error('加载存档失败:', error);
        }
    }
    
    showPlayerSetup() {
        if (!this.selectedGameId) {
            alert('请先选择游戏');
            return;
        }
        
        document.getElementById('game-name').textContent = 
            document.querySelector(`[data-id="${this.selectedGameId}"] h3`).textContent;
        this.showScreen('player-setup');
    }
    
    updatePlayerCount(count) {
        document.getElementById('player-count-value').textContent = count;
    }
    
    addPlayerInput() {
        const container = document.getElementById('additional-players');
        const playerNum = container.children.length + 2;
        
        if (playerNum >= 8) return;
        
        const div = document.createElement('div');
        div.className = 'player-input';
        div.innerHTML = `
            <label>玩家${playerNum}:</label>
            <input type="text" id="player-${playerNum}-name" value="玩家${playerNum}">
        `;
        container.appendChild(div);
    }
    
    async startGame() {
        try {
            // 获取玩家输入
            const playerCount = parseInt(document.getElementById('player-count').value);
            const playerNames = [];
            
            for (let i = 1; i <= playerCount; i++) {
                const input = document.getElementById(`player-${i}-name`);
                playerNames.push(input?.value || `玩家${i}`);
            }
            
            // 加载游戏脚本
            await this.engine.loadGame(`/api/games/${this.selectedGameId}/script`);
            
            // 添加玩家
            playerNames.forEach(name => this.engine.addPlayer(name));
            
            // 设置语音
            const speechEnabled = document.getElementById('speech-enabled').checked;
            if (!speechEnabled) this.engine.toggleSpeech();
            
            // 开始游戏
            this.engine.startGame();
            
            this.showScreen('game-screen');
            this.renderStory();
            this.updateUI();
            
        } catch (error) {
            this.showError(error.message);
        }
    }
    
    continueGame() {
        if (!this.selectedSaveId) return;
        
        // 加载存档逻辑
    }
    
    renderStory() {
        const node = this.engine.getCurrentStoryNode();
        
        document.getElementById('game-title').textContent = this.engine.loader.getMeta().name;
        document.getElementById('node-title').textContent = node.title || '';
        document.getElementById('narrative-text').textContent = node.narrative || '';
        
        // 渲染媒体
        const mediaContainer = document.getElementById('media-container');
        mediaContainer.innerHTML = '';
        
        if (node.video) {
            mediaContainer.innerHTML = `<video src="${node.video}" autoplay loop></video>`;
        } else if (node.background) {
            mediaContainer.innerHTML = `<img src="${node.background}" class="background">`;
        }
        
        // 渲染选项
        const choices = this.engine.getCurrentChoices();
        const choicesArea = document.getElementById('choices-area');
        choicesArea.innerHTML = choices.map(choice => `
            <button class="choice-btn" data-id="${choice.id}">${choice.text}</button>
        `).join('');
        
        choicesArea.addEventListener('click', (e) => {
            if (e.target.classList.contains('choice-btn')) {
                this.handleChoice(e.target.dataset.id);
            }
        });
        
        // 朗读
        if (node.narrative) {
            this.engine.speak(node.narrative);
        }
    }
    
    handleChoice(choiceId) {
        const currentPlayer = this.engine.getCurrentPlayer();
        const result = this.engine.makeChoice(currentPlayer.id, choiceId);
        
        this.showResult(result);
    }
    
    showResult(result) {
        const content = document.getElementById('result-content');
        
        if (result.ending) {
            this.showEnding(result.node);
            return;
        }
        
        let html = `<p>玩家选择: ${result.choice.text}</p>`;
        
        if (result.result) {
            html += `<p class="outcome">🎲 ${result.result.outcome}</p>`;
            if (result.result.description) {
                html += `<p>${result.result.description}</p>`;
            }
        }
        
        content.innerHTML = html;
        document.getElementById('result-modal').classList.add('active');
        
        // 更新开发者面板
        if (this.devMode) {
            this.updateDevPanel();
        }
    }
    
    nextRound() {
        document.getElementById('result-modal').classList.remove('active');
        this.engine.nextPlayer();
        this.renderStory();
        this.updateUI();
    }
    
    updateUI() {
        document.getElementById('round-display').textContent = `回合 ${this.engine.roundNumber}`;
        
        // 更新玩家状态栏
        const playersBar = document.getElementById('players-status');
        const players = this.engine.getPlayers();
        const currentPlayer = this.engine.getCurrentPlayer();
        
        playersBar.innerHTML = players.map(p => `
            <div class="player-bar-item ${p.id === currentPlayer.id ? 'current' : ''}">
                <span>${p.name}</span>
                <span>❤️${p.attributes.health || 0}</span>
            </div>
        `).join('');
        
        // 更新当前玩家显示
        document.getElementById('current-player-display').textContent = 
            `当前玩家: ${currentPlayer.name}`;
    }
    
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }
    
    showError(message) {
        document.getElementById('error-message').textContent = message;
        document.getElementById('error-modal').classList.add('active');
    }
    
    // 其他方法...
}
```

---

## 第四阶段：后台编辑器

### Task 5: 编辑器后台实现

由于编辑器功能较多，将在后续计划中详细实现。

---

## 第五阶段：整合测试

### Task 6: 完整测试与修复

- 前后端联调测试
- 游戏流程测试
- 存档功能测试
- 开发者面板测试

---

## 执行方式选择

**Plan complete and saved to `docs/superpowers/plans/2026-05-03-boardgame-engine-implementation.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - 分发子任务并行实现，快速迭代

**2. Inline Execution** - 当前会话中分批执行，带检查点

请选择执行方式？