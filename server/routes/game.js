const express = require('express');
const router = express.Router();
const db = require('../db/init');
// 简单的 UUID 生成函数
function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}
const fs = require('fs');
const path = require('path');

router.get('/', (req, res) => {
    const games = db.prepare('SELECT id, name, version, description, status, cover_image, cover_image_filepath, created_at FROM games ORDER BY created_at DESC').all();
    res.json(games);
});

router.get('/:id', (req, res) => {
    const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    if (game.script) {
        try {
            game.script = JSON.parse(game.script);
        } catch (e) {
            game.script = {};
        }
    }
    res.json(game);
});

router.get('/:id/script', (req, res) => {
    const game = db.prepare('SELECT script FROM games WHERE id = ?').get(req.params.id);
    if (!game || !game.script) {
        return res.status(404).json({ error: '游戏不存在或无脚本' });
    }
    try {
        const script = JSON.parse(game.script);
        res.json(script);
    } catch (e) {
        res.status(500).json({ error: '脚本解析失败' });
    }
});

router.post('/', (req, res) => {
    const { name, description, minPlayers, maxPlayers, script } = req.body;
    const id = generateId();
    
    const stmt = db.prepare(`
        INSERT INTO games (id, name, description, min_players, max_players, script)
        VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, name, description || '', minPlayers || 2, maxPlayers || 8, JSON.stringify(script || {}));
    
    const gameDir = path.join(__dirname, '../../games', id, 'assets');
    if (!fs.existsSync(gameDir)) {
        fs.mkdirSync(gameDir, { recursive: true });
    }
    
    res.json({ id, name });
});

router.put('/:id', (req, res) => {
    const { name, description, script, status } = req.body;
    
    const version = script?.meta?.version || '1.0.0';
    
    const stmt = db.prepare(`
        UPDATE games SET name = ?, description = ?, script = ?, status = ?, version = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `);
    
    const result = stmt.run(name, description, JSON.stringify(script), status, version, req.params.id);
    
    if (result.changes === 0) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json({ success: true, version });
});

router.delete('/:id', (req, res) => {
    const gameDir = path.join(__dirname, '../../games', req.params.id);
    if (fs.existsSync(gameDir)) {
        fs.rmSync(gameDir, { recursive: true, force: true });
    }
    
    const result = db.prepare('DELETE FROM games WHERE id = ?').run(req.params.id);
    
    if (result.changes === 0) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json({ success: true });
});

router.post('/:id/publish', (req, res) => {
    const stmt = db.prepare('UPDATE games SET status = ? WHERE id = ?');
    stmt.run('published', req.params.id);
    res.json({ success: true });
});

router.put('/:id/cover', (req, res) => {
    const { coverImage, coverImageFilepath } = req.body;

    const stmt = db.prepare(`
        UPDATE games SET cover_image = ?, cover_image_filepath = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `);

    const result = stmt.run(coverImage, coverImageFilepath, req.params.id);

    if (result.changes === 0) {
        return res.status(404).json({ error: '游戏不存在' });
    }

    res.json({ success: true });
});

module.exports = router;