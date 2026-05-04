const express = require('express');
const router = express.Router();
const db = require('../db/init');

router.get('/', (req, res) => {
    const { gameId } = req.query;
    let sql = 'SELECT id, game_id, save_name, player_count, round_number, created_at FROM saves';
    let params = [];
    
    if (gameId) {
        sql += ' WHERE game_id = ?';
        params.push(gameId);
    }
    
    sql += ' ORDER BY created_at DESC';
    
    const saves = db.prepare(sql).all(...params);
    res.json(saves);
});

router.get('/:id', (req, res) => {
    const save = db.prepare('SELECT * FROM saves WHERE id = ?').get(req.params.id);
    
    if (!save) {
        return res.status(404).json({ error: '存档不存在' });
    }
    
    if (save.players) {
        try { save.players = JSON.parse(save.players); } catch (e) {}
    }
    if (save.game_state) {
        try { save.game_state = JSON.parse(save.game_state); } catch (e) {}
    }
    
    res.json(save);
});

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

router.put('/:id', (req, res) => {
    const { saveName, roundNumber, currentNode, players, gameState } = req.body;
    
    const stmt = db.prepare(`
        UPDATE saves SET save_name = ?, round_number = ?, current_node = ?, players = ?, game_state = ?
        WHERE id = ?
    `);
    
    stmt.run(saveName, roundNumber, currentNode, JSON.stringify(players), JSON.stringify(gameState), req.params.id);
    res.json({ success: true });
});

router.delete('/:id', (req, res) => {
    db.prepare('DELETE FROM saves WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

module.exports = router;