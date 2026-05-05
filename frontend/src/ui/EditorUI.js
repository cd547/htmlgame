export class EditorUI {
    constructor() {
        this.currentGame = null;
        this.currentNode = null;
        this.games = [];
        this.attributes = [];
        this.items = [];
        this.assets = [];
        this.testGameEngine = null;

        this.init();
    }

    init() {
        this.bindElements();
        this.bindEvents();
        this.loadData();
        this.loadVoices();
    }
    
    loadVoices() {
        const voiceSelect = document.getElementById('voice-select');
        
        const populateVoices = () => {
            const voices = speechSynthesis.getVoices();
            voiceSelect.innerHTML = '<option value="">默认声音</option>';
            voices.forEach(voice => {
                const option = document.createElement('option');
                option.value = voice.name;
                option.textContent = `${voice.name} (${voice.lang})`;
                voiceSelect.appendChild(option);
            });
        };
        
        populateVoices();
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = populateVoices;
        }
    }

    bindElements() {
        this.gameList = document.getElementById('game-list');
        this.nodeTree = document.getElementById('node-tree');
        this.choicesList = document.getElementById('choices-list');
        this.itemsList = document.getElementById('items-list');
        this.attributesList = document.getElementById('attributes-list');
        this.assetsList = document.getElementById('assets-list');
        this.storyCanvas = document.getElementById('story-canvas');
        this.characterList = document.getElementById('character-list');

        this.characters = [];

        this.panels = {
            gameMeta: document.getElementById('game-meta-panel'),
            nodeEditor: document.getElementById('node-editor-panel'),
            items: document.getElementById('items-panel'),
            assets: document.getElementById('assets-panel'),
            storyViz: document.getElementById('story-viz-panel')
        };

        this.modals = {
            test: document.getElementById('test-modal'),
            item: document.getElementById('item-modal')
        };

this.inputs = {
            // Game meta
            gameName: document.getElementById('game-name'),
            gameVersion: document.getElementById('game-version'),
            gameDescription: document.getElementById('game-description'),
            minPlayers: document.getElementById('min-players'),
            maxPlayers: document.getElementById('max-players'),
            coverImage: document.getElementById('cover-image'),
            coverImageFile: document.getElementById('cover-image-file'),
            coverImagePreview: document.getElementById('cover-image-preview'),
            coverImageAssetId: null,
            // BGM
            bgmInput: document.getElementById('bgm-input'),
            bgmPreview: document.getElementById('bgm-preview'),
            bgmAssetId: document.getElementById('bgm-asset-id'),
            bgmLoop: document.getElementById('bgm-loop'),
            bgmVolume: document.getElementById('bgm-volume'),
            bgmVolumeValue: document.getElementById('bgm-volume-value'),
            // Node editor
            nodeId: document.getElementById('node-id'),
            nodeIsStart: document.getElementById('node-is-start'),
            nodeIsEnding: document.getElementById('node-is-ending'),
            nodeTitle: document.getElementById('node-title'),
            nodeNarrative: document.getElementById('node-narrative'),
            nodeBackground: document.getElementById('node-background'),
            nodeBackgroundFile: document.getElementById('node-background-file'),
            nodeBackgroundAssetId: document.getElementById('node-background-asset-id'),
            nodeBackgroundPreview: document.getElementById('node-background-preview'),
            nodeVideo: document.getElementById('node-video'),
            nodeVideoFile: document.getElementById('node-video-file'),
            nodeVideoAssetId: document.getElementById('node-video-asset-id'),
            nodeVideoPreview: document.getElementById('node-video-preview'),
            nodeBgm: document.getElementById('node-bgm'),
            nodeBgmFile: document.getElementById('node-bgm-file'),
            nodeBgmAssetId: document.getElementById('node-bgm-asset-id'),
            nodeBgmPreview: document.getElementById('node-bgm-preview'),
            nodeNextNode: document.getElementById('node-next-node'),
            // Speech settings
            speechEnabled: document.getElementById('speech-enabled'),
            speechRate: document.getElementById('speech-rate'),
            speechRateValue: document.getElementById('speech-rate-value'),
            voiceSelect: document.getElementById('voice-select'),
            // Item editor
            itemId: document.getElementById('item-id'),
            itemName: document.getElementById('item-name'),
            itemDesc: document.getElementById('item-desc'),
            itemStackable: document.getElementById('item-stackable'),
            itemMaxStack: document.getElementById('item-max-stack'),
            itemIcon: document.getElementById('item-icon'),
            itemEffects: document.getElementById('item-effects')
        };
    }

    bindEvents() {
        // Tab 切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const panel = btn.dataset.panel;
                this.showPanel(panel);
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
        
        document.getElementById('new-game-btn').addEventListener('click', () => this.createNewGame());
        document.getElementById('save-btn').addEventListener('click', () => this.saveGame());
        document.getElementById('test-btn').addEventListener('click', () => this.testGame());
        document.getElementById('back-btn').addEventListener('click', () => this.goBackToGame());
        document.getElementById('add-node-btn').addEventListener('click', () => this.addNode());
        document.getElementById('add-choice-btn').addEventListener('click', () => this.addChoice());
        document.getElementById('add-item-btn').addEventListener('click', () => this.showItemModal());
        document.getElementById('add-attr-btn').addEventListener('click', () => this.addAttribute());
        document.getElementById('add-character-btn').addEventListener('click', () => this.addCharacter());

        // 导出/导入
        document.getElementById('export-game-btn').addEventListener('click', () => this.exportGame());
        document.getElementById('import-game-input').addEventListener('change', (e) => this.importGame(e));

        this.inputs.speechRate.addEventListener('input', (e) => {
            this.inputs.speechRateValue.textContent = `${e.target.value}x`;
            this.updateCurrentGame();
        });

        this.choicesList.addEventListener('input', (e) => {
            const target = e.target;
            if (target.matches('[data-field="text"]')) {
                const index = parseInt(target.dataset.index);
                const field = target.dataset.field;
                this.currentNode.choices[index][field] = target.value;
                this.saveData();
            } else if (target.matches('.result-text')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                this.currentNode.choices[cIdx].randomResults[rIdx].text = target.value;
                this.saveData();
            } else if (target.matches('.effect-min')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const eIdx = parseInt(target.dataset.effect);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                // 兼容旧格式
                if (eIdx === 0 && !result.effects) {
                    result.minValue = parseInt(target.value) || 0;
                } else {
                    if (!result.effects) result.effects = [];
                    if (!result.effects[eIdx]) result.effects[eIdx] = { attr: '', minValue: 0, maxValue: 0, direction: 'positive' };
                    result.effects[eIdx].minValue = parseInt(target.value) || 0;
                }
                this.saveData();
            } else if (target.matches('.effect-max')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const eIdx = parseInt(target.dataset.effect);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                // 兼容旧格式
                if (eIdx === 0 && !result.effects) {
                    result.maxValue = parseInt(target.value) || 0;
                } else {
                    if (!result.effects) result.effects = [];
                    if (!result.effects[eIdx]) result.effects[eIdx] = { attr: '', minValue: 0, maxValue: 0, direction: 'positive' };
                    result.effects[eIdx].maxValue = parseInt(target.value) || 0;
                }
                this.saveData();
            }
        });

        this.choicesList.addEventListener('change', (e) => {
            const target = e.target;
            if (target.matches('.effect-attr')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const eIdx = parseInt(target.dataset.effect);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                // 兼容旧格式
                if (eIdx === 0 && !result.effects) {
                    result.attr = target.value;
                } else {
                    if (!result.effects) result.effects = [];
                    if (!result.effects[eIdx]) result.effects[eIdx] = { attr: '', minValue: 0, maxValue: 0, direction: 'positive' };
                    result.effects[eIdx].attr = target.value;
                }
                this.saveData();
            } else if (target.matches('.effect-direction')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const eIdx = parseInt(target.dataset.effect);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                // 兼容旧格式
                if (eIdx === 0 && !result.effects) {
                    result.direction = target.value;
                } else {
                    if (!result.effects) result.effects = [];
                    if (!result.effects[eIdx]) result.effects[eIdx] = { attr: '', minValue: 0, maxValue: 0, direction: 'positive' };
                    result.effects[eIdx].direction = target.value;
                }
                this.saveData();
            }
        });

        this.choicesList.addEventListener('click', (e) => {
            const target = e.target;
            if (target.matches('.choice-delete')) {
                const index = parseInt(target.dataset.index);
                this.currentNode.choices.splice(index, 1);
                this.saveData();
                this.renderChoices();
            } else if (target.matches('.add-result-btn')) {
                const choiceIndex = parseInt(target.dataset.choice);
                if (!this.currentNode.choices[choiceIndex].randomResults) {
                    this.currentNode.choices[choiceIndex].randomResults = [];
                }
                // 使用旧格式，不包含weight
                this.currentNode.choices[choiceIndex].randomResults.push({
                    text: '',
                    attr: '',
                    direction: 'positive',
                    minValue: 0,
                    maxValue: 0
                });
                this.saveData();
                this.renderChoices();
            } else if (target.matches('.result-delete')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                this.currentNode.choices[cIdx].randomResults.splice(rIdx, 1);
                this.saveData();
                this.renderChoices();
            } else if (target.matches('.add-effect-btn')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                // 如果没有effects数组，先创建并迁移旧格式数据
                if (!result.effects) {
                    result.effects = [{
                        attr: result.attr || '',
                        direction: result.direction || 'positive',
                        minValue: result.minValue || 0,
                        maxValue: result.maxValue || 0
                    }];
                    // 清除旧格式字段（可选，保持兼容）
                }
                
                result.effects.push({
                    attr: '',
                    minValue: 0,
                    maxValue: 0,
                    direction: 'positive'
                });
                this.saveData();
                this.renderChoices();
            } else if (target.matches('.effect-delete')) {
                const cIdx = parseInt(target.dataset.choice);
                const rIdx = parseInt(target.dataset.result);
                const eIdx = parseInt(target.dataset.effect);
                const result = this.currentNode.choices[cIdx].randomResults[rIdx];
                
                if (result.effects && result.effects.length > 1) {
                    result.effects.splice(eIdx, 1);
                }
                this.saveData();
                this.renderChoices();
            }
        });

        this.inputs.voiceSelect?.addEventListener('change', () => this.updateCurrentGame());
        this.inputs.speechEnabled?.addEventListener('change', () => this.updateCurrentGame());
        this.inputs.bgmInput?.addEventListener('change', (e) => this.handleBgmUpload(e));
        this.inputs.bgmVolume?.addEventListener('input', (e) => {
            this.inputs.bgmVolumeValue.textContent = `${e.target.value}%`;
            this.updateCurrentGame();
        });
        this.inputs.bgmLoop?.addEventListener('change', () => this.updateCurrentGame());

        this.inputs.gameName.addEventListener('input', () => this.updateCurrentGame());
        this.inputs.gameVersion.addEventListener('input', () => this.updateCurrentGame());
        this.inputs.gameDescription.addEventListener('input', () => this.updateCurrentGame());
        this.inputs.minPlayers.addEventListener('input', () => this.updateCurrentGame());
        this.inputs.maxPlayers.addEventListener('input', () => this.updateCurrentGame());

        this.inputs.nodeTitle.addEventListener('input', () => this.updateCurrentNode());
        this.inputs.nodeIsStart.addEventListener('change', () => this.updateCurrentNode());
        this.inputs.nodeIsEnding.addEventListener('change', () => this.updateCurrentNode());
        this.inputs.nodeNarrative.addEventListener('input', () => this.updateCurrentNode());
        this.inputs.nodeBackground.addEventListener('input', () => this.updateCurrentNode());
        this.inputs.nodeVideo.addEventListener('input', () => this.updateCurrentNode());
        this.inputs.nodeBgm.addEventListener('input', () => this.updateCurrentNode());

        // 文件上传处理
        this.inputs.nodeBackgroundFile?.addEventListener('change', (e) => this.handleNodeAssetUpload(e, 'image'));
        this.inputs.nodeVideoFile?.addEventListener('change', (e) => this.handleNodeAssetUpload(e, 'video'));
        this.inputs.nodeBgmFile?.addEventListener('change', (e) => this.handleNodeAssetUpload(e, 'audio'));

        this.inputs.coverImageFile?.addEventListener('change', (e) => this.handleCoverImageUpload(e));

        this.inputs.nodeNextNode = document.getElementById('node-next-node');
        if (this.inputs.nodeNextNode) {
            this.inputs.nodeNextNode.addEventListener('input', () => this.updateCurrentNode());
        }

        document.getElementById('save-item-btn').addEventListener('click', () => this.saveItem());
        document.getElementById('cancel-item-btn').addEventListener('click', () => this.hideModal('item'));
        document.getElementById('close-test-btn').addEventListener('click', () => this.closeTest());

        const fileInput = document.getElementById('file-input');
        fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

        const uploadArea = document.getElementById('upload-area');
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = 'var(--accent)';
        });
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = 'var(--border-color)';
        });
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = 'var(--border-color)';
            const files = e.dataTransfer.files;
            this.handleFileUpload({ target: { files } });
        });
    }

    loadData() {
        this.loadGamesFromServer();
    }

    async loadGamesFromServer() {
        try {
            const response = await fetch('/api/games');
            this.games = await response.json();

            const savedAttrs = localStorage.getItem('editor_attributes');
            this.attributes = savedAttrs ? JSON.parse(savedAttrs) : [];

            const savedItems = localStorage.getItem('editor_items');
            this.items = savedItems ? JSON.parse(savedItems) : [];

            this.renderGameList();
            this.renderAttributes();
            this.renderItems();

            if (this.games.length > 0) {
                await this.selectGame(this.games[0].id);
            } else {
                this.assets = [];
                this.renderAssets();
            }
        } catch (err) {
            console.error('加载游戏失败:', err);
            this.games = [];
            this.renderGameList();
        }
    }

    saveData() {
        localStorage.setItem('editor_attributes', JSON.stringify(this.attributes));
        localStorage.setItem('editor_items', JSON.stringify(this.items));
    }
    
    exportGame() {
        if (!this.currentGame) {
            alert('请先选择一个游戏');
            return;
        }

        this.updateCurrentGame();

        const exportData = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            game: {
                ...this.currentGame,
                nodes: undefined
            },
            attributes: this.attributes,
            items: this.items,
            characters: this.characters
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.currentGame.name || 'game'}_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }
    
    importGame(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importData = JSON.parse(e.target.result);
                console.log('Import data type:', Array.isArray(importData) ? 'array' : typeof importData);
                
                // 检查数据是否有效
                if (!importData || typeof importData !== 'object') {
                    alert('无效的游戏文件');
                    return;
                }
                
                let gameData, attrs, items;
                
                // 检查是否是节点数组格式
                if (Array.isArray(importData) && importData.length > 0 && importData[0].id && importData[0].narrative) {
                    // 纯节点数组格式 - 标记第一个节点为起始节点
                    const nodes = importData.map((node, idx) => {
                        const newNode = { ...node };
                        // 标记第一个节点为起始节点
                        if (idx === 0) {
                            newNode.isStart = true;
                            newNode.isEnding = false;
                        }
                        // 最后一个节点标记为结束
                        if (idx === importData.length - 1) {
                            newNode.isEnding = true;
                            newNode.nextNode = null;
                        }
                        return newNode;
                    });
                    
                    gameData = {
                        id: `game_${Date.now()}`,
                        name: '导入的游戏',
                        version: '1.0.0',
                        description: '',
                        minPlayers: 2,
                        maxPlayers: 8,
                        nodes: nodes,
                        items: [],
                        speechEnabled: true,
                        speechRate: 1.0
                    };
                    attrs = [{ id: 'attr_hp', name: 'hp', default: 100, min: 0, max: 100, isMain: true, showAlways: true }];
                    items = [];
                }
                // 检查是否是我们的导出格式
                else if (importData.game && importData.game.name) {
                    gameData = importData.game;
                    attrs = importData.attributes || [];
                    items = importData.items || [];
                    this.characters = importData.characters || [];
                }
                // 检查是否是后端保存的格式（包含script字段）
                else if (importData.script && importData.script.meta) {
                    const script = importData.script;
                    gameData = {
                        id: `game_${Date.now()}`,
                        name: script.meta?.name || '导入的游戏',
                        version: script.meta?.version || '1.0.0',
                        description: script.meta?.description || '',
                        minPlayers: script.meta?.minPlayers || 2,
                        maxPlayers: script.meta?.maxPlayers || 8,
                        nodes: [],
                        items: script.config?.itemTypes || [],
                        speechEnabled: script.meta?.speech?.enabled,
                        speechRate: script.meta?.speech?.rate,
                        voice: script.meta?.speech?.voice
                    };
                    attrs = script.config?.playerAttributes || [];
                    items = script.config?.itemTypes || [];
                    this.characters = script.characters || [];
                    
                    // 转换节点
                    if (script.story) {
                        const nodeIds = Object.keys(script.story);
                        nodeIds.forEach((nodeId, idx) => {
                            const node = script.story[nodeId];
                            gameData.nodes.push({
                                id: nodeId,
                                title: node.title || '',
                                narrative: node.narrative || '',
                                background: node.background || '',
                                backgroundAssetId: node.backgroundAssetId || null,
                                video: node.video || '',
                                videoAssetId: node.videoAssetId || null,
                                bgm: node.bgm || '',
                                bgmAssetId: node.bgmAssetId || null,
                                nextNode: node.nextNode || null,
                                isStart: node.isStart || false,
                                isEnding: node.isEnding || false,
                                choices: node.choices || []
                            });
                        });
                    }
                }
                // 检查是否是简化的游戏数据（只有name字段）
                else if (importData.name) {
                    gameData = {
                        id: `game_${Date.now()}`,
                        name: importData.name,
                        version: importData.version || '1.0.0',
                        description: importData.description || '',
                        minPlayers: importData.minPlayers || 2,
                        maxPlayers: importData.maxPlayers || 8,
                        nodes: importData.nodes || [],
                        items: importData.items || [],
                        speechEnabled: importData.speechEnabled,
                        speechRate: importData.speechRate
                    };
                    attrs = importData.attributes || [];
                    items = importData.items || [];
                } else {
                    alert('无效的游戏文件格式，请检查JSON结构');
                    return;
                }
                
                // 生成新ID避免冲突
                gameData.id = `game_${Date.now()}`;
                
                // 确保节点ID不冲突
                if (gameData.nodes) {
                    const newNodeId = `node_${Date.now()}`;
                    const nodeMap = {};
                    for (let i = 0; i < gameData.nodes.length; i++) {
                        const oldId = gameData.nodes[i].id;
                        const newId = `node_${Date.now()}_${i}`;
                        nodeMap[oldId] = newId;
                        gameData.nodes[i].id = newId;
                        // 更新nextNode引用
                        if (gameData.nodes[i].nextNode && nodeMap[gameData.nodes[i].nextNode]) {
                            gameData.nodes[i].nextNode = nodeMap[gameData.nodes[i].nextNode];
                        }
                    }
                }
                
                // 加载导入的数据
                this.currentGame = gameData;

                if (!this.currentGame.script) {
                    this.currentGame.script = {};
                }
                if (!this.currentGame.script.meta) {
                    this.currentGame.script.meta = {
                        name: this.currentGame.name,
                        version: this.currentGame.version || '1.0.0',
                        description: this.currentGame.description || '',
                        minPlayers: this.currentGame.minPlayers || 2,
                        maxPlayers: this.currentGame.maxPlayers || 8
                    };
                }
                if (!this.currentGame.script.config) {
                    this.currentGame.script.config = {
                        playerAttributes: [],
                        itemTypes: []
                    };
                }

                if (!this.currentGame.script.story && this.currentGame.nodes) {
                    this.currentGame.script.story = {};
                    for (const node of this.currentGame.nodes) {
                        this.currentGame.script.story[node.id] = {
                            title: node.title || '',
                            narrative: node.narrative || '',
                            background: node.background || '',
                            backgroundAssetId: node.backgroundAssetId || null,
                            video: node.video || '',
                            videoAssetId: node.videoAssetId || null,
                            bgm: node.bgm || '',
                            bgmAssetId: node.bgmAssetId || null,
                            nextNode: node.nextNode || null,
                            isStart: node.isStart || false,
                            isEnding: node.isEnding || false,
                            choices: node.choices || []
                        };
                    }
                }

                this.attributes = attrs;
                this.items = items;
                this.characters = importData.characters || [];
                this.renderCharacters();

                // 添加到游戏列表
                this.games.push(gameData);

                // 刷新游戏列表显示（不调用selectGame，因为新导入的游戏还没保存到后端）
                this.renderGameList();
                this.saveData();

                alert('游戏导入成功！请保存到后端。');
            } catch (error) {
                console.error('导入失败:', error);
                alert('导入失败: ' + error.message);
            }
        };
        reader.readAsText(file);
        
        // 清空input允许重复导入同一文件
        event.target.value = '';
    }

    renderGameList() {
        if (this.games.length === 0) {
            this.gameList.innerHTML = '<div class="empty-state"><p>暂无游戏，点击"新建游戏"创建</p></div>';
            return;
        }

        this.gameList.innerHTML = this.games.map(game => {
            // 兼容下划线和驼峰格式的字段名
            const coverImageFilepath = game.cover_image_filepath || game.coverImageFilepath;
            const coverStyle = coverImageFilepath
                ? `style="background-image: url('${coverImageFilepath}'); background-size: cover; background-position: center;"`
                : '';
            const coverClass = coverImageFilepath ? 'has-cover' : 'no-cover';
            return `
                <div class="list-item ${coverClass} ${this.currentGame && this.currentGame.id === game.id ? 'selected' : ''}" data-id="${game.id}" ${coverStyle}>
                    <span class="game-name">${game.name || '未命名游戏'}</span>
                    <span class="delete-btn" data-id="${game.id}">×</span>
                </div>
            `;
        }).join('');

        this.gameList.querySelectorAll('.list-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!e.target.classList.contains('delete-btn')) {
                    this.selectGame(item.dataset.id);
                }
            });
        });

        this.gameList.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteGame(btn.dataset.id);
            });
        });
    }

    async createNewGame() {
        const newGame = {
            name: '新游戏',
            description: '',
            minPlayers: 2,
            maxPlayers: 8,
            script: {
                meta: {
                    id: '',
                    name: '新游戏',
                    version: '1.0.0',
                    description: '',
                    minPlayers: 2,
                    maxPlayers: 8
                },
                config: {
                    playerAttributes: [],
                    itemTypes: [],
                    gameState: {}
                },
                story: {
                    start: {
                        title: '开始',
                        narrative: '欢迎开始游戏...',
                        isStart: true,
                        choices: []
                    }
                }
            }
        };

        try {
            const response = await fetch('/api/games', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newGame)
            });
            const result = await response.json();

            newGame.id = result.id;
            newGame.script.meta.id = result.id;
            this.games.push(newGame);
            this.renderGameList();
            this.selectGame(newGame.id);
        } catch (err) {
            alert('创建游戏失败: ' + err.message);
        }
    }

    async selectGame(gameId) {
        try {
            const response = await fetch(`/api/games/${gameId}`);
            if (!response.ok) {
                // 后端找不到，检查本地是否有这个游戏
                const localGame = this.games.find(g => g.id === gameId);
                if (localGame) {
                    this.currentGame = localGame;
                } else {
                    throw new Error('加载游戏失败');
                }
            } else {
                this.currentGame = await response.json();
            }
        } catch (err) {
            console.error('加载游戏失败:', err);
            return;
        }

        this.inputs.gameName.value = this.currentGame.name || '';
        this.inputs.gameVersion.value = this.currentGame.version || '1.0.0';
        this.inputs.gameDescription.value = this.currentGame.description || '';
        this.inputs.minPlayers.value = this.currentGame.minPlayers || 2;
        this.inputs.maxPlayers.value = this.currentGame.maxPlayers || 8;
        
        // 从脚本中读取语音设置
        const script = this.currentGame.script || {};
        const meta = script.meta || {};
        const speech = meta.speech || {};
        
        this.inputs.voiceSelect.value = speech.voice || '';
        if (this.inputs.speechEnabled) {
            this.inputs.speechEnabled.checked = speech.enabled !== false;
        }
        if (this.inputs.speechRate) {
            this.inputs.speechRate.value = speech.rate || 1.0;
            if (this.inputs.speechRateValue) {
                this.inputs.speechRateValue.textContent = `${speech.rate || 1.0}x`;
            }
        }

        // 兼容数据库返回的下划线格式字段名
        const coverImage = this.currentGame.cover_image || this.currentGame.coverImage || '';
        const coverImageFilepath = this.currentGame.cover_image_filepath || this.currentGame.coverImageFilepath || '';
        const coverImageAssetId = this.currentGame.cover_image_asset_id || this.currentGame.coverImageAssetId || null;
        
        this.inputs.coverImage.value = coverImage;
        this.inputs.coverImageAssetId = coverImageAssetId;
        if (coverImageFilepath) {
            this.showCoverImagePreview({
                filename: coverImage,
                filepath: coverImageFilepath
            });
        } else if (coverImageAssetId) {
            await this.loadCoverImagePreview();
        } else {
            this.inputs.coverImagePreview.innerHTML = '';
        }

        // 加载BGM
        this.currentGame.bgm = meta.bgm || '';
        this.currentGame.bgmFilepath = meta.bgmFilepath || '';
        this.currentGame.bgmAssetId = meta.bgmAssetId || null;
        this.currentGame.bgmLoop = meta.bgmLoop || false;
        this.currentGame.bgmVolume = meta.bgmVolume || 80;
        this.inputs.bgmAssetId.value = this.currentGame.bgmAssetId || '';
        if (this.inputs.bgmLoop) {
            this.inputs.bgmLoop.checked = this.currentGame.bgmLoop;
        }
        if (this.inputs.bgmVolume) {
            this.inputs.bgmVolume.value = this.currentGame.bgmVolume;
            if (this.inputs.bgmVolumeValue) {
                this.inputs.bgmVolumeValue.textContent = `${this.currentGame.bgmVolume}%`;
            }
        }
        if (this.currentGame.bgmFilepath) {
            this.showBgmPreview({
                filename: this.currentGame.bgm,
                filepath: this.currentGame.bgmFilepath
            });
        } else if (this.currentGame.bgmAssetId) {
            await this.loadBgmPreview();
        } else {
            this.inputs.bgmPreview.innerHTML = '';
        }

        // 从脚本中恢复数据
        const config = script.config || {};
        
        this.items = config.itemTypes || [];
        this.attributes = config.playerAttributes || [];
        this.characters = script.characters || [];
        this.currentGame.nodes = this.convertStoryToNodes(script.story || {});

        this.renderAttributes();
        this.renderCharacters();
        this.renderItems();
        await this.loadAssetsForCurrentGame();
        this.renderNodeTree();
        this.renderStoryViz();

        // 更新最大玩家数
        if (this.characters.length > 0) {
            this.inputs.maxPlayers.value = this.characters.length;
        }

        this.panels.nodeEditor.classList.add('hidden');
        this.panels.items.classList.add('hidden');
        this.panels.assets.classList.add('hidden');
        this.panels.storyViz.classList.add('hidden');
        this.panels.gameMeta.classList.remove('hidden');

        // 根据当前激活的tab决定渲染方式
        const activeTab = document.querySelector('.tab-btn.active');
        if (activeTab && activeTab.dataset.panel === 'game-info') {
            this.renderGameList();
        } else {
            this.renderSelectedGameOnly();
        }
    }

    updateCurrentGame() {
        if (!this.currentGame) return;

        this.currentGame.name = this.inputs.gameName.value;
        this.currentGame.version = this.inputs.gameVersion.value;
        this.currentGame.description = this.inputs.gameDescription.value;
        this.currentGame.minPlayers = parseInt(this.inputs.minPlayers.value) || 2;
        this.currentGame.maxPlayers = this.characters.length > 0 ? this.characters.length : (parseInt(this.inputs.maxPlayers.value) || 8);
        this.currentGame.voice = this.inputs.voiceSelect?.value || '';
        this.currentGame.speechEnabled = this.inputs.speechEnabled?.checked ?? true;
        this.currentGame.speechRate = parseFloat(this.inputs.speechRate?.value) || 1.0;
        this.currentGame.bgmLoop = this.inputs.bgmLoop?.checked ?? false;
        this.currentGame.bgmVolume = parseInt(this.inputs.bgmVolume?.value) || 80;

        this.saveData();
        this.renderGameList();
    }

    async deleteGame(gameId) {
        if (!confirm('确定要删除这个游戏吗？')) return;

        try {
            await fetch(`/api/games/${gameId}`, { method: 'DELETE' });
            this.games = this.games.filter(g => g.id !== gameId);
            this.currentGame = null;
            this.renderGameList();
            this.clearEditor();
        } catch (err) {
            alert('删除游戏失败: ' + err.message);
        }
    }

    clearEditor() {
        this.inputs.gameName.value = '';
        this.inputs.gameVersion.value = '1.0.0';
        this.inputs.gameDescription.value = '';
        this.nodeTree.innerHTML = '';
        this.itemsList.innerHTML = '';
    }

    renderNodeTree() {
        if (!this.currentGame || !this.currentGame.nodes) {
            this.nodeTree.innerHTML = '<div class="empty-state"><p>暂无节点</p></div>';
            return;
        }

        this.nodeTree.innerHTML = this.currentGame.nodes.map(node => `
            <div class="tree-node ${this.currentNode && this.currentNode.id === node.id ? 'selected' : ''}" data-id="${node.id}">
                <div class="node-label">
                    <span class="node-icon"></span>
                    <span>${node.title || '未命名节点'}</span>
                </div>
                <span class="delete-btn" data-id="${node.id}">×</span>
            </div>
        `).join('');

        this.nodeTree.querySelectorAll('.tree-node').forEach(node => {
            node.addEventListener('click', (e) => {
                if (!e.target.classList.contains('delete-btn')) {
                    this.selectNode(node.dataset.id);
                }
            });
        });

        this.nodeTree.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteNode(btn.dataset.id);
            });
        });
    }
    
    renderNodeOptions() {
        if (!this.currentGame || !this.currentGame.nodes || !this.inputs.nodeNextNode) return;
        
        const currentNodeId = this.currentNode?.id;
        
        this.inputs.nodeNextNode.innerHTML = '<option value="">选择跳转目标...</option>' + 
            this.currentGame.nodes
                .filter(node => node.id !== currentNodeId)  // 排除当前节点
                .map(node => `<option value="${node.id}">${node.title || node.id}</option>`)
                .join('');
        
        // 添加"结局"选项
        this.inputs.nodeNextNode.innerHTML += '<option value="__ending__">游戏结束（结局）</option>';
    }

    selectNode(nodeId) {
        if (!this.currentGame) return;

        this.currentNode = this.currentGame.nodes.find(n => n.id === nodeId);
        if (!this.currentNode) return;

        this.inputs.nodeId.value = this.currentNode.id;
        this.inputs.nodeIsStart.checked = this.currentNode.isStart || false;
        this.inputs.nodeIsEnding.checked = this.currentNode.isEnding || false;
        this.inputs.nodeTitle.value = this.currentNode.title || '';
        this.inputs.nodeNarrative.value = this.currentNode.narrative || '';
        this.inputs.nodeBackground.value = this.currentNode.background || '';
        this.inputs.nodeVideo.value = this.currentNode.video || '';
        this.inputs.nodeBgm.value = this.currentNode.bgm || '';

        if (this.inputs.nodeBackgroundAssetId) this.inputs.nodeBackgroundAssetId.value = this.currentNode.backgroundAssetId || '';
        if (this.inputs.nodeVideoAssetId) this.inputs.nodeVideoAssetId.value = this.currentNode.videoAssetId || '';
        if (this.inputs.nodeBgmAssetId) this.inputs.nodeBgmAssetId.value = this.currentNode.bgmAssetId || '';

        this.loadAndShowAssetPreviews();

        if (this.inputs.nodeNextNode) {
            this.renderNodeOptions();
            this.inputs.nodeNextNode.value = this.currentNode.nextNode || '';
        }

        this.renderChoices();

        this.panels.gameMeta.classList.add('hidden');
        this.panels.items.classList.add('hidden');
        this.panels.assets.classList.add('hidden');
        this.panels.storyViz.classList.add('hidden');
        this.panels.nodeEditor.classList.remove('hidden');

        const sidebarGameList = document.getElementById('sidebar-game-list');
        const sidebarNodeTree = document.getElementById('sidebar-node-tree');
        sidebarGameList.classList.remove('hidden');
        sidebarNodeTree.classList.remove('hidden');
        this.renderSelectedGameOnly();

        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelector('.tab-btn[data-panel="node-editor"]').classList.add('active');

        this.renderNodeTree();
    }

    updateCurrentNode() {
        if (!this.currentNode) return;

        this.currentNode.title = this.inputs.nodeTitle.value;
        this.currentNode.narrative = this.inputs.nodeNarrative.value;
        this.currentNode.background = this.inputs.nodeBackground.value;
        this.currentNode.backgroundAssetId = parseInt(this.inputs.nodeBackgroundAssetId?.value) || null;
        this.currentNode.video = this.inputs.nodeVideo.value;
        this.currentNode.videoAssetId = parseInt(this.inputs.nodeVideoAssetId?.value) || null;
        this.currentNode.bgm = this.inputs.nodeBgm.value;
        this.currentNode.bgmAssetId = parseInt(this.inputs.nodeBgmAssetId?.value) || null;
        this.currentNode.isStart = this.inputs.nodeIsStart.checked;
        this.currentNode.isEnding = this.inputs.nodeIsEnding.checked;
        
        // 节点级别的跳转目标
        if (this.inputs.nodeNextNode) {
            const nextNodeValue = this.inputs.nodeNextNode.value;
            if (nextNodeValue === '__ending__' || this.currentNode.isEnding) {
                this.currentNode.isEnding = true;
                this.currentNode.nextNode = null;
            } else {
                this.currentNode.isEnding = false;
                this.currentNode.nextNode = nextNodeValue || null;
            }
        }

        this.saveData();
        this.renderNodeTree();
    }

    addNode() {
        if (!this.currentGame) {
            alert('请先选择或创建一个游戏');
            return;
        }

        const newNode = {
            id: `node_${Date.now()}`,
            title: '新节点',
            narrative: '',
            background: '',
            video: '',
            bgm: '',
            choices: []
        };

        this.currentGame.nodes.push(newNode);
        this.saveData();
        this.renderNodeTree();
        this.selectNode(newNode.id);
    }

    deleteNode(nodeId) {
        if (!this.currentGame) return;

        if (confirm('确定要删除这个节点吗？')) {
            this.currentGame.nodes = this.currentGame.nodes.filter(n => n.id !== nodeId);
            this.currentNode = null;
            this.saveData();
            this.renderNodeTree();
            this.panels.nodeEditor.classList.add('hidden');
            this.panels.gameMeta.classList.remove('hidden');
        }
    }

    renderChoices() {
        if (!this.currentNode) return;

        this.choicesList.innerHTML = this.currentNode.choices.map((choice, index) => `
            <div class="choice-item" data-index="${index}">
                <div class="choice-header">
                    <span>选项 ${index + 1}</span>
                    <span class="choice-delete" data-index="${index}">×</span>
                </div>
                <textarea placeholder="选项文字" data-field="text" data-index="${index}">${choice.text || ''}</textarea>
                
                <div class="choice-results">
                    <label>随机结果:</label>
                    <div class="results-list">
                        ${(choice.randomResults || []).map((result, rIdx) => `
                            <div class="result-group">
                                <div class="result-header-row">
                                    <span class="result-delete" data-choice="${index}" data-result="${rIdx}">×</span>
                                </div>
                                <textarea placeholder="结果文字（如：成功）" class="result-text" data-choice="${index}" data-result="${rIdx}">${result.text || ''}</textarea>
                                
                                <div class="result-effects">
                                    <div class="effects-header">
                                        <span>属性</span>
                                        <span>正负向</span>
                                        <span>最小值</span>
                                        <span>最大值</span>
                                        <span></span>
                                    </div>
                                    <div class="effects-list">
                                        ${(() => {
                                            const effects = result.effects || [{ attr: result.attr, direction: result.direction, minValue: result.minValue, maxValue: result.maxValue }];
                                            return effects.map((effect, eIdx) => `
                                                <div class="effect-item" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">
                                                    <select class="effect-attr" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">
                                                        <option value="">选择属性</option>
                                                        ${this.attributes.map(a => `<option value="${a.name}" ${effect.attr === a.name ? 'selected' : ''}>${a.name}</option>`).join('')}
                                                    </select>
                                                    <select class="effect-direction" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">
                                                        <option value="positive" ${effect.direction === 'positive' || !effect.direction ? 'selected' : ''}>正向 (+)</option>
                                                        <option value="negative" ${effect.direction === 'negative' ? 'selected' : ''}>负向 (-)</option>
                                                    </select>
                                                    <input type="number" placeholder="0" value="${effect.minValue !== undefined ? effect.minValue : ''}" class="effect-min" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">
                                                    <input type="number" placeholder="0" value="${effect.maxValue !== undefined ? effect.maxValue : ''}" class="effect-max" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">
                                                    <span class="effect-delete" data-choice="${index}" data-result="${rIdx}" data-effect="${eIdx}">×</span>
                                                </div>
                                            `).join('');
                                        })()}
                                    </div>
                                    <button class="btn small add-effect-btn" data-choice="${index}" data-result="${rIdx}">+ 添加属性效果</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <button class="btn small add-result-btn" data-choice="${index}">+ 添加结果</button>
                </div>
            </div>
        `).join('');
    }

    addChoice() {
        if (!this.currentNode) return;

        this.currentNode.choices.push({
            id: `choice_${Date.now()}`,
            text: '',
            resultText: '',
            randomResults: []
        });

        this.saveData();
        this.renderChoices();
    }

    renderItems() {
        if (!this.currentGame) return;

        if (this.items.length === 0) {
            this.itemsList.innerHTML = '<div class="empty-state"><p>暂无物品</p></div>';
            return;
        }

        this.itemsList.innerHTML = this.items.map((item, index) => `
            <div class="item-card" data-index="${index}">
                <div class="item-info">
                    <h4>${item.name || '未命名物品'}</h4>
                    <p>${item.description || ''}</p>
                </div>
                <div class="item-actions">
                    <button class="btn small" data-action="edit" data-index="${index}">编辑</button>
                    <button class="btn small" data-action="delete" data-index="${index}">删除</button>
                </div>
            </div>
        `).join('');

        this.itemsList.querySelectorAll('.item-card button').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.index);
                if (btn.dataset.action === 'edit') {
                    this.editItem(index);
                } else if (btn.dataset.action === 'delete') {
                    this.deleteItem(index);
                }
            });
        });
    }

    showItemModal(item = null, index = null) {
        this.editingItemIndex = index;

        if (item) {
            this.inputs.itemId.value = item.id || '';
            this.inputs.itemName.value = item.name || '';
            this.inputs.itemDesc.value = item.description || '';
            this.inputs.itemStackable.checked = item.stackable !== false;
            this.inputs.itemMaxStack.value = item.maxStack || 99;
            this.inputs.itemIcon.value = item.icon || '';
            // 解析效果JSON
            if (item.useEffects) {
                this.inputs.itemEffects.value = JSON.stringify(item.useEffects, null, 2);
            } else {
                this.inputs.itemEffects.value = '';
            }
        } else {
            this.inputs.itemId.value = `item_${Date.now()}`;
            this.inputs.itemName.value = '';
            this.inputs.itemDesc.value = '';
            this.inputs.itemStackable.checked = true;
            this.inputs.itemMaxStack.value = 99;
            this.inputs.itemIcon.value = '';
            this.inputs.itemEffects.value = '';
        }

        this.showModal('item');
    }

    editItem(index) {
        this.showItemModal(this.items[index], index);
    }

    saveItem() {
        let useEffects = [];
        try {
            if (this.inputs.itemEffects.value.trim()) {
                useEffects = JSON.parse(this.inputs.itemEffects.value);
            }
        } catch (e) {
            alert('使用效果JSON格式错误，请检查');
            return;
        }

        const item = {
            id: this.inputs.itemId.value,
            name: this.inputs.itemName.value,
            description: this.inputs.itemDesc.value,
            stackable: this.inputs.itemStackable.checked,
            maxStack: parseInt(this.inputs.itemMaxStack.value) || 99,
            icon: this.inputs.itemIcon.value,
            useEffects: useEffects
        };

        if (this.editingItemIndex !== null) {
            this.items[this.editingItemIndex] = item;
        } else {
            this.items.push(item);
        }

        if (this.currentGame) {
            this.currentGame.items = this.items;
            this.saveData();
        }

        this.hideModal('item');
        this.renderItems();
    }

    deleteItem(index) {
        if (confirm('确定要删除这个物品吗？')) {
            this.items.splice(index, 1);
            if (this.currentGame) {
                this.currentGame.items = this.items;
                this.saveData();
            }
            this.renderItems();
        }
    }

    renderAttributes() {
        if (this.attributes.length === 0) {
            this.attributesList.innerHTML = '<div class="empty-state"><p>暂无属性</p></div>';
            return;
        }

        this.attributesList.innerHTML = this.attributes.map((attr, index) => `
            <div class="attribute-item">
                <div class="attr-row">
                    <input type="text" value="${attr.name || ''}" placeholder="名称" data-index="${index}" data-field="name">
                </div>
                <div class="attr-row attr-values">
                    <div class="attr-field">
                        <label>默认值</label>
                        <input type="number" value="${attr.default || 0}" data-index="${index}" data-field="default">
                    </div>
                    <div class="attr-field">
                        <label>最小值</label>
                        <input type="number" value="${attr.min || 0}" data-index="${index}" data-field="min">
                    </div>
                    <div class="attr-field">
                        <label>最大值</label>
                        <input type="number" value="${attr.max || 100}" data-index="${index}" data-field="max">
                    </div>
                </div>
                <div class="attr-row attr-options">
                    <label class="attr-checkbox">
                        <input type="checkbox" ${attr.isMain ? 'checked' : ''} data-index="${index}" data-field="isMain">
                        主属性
                    </label>
                    <label class="attr-checkbox">
                        <input type="checkbox" ${attr.showAlways ? 'checked' : ''} data-index="${index}" data-field="showAlways">
                        始终显示
                    </label>
                </div>
                <div class="attr-row">
                    <textarea class="attr-description" placeholder="属性描述（选填）" data-index="${index}" data-field="description">${attr.description || ''}</textarea>
                </div>
                <span class="attr-delete" data-index="${index}">×</span>
            </div>
        `).join('');

        this.attributesList.querySelectorAll('.attribute-item input, .attribute-item textarea').forEach(input => {
            input.addEventListener('input', (e) => {
                const index = parseInt(e.target.dataset.index);
                const field = e.target.dataset.field;
                let value;
                if (field === 'default' || field === 'min' || field === 'max') {
                    value = parseInt(e.target.value) || 0;
                } else if (field === 'isMain' || field === 'showAlways') {
                    value = e.target.checked;
                } else {
                    value = e.target.value;
                }
                this.attributes[index][field] = value;
                this.saveData();
            });
        });

        this.attributesList.querySelectorAll('.attr-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.index);
                this.attributes.splice(index, 1);
                this.saveData();
                this.renderAttributes();
            });
        });
    }

    // 生成唯一ID
    generateAttrId() {
        let id, exists;
        do {
            id = 'attr_' + Math.random().toString(36).substr(2, 9);
            exists = this.attributes.some(a => a.id === id);
        } while (exists);
        return id;
    }

    addAttribute() {
        this.attributes.push({
            id: this.generateAttrId(),
            name: '新属性',
            default: 100,
            min: 0,
            max: 100,
            description: ''
        });
        this.saveData();
        this.renderAttributes();
    }

    generateCharacterId() {
        let id, exists;
        do {
            id = 'char_' + Math.random().toString(36).substr(2, 9);
            exists = this.characters.some(c => c.id === id);
        } while (exists);
        return id;
    }

    addCharacter() {
        const defaultAttrValues = {};
        this.attributes.forEach(attr => {
            defaultAttrValues[attr.id] = attr.default || 0;
        });

        this.characters.push({
            id: this.generateCharacterId(),
            name: '新角色',
            attrValues: defaultAttrValues
        });
        this.saveData();
        this.renderCharacters();
    }

    deleteCharacter(index) {
        this.characters.splice(index, 1);
        this.saveData();
        this.renderCharacters();
    }

    renderCharacters() {
        if (this.characters.length === 0) {
            this.characterList.innerHTML = '<div class="empty-state"><p>暂无角色</p></div>';
            return;
        }

        this.characterList.innerHTML = this.characters.map((char, index) => {
            const attrInputs = this.attributes.map(attr => `
                <div class="character-attr">
                    <label>${attr.name}:</label>
                    <input type="number" value="${char.attrValues[attr.id] ?? attr.default ?? 0}"
                           data-char-index="${index}" data-attr-id="${attr.id}">
                </div>
            `).join('');

            return `
                <div class="character-item">
                    <div class="character-header">
                        <input type="text" value="${char.name || ''}" placeholder="角色名称"
                               data-char-index="${index}" data-field="name">
                        <span class="character-delete" data-char-index="${index}">×</span>
                    </div>
                    <div class="character-attrs">
                        ${attrInputs}
                    </div>
                </div>
            `;
        }).join('');

        this.characterList.querySelectorAll('.character-item input').forEach(input => {
            input.addEventListener('input', (e) => {
                const charIndex = parseInt(e.target.dataset.charIndex);
                const field = e.target.dataset.field;
                const attrId = e.target.dataset.attrId;

                if (field === 'name') {
                    this.characters[charIndex].name = e.target.value;
                } else if (attrId) {
                    this.characters[charIndex].attrValues[attrId] = parseInt(e.target.value) || 0;
                }
                this.saveData();
            });
        });

        this.characterList.querySelectorAll('.character-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.charIndex);
                this.deleteCharacter(index);
            });
        });
    }

    async loadAssetsForCurrentGame() {
        if (!this.currentGame) {
            this.assets = [];
            this.renderAssets();
            return;
        }

        try {
            const response = await fetch(`/api/assets/${this.currentGame.id}`);
            this.assets = await response.json();
        } catch (err) {
            console.error('加载素材失败:', err);
            this.assets = [];
        }
        this.renderAssets();
    }

    renderAssets() {
        if (this.assets.length === 0) {
            this.assetsList.innerHTML = '<div class="empty-state"><p>暂无素材</p></div>';
            this.renderAssetsCarousel();
            return;
        }

        this.renderAssetsCarousel();

        const imageAssets = this.assets.filter(a => a.type?.startsWith('image'));
        const otherAssets = this.assets.filter(a => !a.type?.startsWith('image'));

        this.assetsList.innerHTML = otherAssets.map((asset, idx) => {
            const realIndex = this.assets.indexOf(asset);
            let icon = '📄';
            if (asset.type?.startsWith('audio')) icon = '🎵';
            else if (asset.type?.startsWith('video')) icon = '🎬';

            return `
                <div class="asset-item" data-index="${realIndex}">
                    <div class="asset-icon">${icon}</div>
                    <div class="asset-name">${asset.filename || '未知文件'}</div>
                    <button class="asset-delete-btn" data-index="${realIndex}">删除</button>
                </div>
            `;
        }).join('');

        if (otherAssets.length === 0) {
            this.assetsList.innerHTML = '<div class="empty-state"><p>暂无音频或视频素材</p></div>';
        }

        this.assetsList.querySelectorAll('.asset-delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                const asset = this.assets[index];
                if (!asset) return;

                if (confirm(`删除素材 "${asset.filename}"?`)) {
                    try {
                        await fetch(`/api/assets/${asset.id}`, { method: 'DELETE' });
                        await this.loadAssetsForCurrentGame();
                    } catch (err) {
                        alert('删除素材失败: ' + err.message);
                    }
                }
            });
        });
    }

    renderAssetsCarousel() {
        const carousel = document.getElementById('assets-carousel');
        const imageAssets = this.assets.filter(a => a.type?.startsWith('image'));

        if (imageAssets.length === 0) {
            carousel.innerHTML = '';
            return;
        }

        carousel.innerHTML = `
            <div class="carousel-container">
                <div class="carousel-track">
                    ${imageAssets.map((asset, idx) => `
                        <div class="carousel-slide" data-index="${idx}">
                            <img src="${asset.filepath}" alt="${asset.filename}">
                            <button class="carousel-delete-btn" data-asset-id="${asset.id}" data-filename="${asset.filename}">删除</button>
                        </div>
                    `).join('')}
                </div>
                ${imageAssets.length > 1 ? `
                    <button class="carousel-nav carousel-prev">‹</button>
                    <button class="carousel-nav carousel-next">›</button>
                    <div class="carousel-dots">
                        ${imageAssets.map((_, idx) => `<span class="carousel-dot" data-index="${idx}"></span>`).join('')}
                    </div>
                ` : ''}
            </div>
        `;

        let currentIndex = 0;
        const track = carousel.querySelector('.carousel-track');
        const slides = carousel.querySelectorAll('.carousel-slide');
        const prevBtn = carousel.querySelector('.carousel-prev');
        const nextBtn = carousel.querySelector('.carousel-next');
        const dots = carousel.querySelectorAll('.carousel-dot');

        const updateCarousel = () => {
            track.style.transform = `translateX(-${currentIndex * 100}%)`;
            dots.forEach((dot, idx) => dot.classList.toggle('active', idx === currentIndex));
        };

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                currentIndex = (currentIndex - 1 + slides.length) % slides.length;
                updateCarousel();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                currentIndex = (currentIndex + 1) % slides.length;
                updateCarousel();
            });
        }

        dots.forEach(dot => {
            dot.addEventListener('click', () => {
                currentIndex = parseInt(dot.dataset.index);
                updateCarousel();
            });
        });

        carousel.querySelectorAll('.carousel-delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const assetId = btn.dataset.assetId;
                const filename = btn.dataset.filename;

                if (confirm(`删除素材 "${filename}"?`)) {
                    try {
                        await fetch(`/api/assets/${assetId}`, { method: 'DELETE' });
                        await this.loadAssetsForCurrentGame();
                    } catch (err) {
                        alert('删除素材失败: ' + err.message);
                    }
                }
            });
        });

        updateCarousel();
    }

    async handleFileUpload(event) {
        const files = Array.from(event.target.files);
        if (files.length === 0 || !this.currentGame) return;

        let uploadedCount = 0;
        let hasError = false;

        for (const file of files) {
            if (file.size > 2 * 1024 * 1024) {
                alert(`文件 "${file.name}" 超过 2MB，跳过`);
                continue;
            }

            try {
                const formData = new FormData();
                formData.append('file', file);
                formData.append('type', file.type.startsWith('image') ? 'image' : file.type.startsWith('video') ? 'video' : 'audio');

                const response = await fetch(`/api/assets/${this.currentGame.id}`, {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) throw new Error('上传失败');
                uploadedCount++;
            } catch (err) {
                hasError = true;
                alert(`文件 "${file.name}" 上传失败: ${err.message}`);
            }
        }

        if (uploadedCount > 0) {
            await this.loadAssetsForCurrentGame();
            this.updateAssetSelectOptions();
        }

        event.target.value = '';
    }

    async handleNodeAssetUpload(event, assetType) {
        const file = event.target.files[0];
        if (!file || !this.currentGame) return;

        const fileInput = event.target;
        const inputKey = fileInput.id.replace('-file', '');
        const nameKey = inputKey.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
        const previewKey = nameKey + 'Preview';
        const assetIdKey = nameKey + 'AssetId';

        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', assetType);

            const response = await fetch(`/api/assets/${this.currentGame.id}`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) throw new Error('上传失败');

            const asset = await response.json();

            this.inputs[nameKey].value = asset.filename;
            if (this.inputs[assetIdKey]) this.inputs[assetIdKey].value = asset.id;

            // 先显示预览，再更新节点
            this.showAssetPreview(nameKey, asset);
            this.updateCurrentNode();
        } catch (err) {
            alert('上传失败: ' + err.message);
        }

        fileInput.value = '';
    }

    async handleCoverImageUpload(event) {
        const file = event.target.files[0];
        if (!file || !this.currentGame) return;

        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', 'image');

            const response = await fetch(`/api/assets/${this.currentGame.id}`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) throw new Error('上传失败');

            const asset = await response.json();

            this.currentGame.coverImage = asset.filename;
            this.currentGame.coverImageFilepath = asset.filepath;
            this.currentGame.coverImageAssetId = asset.id;

            this.inputs.coverImage.value = asset.filename;
            this.inputs.coverImageAssetId = asset.id;

            this.showCoverImagePreview(asset);
            this.saveData();

            await fetch(`/api/games/${this.currentGame.id}/cover`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    coverImage: asset.filename,
                    coverImageFilepath: asset.filepath
                })
            });
        } catch (err) {
            alert('上传失败: ' + err.message);
        }

        event.target.value = '';
    }

    showCoverImagePreview(asset) {
        const previewEl = this.inputs.coverImagePreview;
        if (!previewEl) return;

        previewEl.innerHTML = `
            <img src="${asset.filepath}" alt="${asset.filename}">
            <span class="remove-asset" onclick="editorUI.removeCoverImage()">✕</span>
        `;
    }

    async removeCoverImage() {
        if (!this.currentGame) return;

        this.currentGame.coverImage = '';
        this.currentGame.coverImageFilepath = '';
        this.currentGame.coverImageAssetId = null;

        this.inputs.coverImage.value = '';
        this.inputs.coverImageAssetId = null;

        const previewEl = this.inputs.coverImagePreview;
        if (previewEl) previewEl.innerHTML = '';

        this.saveData();

        try {
            await fetch(`/api/games/${this.currentGame.id}/cover`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    coverImage: '',
                    coverImageFilepath: ''
                })
            });
        } catch (err) {
            console.error('更新封面图片失败:', err);
        }
    }

    async handleBgmUpload(event) {
        const file = event.target.files[0];
        if (!file || !this.currentGame) return;

        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', 'audio');

            const response = await fetch(`/api/assets/${this.currentGame.id}`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) throw new Error('上传失败');

            const asset = await response.json();

            this.currentGame.bgm = asset.filename;
            this.currentGame.bgmFilepath = asset.filepath;
            this.currentGame.bgmAssetId = asset.id;

            this.inputs.bgmAssetId.value = asset.id;

            this.showBgmPreview(asset);
            this.saveData();
        } catch (err) {
            alert('上传失败: ' + err.message);
        }

        event.target.value = '';
    }

    showBgmPreview(asset) {
        const previewEl = this.inputs.bgmPreview;
        if (!previewEl) return;

        previewEl.innerHTML = `
            <audio controls src="${asset.filepath}">
                您的浏览器不支持音频播放
            </audio>
            <button type="button" class="remove-bgm-btn" onclick="editorUI.removeBgm()">移除</button>
        `;
    }

    async removeBgm() {
        if (!this.currentGame) return;

        const assetId = this.currentGame.bgmAssetId;
        this.currentGame.bgm = '';
        this.currentGame.bgmFilepath = '';
        this.currentGame.bgmAssetId = null;

        this.inputs.bgmAssetId.value = '';

        const previewEl = this.inputs.bgmPreview;
        if (previewEl) previewEl.innerHTML = '';

        this.saveData();

        if (assetId) {
            try {
                await fetch(`/api/assets/${assetId}`, { method: 'DELETE' });
            } catch (err) {
                console.error('删除BGM失败:', err);
            }
        }
    }

    async loadCoverImagePreview() {
        if (!this.currentGame) return;
        
        // 兼容下划线和驼峰格式的字段名
        const coverImageAssetId = this.currentGame.cover_image_asset_id || this.currentGame.coverImageAssetId;
        if (!coverImageAssetId) return;

        try {
            const response = await fetch(`/api/assets/${this.currentGame.id}`);
            const allAssets = await response.json();
            // 使用字符串比较来处理数字/字符串类型不匹配的问题
            const asset = allAssets.find(a => String(a.id) === String(coverImageAssetId));

            if (asset) {
                this.currentGame.coverImage = asset.filename;
                this.currentGame.coverImageFilepath = asset.filepath;
                this.showCoverImagePreview(asset);
            }
        } catch (err) {
            console.error('加载封面图片预览失败:', err);
        }
    }

    async loadBgmPreview() {
        if (!this.currentGame) return;

        const bgmAssetId = this.currentGame.bgmAssetId;
        if (!bgmAssetId) return;

        try {
            const response = await fetch(`/api/assets/${this.currentGame.id}`);
            const allAssets = await response.json();
            const asset = allAssets.find(a => String(a.id) === String(bgmAssetId));

            if (asset) {
                this.currentGame.bgm = asset.filename;
                this.currentGame.bgmFilepath = asset.filepath;
                this.showBgmPreview(asset);
            }
        } catch (err) {
            console.error('加载BGM预览失败:', err);
        }
    }

    showAssetPreview(inputKey, asset) {
        const previewKey = inputKey + 'Preview';
        const previewEl = this.inputs[previewKey];
        if (!previewEl) return;

        const filepath = asset.filepath;

        if (asset.type === 'image') {
            previewEl.innerHTML = `
                <img src="${filepath}" alt="${asset.filename}">
                <span class="remove-asset" onclick="editorUI.removeNodeAsset('${inputKey}')">✕</span>
            `;
        } else if (asset.type === 'video') {
            previewEl.innerHTML = `
                <video src="${filepath}" controls></video>
                <span class="remove-asset" onclick="editorUI.removeNodeAsset('${inputKey}')">✕</span>
            `;
        } else if (asset.type === 'audio') {
            previewEl.innerHTML = `
                <audio src="${filepath}" controls></audio>
                <span class="remove-asset" onclick="editorUI.removeNodeAsset('${inputKey}')">✕</span>
            `;
        }
    }

    removeNodeAsset(inputKey) {
        const nameKey = inputKey.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
        this.inputs[nameKey].value = '';
        const assetIdKey = nameKey + 'AssetId';
        if (this.inputs[assetIdKey]) this.inputs[assetIdKey].value = '';
        const previewKey = nameKey + 'Preview';
        if (this.inputs[previewKey]) this.inputs[previewKey].innerHTML = '';
        this.updateCurrentNode();
    }

    async loadAndShowAssetPreviews() {
        if (!this.currentNode || !this.currentGame) return;

        const assetIds = [
            { id: this.currentNode.backgroundAssetId, key: 'nodeBackground', type: 'image' },
            { id: this.currentNode.videoAssetId, key: 'nodeVideo', type: 'video' },
            { id: this.currentNode.bgmAssetId, key: 'nodeBgm', type: 'audio' }
        ].filter(a => a.id);

        if (assetIds.length === 0) {
            this.inputs.nodeBackgroundPreview.innerHTML = '';
            this.inputs.nodeVideoPreview.innerHTML = '';
            this.inputs.nodeBgmPreview.innerHTML = '';
            return;
        }

        try {
            const response = await fetch(`/api/assets/${this.currentGame.id}`);
            const allAssets = await response.json();

            const assetsMap = {};
            allAssets.forEach(a => { assetsMap[String(a.id)] = a; });

            assetIds.forEach(({ id, key, type }) => {
                const asset = assetsMap[String(id)];
                if (asset) {
                    this.showAssetPreview(key, asset);
                }
            });
        } catch (err) {
            console.error('加载素材预览失败:', err);
        }
    }

    renderStoryViz() {
        if (!this.currentGame || !this.currentGame.nodes || this.currentGame.nodes.length === 0) {
            this.storyCanvas.innerHTML = '<div class="empty-state"><p>暂无节点可显示</p></div>';
            return;
        }

        const nodes = this.currentGame.nodes;
        const nodeWidth = 120;
        const nodeHeight = 60;
        const spacingX = 150;
        const spacingY = 100;

        nodes.forEach((node, index) => {
            const row = Math.floor(index / 3);
            const col = index % 3;
            const x = 50 + col * spacingX;
            const y = 50 + row * spacingY;

            node._vizX = x;
            node._vizY = y;
        });

        let svgLines = '';
        nodes.forEach(node => {
            if (node.nextNode) {
                const targetNode = nodes.find(n => n.id === node.nextNode);
                if (targetNode && targetNode._vizX !== undefined) {
                    svgLines += `<line class="story-connection" x1="${node._vizX + nodeWidth}" y1="${node._vizY + nodeHeight/2}" x2="${targetNode._vizX}" y2="${targetNode._vizY + nodeHeight/2}"/>`;
                }
            }
            if (node.choices) {
                node.choices.forEach(choice => {
                    if (choice.target) {
                        const targetNode = nodes.find(n => n.id === choice.target);
                        if (targetNode && targetNode._vizX !== undefined) {
                            svgLines += `<line class="story-connection choice-connection" x1="${node._vizX + nodeWidth/2}" y1="${node._vizY + nodeHeight}" x2="${targetNode._vizX + nodeWidth/2}" y2="${targetNode._vizY}"/>`;
                        }
                    }
                });
            }
        });

        const svgWidth = 50 + 3 * spacingX + nodeWidth + 50;
        const svgHeight = Math.ceil(nodes.length / 3) * spacingY + nodeHeight + 50;

        this.storyCanvas.innerHTML = `
            <svg class="story-svg" width="${svgWidth}" height="${svgHeight}" style="position: absolute; top: 0; left: 0;">
                ${svgLines}
            </svg>
            <div class="story-nodes-container">
                ${nodes.map(node => `
                    <div class="story-node ${this.currentNode && this.currentNode.id === node.id ? 'selected' : ''}" style="left: ${node._vizX}px; top: ${node._vizY}px;" data-id="${node.id}">
                        ${node.title || '未命名'}
                    </div>
                `).join('')}
            </div>
        `;

        this.storyCanvas.querySelectorAll('.story-node').forEach(nodeEl => {
            nodeEl.addEventListener('click', () => {
                this.selectNode(nodeEl.dataset.id);
            });
        });
    }

    async saveGame() {
        if (!this.currentGame) {
            alert('请先选择或创建一个游戏');
            return;
        }

        this.updateCurrentGame();
        
        const gameData = {
            name: this.currentGame.name,
            description: this.currentGame.description || '',
            minPlayers: parseInt(this.currentGame.minPlayers) || 2,
            maxPlayers: parseInt(this.currentGame.maxPlayers) || 8,
            script: {
                meta: {
                    id: this.currentGame.id,
                    name: this.currentGame.name,
                    version: this.currentGame.version || '1.0.0',
                    description: this.currentGame.description,
                    minPlayers: parseInt(this.currentGame.minPlayers) || 2,
                    maxPlayers: parseInt(this.currentGame.maxPlayers) || 8,
                    speech: {
                        enabled: this.currentGame.speechEnabled !== false,
                        rate: parseFloat(this.currentGame.speechRate) || 1.0,
                        voice: this.currentGame.voice || ''
                    },
                    bgm: this.currentGame.bgm || '',
                    bgmFilepath: this.currentGame.bgmFilepath || '',
                    bgmAssetId: this.currentGame.bgmAssetId || null,
                    bgmLoop: this.currentGame.bgmLoop || false,
                    bgmVolume: this.currentGame.bgmVolume || 80
                },
                config: {
                    playerAttributes: this.attributes.map(attr => ({
                        id: attr.id,
                        name: attr.name,
                        default: attr.default,
                        min: attr.min,
                        max: attr.max,
                        isMain: attr.isMain || false,
                        showAlways: attr.showAlways || false,
                        description: attr.description || ''
                    })),
                    itemTypes: this.items.map(item => ({
                        id: item.id,
                        name: item.name,
                        description: item.description,
                        stackable: item.stackable,
                        maxStack: item.maxStack,
                        icon: item.icon,
                        useEffects: item.useEffects || []
                    })),
                    gameState: {}
                },
                characters: this.characters,
                story: {}
            }
        };

        // 构建剧情节点
        if (this.currentGame.nodes) {
            for (const node of this.currentGame.nodes) {
                const choicesWithIds = (node.choices || []).map((choice, idx) => ({
                    id: choice.id || `choice_${Date.now()}_${idx}`,
                    text: choice.text || '',
                    resultText: choice.resultText || '',
                    effects: choice.effects || [],
                    randomResults: choice.randomResults || []
                }));
                gameData.script.story[node.id] = {
                    title: node.title || '',
                    narrative: node.narrative || '',
                    background: node.background || '',
                    backgroundAssetId: node.backgroundAssetId || null,
                    video: node.video || '',
                    videoAssetId: node.videoAssetId || null,
                    bgm: node.bgm || '',
                    bgmAssetId: node.bgmAssetId || null,
                    nextNode: node.nextNode || null,
                    isStart: node.isStart || false,
                    isEnding: node.isEnding || false,
                    choices: choicesWithIds
                };
            }
        }

        try {
            // 先检查游戏是否已存在
            const checkRes = await fetch(`/api/games/${this.currentGame.id}`);
            
            if (checkRes.ok) {
                // 游戏已存在，执行更新
                const updateRes = await fetch(`/api/games/${this.currentGame.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(gameData)
                });
                if (updateRes.ok) {
                    alert('游戏保存成功！');
                } else {
                    throw new Error('更新失败');
                }
            } else {
                // 游戏不存在，创建新的
                const createRes = await fetch('/api/games', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(gameData)
                });
                if (createRes.ok) {
                    const result = await createRes.json();
                    this.currentGame.id = result.id;
                    alert('游戏保存成功！');
                } else {
                    throw new Error('创建失败');
                }
            }
        } catch (error) {
            console.error('保存失败:', error);
            alert('保存失败: ' + error.message);
        }
    }

    convertStoryToNodes(story) {
        const nodes = [];
        for (const [id, data] of Object.entries(story)) {
            nodes.push({
                id: id,
                title: data.title || '',
                narrative: data.narrative || '',
                background: data.background || '',
                backgroundAssetId: data.backgroundAssetId || null,
                video: data.video || '',
                videoAssetId: data.videoAssetId || null,
                bgm: data.bgm || '',
                bgmAssetId: data.bgmAssetId || null,
                nextNode: data.nextNode || null,
                isStart: data.isStart || false,
                isEnding: data.isEnding || false,
                choices: data.choices || []
            });
        }
        return nodes;
    }

    testGame() {
        if (!this.currentGame) {
            alert('请先选择或创建一个游戏');
            return;
        }

        this.showModal('test');
        this.runTestGame();
    }

    runTestGame() {
        const container = document.getElementById('test-game-container');

        const startNode = this.currentGame.nodes.find(n => n.id === 'start') || this.currentGame.nodes[0];
        if (!startNode) {
            container.innerHTML = '<div class="empty-state"><p>没有可用的起始节点</p></div>';
            return;
        }

        this.testCurrentNode = startNode;
        this.testGameLoop(container);
    }

    testGameLoop(container) {
        if (!this.testCurrentNode) return;

        container.innerHTML = `
            <div style="padding: 1rem;">
                <h3 style="margin-bottom: 0.5rem;">${this.testCurrentNode.title || '未命名节点'}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 1rem; white-space: pre-wrap;">${this.testCurrentNode.narrative || ''}</p>
                <div id="test-choices" style="display: flex; flex-direction: column; gap: 0.5rem;"></div>
            </div>
        `;

        const choicesContainer = document.getElementById('test-choices');

        if (this.testCurrentNode.choices && this.testCurrentNode.choices.length > 0) {
            this.testCurrentNode.choices.forEach(choice => {
                const btn = document.createElement('button');
                btn.className = 'btn';
                btn.textContent = choice.text || '继续';
                btn.addEventListener('click', () => {
                    const targetNode = this.currentGame.nodes.find(n => n.id === choice.target);
                    if (targetNode) {
                        this.testCurrentNode = targetNode;
                        this.testGameLoop(container);
                    }
                });
                choicesContainer.appendChild(btn);
            });
        } else {
            const endBtn = document.createElement('button');
            endBtn.className = 'btn secondary';
            endBtn.textContent = '结束';
            endBtn.addEventListener('click', () => {
                container.innerHTML = '<div class="empty-state"><p>游戏结束</p></div>';
            });
            choicesContainer.appendChild(endBtn);
        }
    }

    closeTest() {
        this.hideModal('test');
        this.testCurrentNode = null;
    }

    goBackToGame() {
        window.location.href = 'index.html';
    }

    showModal(modalName) {
        this.modals[modalName].classList.add('active');
    }

    hideModal(modalName) {
        this.modals[modalName].classList.remove('active');
    }
    
    async showPanel(panelName) {
        Object.values(this.panels).forEach(panel => panel.classList.add('hidden'));

        const sidebarGameList = document.getElementById('sidebar-game-list');
        const sidebarNodeTree = document.getElementById('sidebar-node-tree');

        if (panelName === 'game-info') {
            this.panels.gameMeta.classList.remove('hidden');
            sidebarGameList.classList.remove('hidden');
            sidebarNodeTree.classList.add('hidden');
            this.renderGameList();
        } else if (panelName === 'node-editor') {
            if (this.currentGame) {
                sidebarGameList.classList.remove('hidden');
                sidebarNodeTree.classList.remove('hidden');
                this.renderSelectedGameOnly();
            } else {
                sidebarGameList.classList.remove('hidden');
                sidebarNodeTree.classList.add('hidden');
            }
            if (!this.currentNode && this.currentGame?.nodes?.length > 0) {
                this.selectNode(this.currentGame.nodes[0].id);
            }
            if (this.currentNode) {
                this.panels.nodeEditor.classList.remove('hidden');
            } else {
                this.panels.gameMeta.classList.remove('hidden');
            }
        } else if (panelName === 'items') {
            this.panels.items.classList.remove('hidden');
            sidebarGameList.classList.remove('hidden');
            sidebarNodeTree.classList.add('hidden');
            if (this.currentGame) {
                this.renderSelectedGameOnly();
            } else {
                this.renderGameList();
            }
            await this.reloadGameData();
            this.renderItems();
        } else if (panelName === 'assets') {
            this.panels.assets.classList.remove('hidden');
            sidebarGameList.classList.remove('hidden');
            sidebarNodeTree.classList.add('hidden');
            if (this.currentGame) {
                this.renderSelectedGameOnly();
            } else {
                this.renderGameList();
            }
            await this.loadAssetsForCurrentGame();
            this.renderAssets();
        } else if (panelName === 'storyViz') {
            this.panels.storyViz.classList.remove('hidden');
            sidebarGameList.classList.remove('hidden');
            sidebarNodeTree.classList.add('hidden');
            if (this.currentGame) {
                this.renderSelectedGameOnly();
            } else {
                this.renderGameList();
            }
            await this.reloadGameData();
            this.renderStoryViz();
        }
    }

    renderSelectedGameOnly() {
        if (!this.currentGame) return;

        const container = document.getElementById('game-list');
        const coverPath = this.currentGame.cover_image_filepath || this.currentGame.coverImageFilepath;
        const coverStyle = coverPath
            ? `style="background-image: url('${coverPath}'); background-size: cover; background-position: center;"`
            : '';
        const coverClass = coverPath ? 'has-cover' : 'no-cover';

        container.innerHTML = `
            <div class="list-item ${coverClass} selected" data-id="${this.currentGame.id}" ${coverStyle}>
                <span class="game-name">${this.currentGame.name || '未命名游戏'}</span>
            </div>
        `;

        container.querySelector('.list-item').addEventListener('click', () => {
            this.selectGame(this.currentGame.id);
        });
    }

    async reloadGameData() {
        if (!this.currentGame?.id) return;

        try {
            const response = await fetch(`/api/games/${this.currentGame.id}`);
            if (!response.ok) throw new Error('加载游戏失败');
            this.currentGame = await response.json();

            const script = this.currentGame.script || {};
            const config = script.config || {};
            this.items = config.itemTypes || [];
            this.attributes = config.playerAttributes || [];
            this.currentGame.nodes = this.convertStoryToNodes(script.story || {});
        } catch (err) {
            console.error('重新加载游戏数据失败:', err);
        }
    }
}