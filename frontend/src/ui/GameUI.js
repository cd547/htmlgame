export class GameUI {
    constructor() {
        this.selectedSave = null;
        this.players = [];
        this.speechEnabled = true;
        this.speechRate = 1;
        this.gameEngine = null;
        this.selectedGameId = null;
        this.selectedPlayerIndex = null;
        this.bgmAudio = null;
        this.lastBgm = null;
        this.lastNarrative = null;

        this.init();
    }

init() {
        this.bindElements();
        this.bindEvents();
        this.loadGames();
        this.loadSaves();
    }
    
    bindElements() {
        this.screens = {
            mainMenu: document.getElementById('main-menu'),
            playerSetup: document.getElementById('player-setup'),
            gameScreen: document.getElementById('game-screen'),
            endingScreen: document.getElementById('ending-screen'),
            resultScreen: document.getElementById('result-screen')
        };

        this.containers = {
            gamesContainer: document.getElementById('games-container'),
            savesContainer: document.getElementById('saves-container'),
            playerList: document.getElementById('player-list'),
            devStoryStatus: document.getElementById('dev-story-status'),
            devPlayerStatus: document.getElementById('dev-player-status'),
            devLogs: document.getElementById('dev-logs')
        };

        this.modals = {
            playerStatus: document.getElementById('player-status-panel'),
            result: document.getElementById('result-modal'),
            save: document.getElementById('save-modal'),
            devPanel: document.getElementById('dev-panel'),
            error: document.getElementById('error-modal'),
            ending: document.getElementById('ending-screen')
        };
    }

    bindEvents() {
        document.getElementById('new-game-btn').addEventListener('click', () => this.showPlayerSetup());
        document.getElementById('continue-btn').addEventListener('click', () => this.continueGame());
        document.getElementById('delete-save-btn').addEventListener('click', () => this.deleteSave());
        document.getElementById('editor-btn').addEventListener('click', () => this.openEditor());

        document.getElementById('start-game-btn').addEventListener('click', () => this.startGame());
        document.getElementById('back-to-menu-btn').addEventListener('click', () => this.showScreen('mainMenu'));

        document.getElementById('add-character-btn').addEventListener('click', () => this.showCharacterSelectModal());
        document.getElementById('confirm-character-btn').addEventListener('click', () => this.hideCharacterSelectModal());

        document.getElementById('exit-game-btn').addEventListener('click', () => this.exitGame());
        document.getElementById('end-round-btn').addEventListener('click', () => this.endRound());
        document.getElementById('speak-btn').addEventListener('click', () => this.speakNarrative());
        document.getElementById('pause-speech-btn').addEventListener('click', () => this.pauseSpeech());
        document.getElementById('speech-rate-btn').addEventListener('click', () => this.cycleSpeechRate());
        document.getElementById('player-status-btn').addEventListener('click', () => this.showPlayerStatus());
        document.getElementById('save-game-btn').addEventListener('click', () => this.showSaveModal());
        document.getElementById('dev-mode-btn').addEventListener('click', () => this.toggleDevPanel());

        document.getElementById('close-status-btn').addEventListener('click', () => this.hideModal('playerStatus'));
        document.getElementById('next-round-btn').addEventListener('click', () => this.nextRound());
        document.getElementById('confirm-save-btn').addEventListener('click', () => this.confirmSave());
        document.getElementById('cancel-save-btn').addEventListener('click', () => this.hideModal('save'));
        document.getElementById('close-dev-btn').addEventListener('click', () => this.hideModal('devPanel'));
        document.getElementById('clear-logs-btn').addEventListener('click', () => this.clearLogs());
        document.getElementById('export-logs-btn').addEventListener('click', () => this.exportLogs());
        document.getElementById('error-back-btn').addEventListener('click', () => this.returnToMenu());
        document.getElementById('ending-menu-btn').addEventListener('click', () => this.returnToMenu());
        document.getElementById('to-next-round-btn').addEventListener('click', () => this.proceedToNextRound());
    }

    showScreen(screenName) {
        Object.values(this.screens).forEach(screen => screen.classList.remove('active'));
        this.screens[screenName].classList.add('active');
    }

    showModal(modalName) {
        this.modals[modalName].classList.add('active');
    }

    hideModal(modalName) {
        this.modals[modalName].classList.remove('active');
    }

    async loadGames() {
        try {
            const response = await fetch('/api/games');
            const games = await response.json();

            if (games.length === 0) {
                this.containers.gamesContainer.innerHTML = '<div class="empty-state"><p>暂无游戏，请在编辑器中创建</p></div>';
                return;
            }

            this.containers.gamesContainer.innerHTML = games.map(game => {
                const coverPath = game.cover_image_filepath || game.coverImageFilepath;
                return `
                    <div class="game-card ${coverPath ? 'has-cover' : 'no-cover'}" data-id="${game.id}" ${coverPath ? `style="background-image: url('${coverPath}'); background-size: cover; background-position: center;"` : ''}>
                        <div class="game-info">
                            <h4>${game.name}</h4>
                        </div>
                    </div>
                `;
            }).join('');

            this.containers.gamesContainer.querySelectorAll('.game-card').forEach(card => {
                card.addEventListener('click', (e) => {
                    this.selectGame(card.dataset.id);
                });
            });
        } catch (error) {
            console.error('加载游戏列表失败:', error);
            this.containers.gamesContainer.innerHTML = '<div class="empty-state"><p>加载失败，请刷新页面重试</p></div>';
        }
    }

selectGame(gameId) {
        this.selectedGameId = gameId;
        document.querySelectorAll('.game-card').forEach(card => card.classList.remove('selected'));
        document.querySelector(`.game-card[data-id="${gameId}"]`).classList.add('selected');
    }
    
    async deleteGame(gameId) {
        if (!confirm('确定要删除这个游戏吗？此操作不可恢复。')) return;
        
        try {
            const response = await fetch(`/api/games/${gameId}`, { method: 'DELETE' });
            if (response.ok) {
                this.loadGames();
                if (this.selectedGameId === gameId) {
                    this.selectedGameId = null;
                }
            } else {
                alert('删除失败');
            }
        } catch (error) {
            console.error('删除游戏失败:', error);
            alert('删除失败');
        }
    }
    
    loadSaves() {
        const saves = this.getSavesFromStorage();
        if (saves.length === 0) {
            this.containers.savesContainer.innerHTML = '<p style="color: #a1a1aa;">暂无存档</p>';
            return;
        }

        this.containers.savesContainer.innerHTML = saves.map((save, index) => `
            <div class="save-item" data-index="${index}">
                <span>${save.name}</span>
                <span style="color: #a1a1aa; font-size: 0.9rem;">${save.date}</span>
            </div>
        `).join('');

        this.containers.savesContainer.querySelectorAll('.save-item').forEach(item => {
            item.addEventListener('click', () => this.selectSave(parseInt(item.dataset.index)));
        });
    }

    getSavesFromStorage() {
        try {
            const saves = localStorage.getItem('boardgame_saves');
            return saves ? JSON.parse(saves) : [];
        } catch {
            return [];
        }
    }

    selectSave(index) {
        this.selectedSave = index;
        document.querySelectorAll('.save-item').forEach(item => item.classList.remove('selected'));
        document.querySelector(`.save-item[data-index="${index}"]`).classList.add('selected');
        document.getElementById('continue-btn').disabled = false;
        document.getElementById('delete-save-btn').disabled = false;
    }

    showPlayerSetup() {
        if (!this.selectedGameId) {
            alert('请先选择游戏');
            return;
        }

        this.selectedCharacters = [];
        document.getElementById('game-name').textContent = '游戏';
        this.showScreen('playerSetup');
        this.updateSelectedCharactersDisplay();
        this.loadGameForSetup();
    }

    async loadGameForSetup() {
        try {
            const response = await fetch(`/api/games/${this.selectedGameId}/script`);
            if (!response.ok) throw new Error('加载游戏失败');
            const script = await response.json();

            const characters = script.characters || [];
            this.availableCharacters = characters;

            const maxLabel = document.getElementById('max-characters-label');
            maxLabel.textContent = characters.length > 0 ? characters.length : 8;

            this.updateSelectedCharactersDisplay();

        } catch (error) {
            console.error('加载游戏数据失败:', error);
            this.availableCharacters = [];
        }
    }

    showCharacterSelectModal() {
        const modal = document.getElementById('character-select-modal');
        const optionsContainer = document.getElementById('character-options');

        if (!this.availableCharacters || this.availableCharacters.length === 0) {
            optionsContainer.innerHTML = '<p>暂无角色可用</p>';
        } else {
            optionsContainer.innerHTML = this.availableCharacters.map(char => {
                const isSelected = this.selectedCharacters.some(c => c.id === char.id);
                const attrTexts = Object.entries(char.attrValues || {})
                    .map(([attrId, value]) => `${attrId}: ${value}`)
                    .join(', ');

                return `
                    <div class="character-option ${isSelected ? 'selected' : ''}" data-char-id="${char.id}">
                        <div class="character-info">
                            <span class="character-name">${char.name}</span>
                            <span class="character-attrs">${attrTexts}</span>
                        </div>
                    </div>
                `;
            }).join('');

            optionsContainer.querySelectorAll('.character-option').forEach(option => {
                option.addEventListener('click', () => {
                    const charId = option.dataset.charId;
                    const char = this.availableCharacters.find(c => c.id === charId);
                    if (!char) return;

                    if (option.classList.contains('selected')) {
                        this.selectedCharacters = this.selectedCharacters.filter(c => c.id !== charId);
                        option.classList.remove('selected');
                    } else {
                        const maxChars = this.availableCharacters.length || 8;
                        if (this.selectedCharacters.length < maxChars) {
                            this.selectedCharacters.push(char);
                            option.classList.add('selected');
                        } else {
                            alert(`最多只能选择 ${maxChars} 个角色`);
                        }
                    }
                });
            });
        }

        modal.classList.remove('hidden');
    }

    hideCharacterSelectModal() {
        document.getElementById('character-select-modal').classList.add('hidden');
        this.updateSelectedCharactersDisplay();
    }

    updateSelectedCharactersDisplay() {
        const container = document.getElementById('selected-characters');

        if (this.selectedCharacters.length === 0) {
            container.innerHTML = '<span style="color: #9ca3af;">尚未选择角色，点击"添加角色"选择</span>';
            return;
        }

        container.innerHTML = this.selectedCharacters.map(char => `
            <div class="selected-character" data-char-id="${char.id}">
                <span>${char.name}</span>
                <span class="remove-char" data-char-id="${char.id}">×</span>
            </div>
        `).join('');

        container.querySelectorAll('.remove-char').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const charId = btn.dataset.charId;
                this.selectedCharacters = this.selectedCharacters.filter(c => c.id !== charId);
                this.updateSelectedCharactersDisplay();
            });
        });
    }

    async startGame() {
        if (this.selectedCharacters.length === 0) {
            alert('请至少选择一个角色');
            return;
        }

        this.players = this.selectedCharacters.map((char, index) => ({
            id: index + 1,
            name: char.name,
            attributes: { ...char.attrValues }
        }));

        this.speechEnabled = document.getElementById('speech-enabled').checked;

        try {
            const response = await fetch(`/api/games/${this.selectedGameId}/script`);
            if (!response.ok) {
                throw new Error('无法加载游戏脚本');
            }
            const script = await response.json();

            await this.initGameEngine(script);
            this.showScreen('gameScreen');
            this.selectedPlayerIndex = null;
            await this.gameEngine.start();

            const state = this.gameEngine.getState();
            console.log('Game state:', state);
            this.updateGameUI(state);
        } catch (error) {
            this.showError('加载游戏失败: ' + error.message);
        }
    }

    async initGameEngine(script) {
        const { GameEngine } = await import('../engine/GameEngine.js');
        this.gameEngine = new GameEngine();
        this.lastNarrative = null;

        this.gameEngine.setScript(script);
        this.gameEngine.setPlayers(this.players);

        this.gameEngine.onStateChange = (state) => this.updateGameUI(state);
        this.gameEngine.onError = (error) => this.showError(error);
        this.gameEngine.onEnding = (result) => this.showEnding(result);
    }

    updateGameUI(state) {
        document.getElementById('game-title').textContent = state.gameName || '游戏进行中';
        document.getElementById('round-display').textContent = `回合 ${state.round || 1}`;
        document.getElementById('node-title').textContent = state.nodeTitle || '';

        const narrativeEl = document.getElementById('narrative-text');
        narrativeEl.textContent = state.narrative || '';

        if (state.narrative && this.gameEngine?.speechEnabled && this.lastNarrative !== state.narrative) {
            this.lastNarrative = state.narrative;
            this.gameEngine.speech?.speak(state.narrative);
        }

        const mediaContainer = document.getElementById('media-container');
        mediaContainer.innerHTML = '';
        if (state.image) {
            const img = document.createElement('img');
            img.src = state.image;
            img.alt = '剧情图片';
            mediaContainer.appendChild(img);
        }

        // 播放背景音乐
        if (state.bgm) {
            if (state.bgm !== this.lastBgm) {
                this.lastBgm = state.bgm;
                if (this.bgmAudio) {
                    this.bgmAudio.pause();
                }
                this.bgmAudio = new Audio(state.bgm);
                this.bgmAudio.loop = state.bgmLoop || false;
                this.bgmAudio.volume = (state.bgmVolume || 80) / 100;
                this.bgmAudio.play().catch(err => console.log('BGM play failed:', err));
            } else if (this.bgmAudio) {
                this.bgmAudio.volume = (state.bgmVolume || 80) / 100;
                this.bgmAudio.loop = state.bgmLoop || false;
                if (this.bgmAudio.paused) {
                    this.bgmAudio.play().catch(err => console.log('BGM play failed:', err));
                }
            }
        } else if (this.bgmAudio) {
            this.bgmAudio.pause();
            this.bgmAudio = null;
            this.lastBgm = null;
        }

        // 显示本轮玩家选择
        const roundChoicesEl = document.getElementById('round-choices');
        if (state.roundChoices && state.roundChoices.length > 0) {
            roundChoicesEl.innerHTML = `
                <h4>本轮选择</h4>
                ${state.roundChoices.map(c => `
                    <div class="round-choice-item">
                        <span class="player">${c.playerName}</span>
                        <span class="choice-text">选择了: ${c.choiceText}</span>
                    </div>
                `).join('')}
            `;
        } else {
            roundChoicesEl.innerHTML = '<div class="round-choice-empty">暂无玩家选择</div>';
        }

        const choicesArea = document.getElementById('choices-area');
        choicesArea.innerHTML = '';
        if (state.choices && state.choices.length > 0) {
            // 显示当前玩家
            if (this.selectedPlayerIndex !== null) {
                const playerName = this.players[this.selectedPlayerIndex]?.name || '';
                const playerLabel = document.createElement('div');
                playerLabel.className = 'current-turn-label';
                playerLabel.textContent = `${playerName} 的回合`;
                choicesArea.appendChild(playerLabel);
            }
            
            state.choices.forEach((choice, index) => {
                const btn = document.createElement('button');
                btn.className = 'choice-btn';
                btn.textContent = choice.text || choice.label || choice.name || `选项 ${choice.id || index + 1}`;
                btn.addEventListener('click', () => this.makeChoice(choice.id));
                choicesArea.appendChild(btn);
            });
        }

        this.updatePlayersBar(state);
        this.updateDevPanel(state);

        const endRoundBtn = document.getElementById('end-round-btn');
        const totalPlayers = this.players.length;
        const playersWhoChose = state.roundChoices?.length || 0;
        endRoundBtn.disabled = playersWhoChose < totalPlayers;
    }

    updatePlayersBar(state) {
        const currentId = state.currentPlayerId;
        const playersBar = document.getElementById('players-status');
        
        // 获取主属性配置
        const playerAttrs = this.gameEngine?.loader?.getConfig()?.playerAttributes || [];
        const mainAttrs = playerAttrs.filter(a => a.showAlways);
        
        playersBar.innerHTML = this.players.map((player, index) => {
            const enginePlayer = this.gameEngine?.players?.getAllPlayers()[index];
            const isActive = enginePlayer?.id === currentId;
            const isSelected = this.selectedPlayerIndex === index;
            const attrs = enginePlayer?.attributes || {};
            
            // 显示标记为"始终显示"的属性
            let attrDisplay = '';
            if (mainAttrs.length > 0) {
                attrDisplay = ' ' + mainAttrs.map(attr => {
                    const val = attrs[attr.name] ?? attr.default;
                    return `${attr.name}:${val}`;
                }).join(' ');
            }
            
            return `<span class="player-badge ${isActive ? 'active' : ''} ${isSelected ? 'selected' : ''}" data-index="${index}">${player.name}${attrDisplay}</span>`;
        }).join('');
        
        // 给玩家徽章添加点击事件来选择玩家
        playersBar.querySelectorAll('.player-badge').forEach(badge => {
            badge.addEventListener('click', () => {
                const index = parseInt(badge.dataset.index);
                this.selectPlayerForTurn(index);
            });
        });

        const displayIndex = this.selectedPlayerIndex !== null ? this.selectedPlayerIndex : 
            (this.gameEngine?.players?.getAllPlayers().findIndex(p => p.id === currentId) ?? -1);
        document.getElementById('current-player-display').textContent =
            displayIndex >= 0 ? `当前玩家: ${this.players[displayIndex]?.name || ''}` : '';
    }

