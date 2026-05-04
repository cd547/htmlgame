const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db/init');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const gameId = req.params.gameId;
        const uploadDir = path.join(__dirname, '../../games', gameId, 'assets', 
            file.mimetype.startsWith('image') ? 'images' : 
            file.mimetype.startsWith('audio') ? 'audio' : 'video');
        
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

router.get('/:gameId', (req, res) => {
    const assets = db.prepare('SELECT * FROM assets WHERE game_id = ?').all(req.params.gameId);
    res.json(assets);
});

router.post('/:gameId', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '未上传文件' });
    }
    
    const { gameId } = req.params;
    const { type } = req.body;
    
    const ext = path.extname(req.file.originalname).toLowerCase();
    const fileType = type || (ext.match(/\.(jpg|jpeg|png|gif|svg)$/) ? 'image' : 
        ext.match(/\.(mp3|wav|ogg)$/) ? 'audio' : 'video');
    
    const stmt = db.prepare(`
        INSERT INTO assets (game_id, type, filename, filepath, size)
        VALUES (?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        gameId,
        fileType,
        req.file.filename,
        `/games/${gameId}/assets/${fileType === 'image' ? 'images' : fileType === 'audio' ? 'audio' : 'video'}/${req.file.filename}`,
        req.file.size
    );
    
    res.json({
        id: result.lastInsertRowid,
        filename: req.file.filename,
        filepath: `/games/${gameId}/assets/${fileType === 'image' ? 'images' : fileType === 'audio' ? 'audio' : 'video'}/${req.file.filename}`
    });
});

router.delete('/:id', (req, res) => {
    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
    
    if (asset) {
        const filepath = path.join(__dirname, '../../', asset.filepath);
        if (fs.existsSync(filepath)) {
            fs.unlinkSync(filepath);
        }
        db.prepare('DELETE FROM assets WHERE id = ?').run(req.params.id);
    }
    res.json({ success: true });
});

router.get('/:gameId/file/:filename', (req, res) => {
    const { gameId, filename } = req.params;
    const filepath = path.join(__dirname, '../../games', gameId, 'assets');
    
    const asset = db.prepare('SELECT filepath FROM assets WHERE game_id = ? AND filename = ?').get(gameId, filename);
    if (!asset) {
        return res.status(404).send('文件不存在');
    }
    
    res.sendFile(path.join(__dirname, '../../', asset.filepath));
});

module.exports = router;