makeChoice(choiceId) {
        if (!this.gameEngine) return;
        
        if (this.selectedPlayerIndex === null) {
            alert('请先点击上方玩家头像确认身份');
            return;
        }
        
        const player = this.gameEngine.players.getAllPlayers()[this.selectedPlayerIndex];
        this.gameEngine.makeChoice(choiceId, player?.id);
        
        // 重置选择，等待下一个玩家确认
        this.selectedPlayerIndex = null;
        this.updateGameUI(this.gameEngine.getState());
    }
    
    selectPlayerForTurn(index) {
        this.selectedPlayerIndex = index;
        this.updateGameUI(this.gameEngine.getState());
    }
    
    speakNarrative() {
        const text = document.getElementById('narrative-text').textContent;
        if (text && 'speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = this.speechRate;
            
            // 从游戏配置获取声音
            const meta = this.gameEngine?.loader?.getMeta();
            const voiceName = meta?.speech?.voice;
            if (voiceName) {
                const voices = speechSynthesis.getVoices();
                const selectedVoiceObj = voices.find(v => v.name === voiceName);
                if (selectedVoiceObj) {
                    utterance.voice = selectedVoiceObj;
                }
            }
            
            speechSynthesis.speak(utterance);
        }
    }

    pauseSpeech() {
        if ('speechSynthesis' in window) {
            if (speechSynthesis.paused) {
                speechSynthesis.resume();
            } else {
                speechSynthesis.pause();
            }
        }
    }

    cycleSpeechRate() {
        const rates = [0.5, 1, 1.5, 2];
        const currentIndex = rates.indexOf(this.speechRate);
        this.speechRate = rates[(currentIndex + 1) % rates.length];
        document.getElementById('speech-rate-btn').textContent = `${this.speechRate}x`;
    }

    showPlayerStatus() {
        const playerList = document.getElementById('player-list');
        
        playerList.innerHTML = this.players.map((player, index) => {
            let enginePlayer = null;
            if (this.gameEngine) {
                const enginePlayers = this.gameEngine.players.getAllPlayers();
                enginePlayer = enginePlayers[index] || null;
            }
            const attributes = enginePlayer?.attributes || {};
            const inventory = enginePlayer?.inventory || [];
            const itemTypes = this.gameEngine ? this.gameEngine.loader.getItemTypes() : [];
            
            const attrHtml = Object.entries(attributes).map(([key, val]) => 
                `<div class="attr-row"><span class="attr-name">${key}:</span><span class="attr-value">${val}</span></div>`
            ).join('');
            
            const invHtml = inventory.length > 0 ? inventory.map(invItem => {
                const itemDef = itemTypes.find(i => i.id === invItem.itemId);
                const itemName = itemDef ? itemDef.name : invItem.itemId;
                const hasEffects = itemDef && itemDef.useEffects && itemDef.useEffects.length > 0;
                return `
                    <div class="inventory-item">
                        <span class="item-name">${itemName} x${invItem.quantity}</span>
                        ${hasEffects ? `<button class="btn small use-item-btn" data-player-index="${index}" data-item="${invItem.itemId}">使用</button>` : ''}
                    </div>
                `;
            }).join('') : '<p class="empty-inv">暂无物品</p>';
            
            return `
                <div class="player-status-item">
                    <div class="player-header">
                        <strong>${player.name}</strong>
                        <span class="player-id">ID: ${player.id}</span>
                    </div>
                    <div class="player-section">
                        <h5>属性</h5>
                        <div class="attributes-list">${attrHtml || '<p class="empty-inv">暂无属性</p>'}</div>
                    </div>
                    <div class="player-section">
                        <h5>背包</h5>
                        <div class="inventory-list">${invHtml}</div>
                    </div>
                </div>
            `;
        }).join('');
        
        this.showModal('playerStatus');
        
        document.querySelectorAll('.use-item-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const playerIndex = parseInt(e.target.dataset.playerIndex);
                const itemId = e.target.dataset.item;
                this.useItem(playerIndex, itemId);
            });
        });
    }
    
    useItem(playerIndex, itemId) {
        if (!this.gameEngine) return;
        
        const players = this.gameEngine.players.getAllPlayers();
        const player = players[playerIndex];
        if (!player) return;
        
        const result = this.gameEngine.useItem(player.id, itemId);
        if (result.success) {
            alert(`使用了 ${result.itemName}`);
            this.showPlayerStatus();
        } else {
            alert(result.message);
        }
    }

    showSaveModal() {
        const saveNameInput = document.getElementById('save-name');
        const saves = this.getSavesFromStorage();
        saveNameInput.value = `存档 ${saves.length + 1}`;
        this.showModal('save');
    }

    confirmSave() {
        const saveName = document.getElementById('save-name').value;
        const saveData = {
            name: saveName,
            date: new Date().toLocaleString('zh-CN'),
            gameId: this.selectedGameId,
            players: this.players,
            state: this.gameEngine ? this.gameEngine.getState() : null
        };

        const saves = this.getSavesFromStorage();
        saves.push(saveData);
        localStorage.setItem('boardgame_saves', JSON.stringify(saves));

        this.hideModal('save');
        this.loadSaves();
        alert('存档成功！');
    }

    continueGame() {
        const saves = this.getSavesFromStorage();
        if (this.selectedSave !== null && saves[this.selectedSave]) {
            const save = saves[this.selectedSave];
            this.selectedGameId = save.gameId;
            this.players = save.players;

            this.showScreen('gameScreen');
            this.initGameEngine();
            if (save.state) {
                this.gameEngine.loadState(save.state);
            }
        }
    }

    deleteSave() {
        if (this.selectedSave !== null) {
            const saves = this.getSavesFromStorage();
            saves.splice(this.selectedSave, 1);
            localStorage.setItem('boardgame_saves', JSON.stringify(saves));
            this.selectedSave = null;
            document.getElementById('continue-btn').disabled = true;
            document.getElementById('delete-save-btn').disabled = true;
            this.loadSaves();
        }
    }

    nextRound() {
        this.hideModal('result');
        this.proceedToNextNode();
    }

    showEnding(result) {
        const endingContent = document.getElementById('ending-content');
        endingContent.innerHTML = `
            <h3>${result.title || '游戏结束'}</h3>
            <div class="ending-narrative">${result.message || ''}</div>
            <div class="ending-summary">
                <p>本局游戏共进行了 <strong>${this.gameEngine?.roundNumber || 0}</strong> 回合</p>
            </div>
        `;
        this.showScreen('endingScreen');
    }

    showError(error) {
        console.error('Game error:', error);
        const message = error?.message || error?.toString() || '未知错误';
        document.getElementById('error-message').textContent = message;
        this.showModal('error');
    }

    toggleDevPanel() {
        const panel = document.getElementById('dev-panel');
        panel.classList.toggle('active');
    }

    updateDevPanel(state) {
        if (this.containers.devStoryStatus) {
            this.containers.devStoryStatus.textContent = JSON.stringify(state, null, 2);
        }
        if (this.containers.devPlayerStatus && this.players) {
            this.containers.devPlayerStatus.textContent = JSON.stringify(this.players, null, 2);
        }
    }

    addLog(message) {
        const logs = document.getElementById('dev-logs');
        if (logs) {
            const time = new Date().toLocaleTimeString();
            logs.innerHTML += `<div>[${time}] ${message}</div>`;
            logs.scrollTop = logs.scrollHeight;
        }
    }

    clearLogs() {
        const logs = document.getElementById('dev-logs');
        if (logs) {
            logs.innerHTML = '';
        }
    }

    exportLogs() {
        const logs = document.getElementById('dev-logs');
        if (logs) {
            const blob = new Blob([logs.innerText], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `game_logs_${Date.now()}.txt`;
            a.click();
            URL.revokeObjectURL(url);
        }
    }

    openEditor() {
        window.open('editor.html', '_blank');
    }

    returnToMenu() {
        Object.values(this.modals).forEach(modal => modal.classList.remove('active'));
        this.showScreen('mainMenu');
        this.loadSaves();
        this.selectedPlayerIndex = null;
        if (this.gameEngine) {
            this.gameEngine = null;
        }
    }
    
    endRound() {
        if (!this.gameEngine) return;

        const results = this.gameEngine.calculateRoundResults();

        if (results.length > 0) {
            this.showResultScreen(results);
        } else {
            this.proceedToNextNode();
        }
    }

    showResultScreen(results) {
        const roundNumber = this.gameEngine.roundNumber;
        document.getElementById('result-round-title').textContent = `第 ${roundNumber} 轮结果`;

        let narrativeText = results.map(r => {
            let text = `${r.playerName}选择了"${r.choiceText}"。`;
            if (r.randomOutcome) {
                text += r.randomOutcome;
            }
            if (r.effects && r.effects.length > 0) {
                text += ' ' + r.effects.join('；');
            }
            return text;
        }).join(' ');

        document.getElementById('result-screen-narrative').innerHTML = `<p>${narrativeText}</p>`;

        const choicesHtml = results.map(r => `
            <div class="result-item">
                <div class="result-item-player">${r.playerName}</div>
                <div class="result-item-choice">选择: ${r.choiceText}</div>
                ${r.randomOutcome ? `<div class="result-item-text">${r.randomOutcome}</div>` : ''}
                ${r.effects.length > 0 ? `<div class="result-item-effect">${r.effects.join('；')}</div>` : ''}
            </div>
        `).join('');

        document.getElementById('result-screen-choices').innerHTML = choicesHtml;

        this.showScreen('resultScreen');

        if (this.gameEngine?.speechEnabled) {
            this.gameEngine.speech?.speak(narrativeText);
        }
    }

    proceedToNextRound() {
        this.showScreen('gameScreen');
        this.proceedToNextNode();
    }

    proceedToNextNode() {
        const currentNode = this.gameEngine.getCurrentStoryNode();
        const nextNodeId = currentNode?.nextNode;

        if (nextNodeId) {
            this.gameEngine.roundChoices = [];
            this.gameEngine.choicesThisRound.clear();
            this.gameEngine.events.goToNode(nextNodeId);
            this.gameEngine.nextPlayer();
            this.updateGameUI(this.gameEngine.getState());
            this.saveGameState();
        } else {
            const endingResult = {
                title: currentNode?.title || '游戏结束',
                message: currentNode?.narrative || '恭喜你完成了这个故事',
                nodeTitle: currentNode?.title,
                isEnding: true
            };
            this.showEnding(endingResult);
        }
    }
    
    async saveGameState() {
        if (!this.gameEngine || !this.selectedGameId) return;

        try {
            const state = this.gameEngine.toJSON();
            const saveData = {
                gameId: this.selectedGameId,
                saveName: `自动存档_回合${state.roundNumber}`,
                playerCount: this.players.length,
                roundNumber: state.roundNumber,
                currentNode: state.currentNode,
                players: state.players,
                gameState: state.gameState,
                randomSeed: state.randomSeed,
                roundChoices: state.roundChoices,
                history: state.history
            };

            await fetch('/api/saves', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(saveData)
            });

            console.log('游戏状态已保存');
        } catch (error) {
            console.error('保存游戏状态失败:', error);
        }
    }
    
    exitGame() {
        if (confirm('确定要退出游戏吗？')) {
            if (this.gameEngine && this.gameEngine.speech) {
                this.gameEngine.speech.stop();
            }
            if (this.bgmAudio) {
                this.bgmAudio.pause();
                this.bgmAudio = null;
                this.lastBgm = null;
            }
            this.returnToMenu();
        }
    }
}