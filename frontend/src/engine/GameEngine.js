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
        
        this.state = 'init';
        this.currentNodeId = null;
        this.roundNumber = 0;
        this.currentPlayerIndex = 0;
        this.gameState = {};
        this.speechEnabled = true;
        this.choicesThisRound = new Set();
        this.roundChoices = [];
    }
    
    async loadGame(gameDataUrl) {
        await this.loader.load(gameDataUrl);
        
        const meta = this.loader.getMeta();
        const config = this.loader.getConfig();
        
        this.gameState = { ...config.gameState };
        
        if (meta.speech) {
            this.speech.setConfig(meta.speech);
            this.speechEnabled = meta.speech.enabled !== false;
        }
        
        this.random.setSeed(this.random.generateSeed());
        
        this.state = 'loaded';
        this.logger.info('游戏加载完成', { name: meta.name });
        
        return { meta, config };
    }
    
    setScript(script) {
        this.loader.setData(script);
        
        const meta = this.loader.getMeta();
        const config = this.loader.getConfig();
        
        this.gameState = { ...config.gameState };
        
        if (meta.speech) {
            this.speech.setConfig(meta.speech);
            this.speechEnabled = meta.speech.enabled !== false;
        }
        
        this.random.setSeed(this.random.generateSeed());
        
        this.state = 'loaded';
        this.logger.info('游戏加载完成', { name: meta.name });
    }
    
    setPlayers(playerList) {
        this.players.clear();
        for (const player of playerList) {
            const id = this.players.addPlayer(player.name);
            if (player.attributes) {
                for (const [attrName, value] of Object.entries(player.attributes)) {
                    this.players.setAttribute(id, attrName, value);
                }
            }
        }
    }
    
    setSpeechEnabled(enabled) {
        this.speechEnabled = enabled;
    }
    
    addPlayer(name) {
        return this.players.addPlayer(name);
    }
    
    initPlayers() {
        const attributes = this.loader.getPlayerAttributes();
        this.players.initAttributes(attributes);
    }
    
    async start() {
        if (this.state !== 'loaded') {
            throw new Error('游戏未加载');
        }
        
        this.initPlayers();
        this.roundNumber = 1;
        this.currentPlayerIndex = 0;
        
        // 找到起始节点并跳转
        const startNodeId = this.loader.getStartNodeId();
        if (startNodeId) {
            this.events.goToNode(startNodeId);
        } else {
            throw new Error('没有找到起始节点');
        }
        
        this.state = 'playing';
        this.logger.info('游戏开始', { round: this.roundNumber });
        
        this.triggerPassiveEffects('round_start');
        
        return this.getCurrentStoryNode();
    }
    
    getCurrentStoryNode() {
        return this.loader.getStoryNode(this.currentNodeId);
    }
    
    getCurrentChoices() {
        const node = this.getCurrentStoryNode();
        return node?.choices || [];
    }
    
    makeChoice(choiceId, playerId = null) {
        const choices = this.getCurrentChoices();
        const choice = choices.find(c => c.id === choiceId);
        
        if (!choice) {
            throw new Error('无效的选择');
        }
        
        const currentPlayer = playerId ? this.players.getPlayer(playerId) : this.getCurrentPlayer();
        const choiceText = choice.text || choice.label || choice.name || `选项 ${choice.id}`;
        
        this.choicesThisRound.add(currentPlayer.id);
        
        // 保存选择结果信息
        const resultText = choice.resultText || '';
        const effects = choice.effects || [];
        const randomResults = choice.randomResults || [];
        let randomResult = null;
        
        // 如果有随机结果，随机选择一个并计算确定值
        if (randomResults.length > 0) {
            const idx = Math.floor(this.random.random() * randomResults.length);
            const selected = randomResults[idx];
            
            // 处理多属性效果
            if (selected.effects && selected.effects.length > 0) {
                const calculatedEffects = selected.effects.map(effect => {
                    if (effect.attr && (effect.minValue !== undefined || effect.maxValue !== undefined)) {
                        const min = effect.minValue || 0;
                        const max = effect.maxValue !== undefined ? effect.maxValue : min;
                        let value;
                        if (min === max) {
                            value = min;
                        } else {
                            value = Math.floor(this.random.random() * (max - min + 1)) + min;
                        }
                        if (effect.direction === 'negative') {
                            value = -value;
                        }
                        return { ...effect, calculatedValue: value };
                    }
                    return effect;
                });
                randomResult = { ...selected, effects: calculatedEffects };
            } else if (selected.attr && (selected.minValue !== undefined || selected.maxValue !== undefined)) {
                // 兼容旧格式（单属性）
                const min = selected.minValue || 0;
                const max = selected.maxValue !== undefined ? selected.maxValue : min;
                let value;
                if (min === max) {
                    value = min;
                } else {
                    value = Math.floor(this.random.random() * (max - min + 1)) + min;
                }
                if (selected.direction === 'negative') {
                    value = -value;
                }
                randomResult = { ...selected, calculatedValue: value };
            } else {
                randomResult = selected;
            }
        }
        
        // 更新该玩家的最新选择
        const existingIndex = this.roundChoices.findIndex(c => c.playerId === currentPlayer.id);
        const choiceData = {
            playerId: currentPlayer.id,
            playerName: currentPlayer.name,
            choiceText: choiceText,
            resultText: resultText,
            effects: effects,
            randomResult: randomResult
        };
        
        if (existingIndex >= 0) {
            this.roundChoices[existingIndex] = choiceData;
        } else {
            this.roundChoices.push(choiceData);
        }

        this.logger.info('玩家选择', { player: currentPlayer?.name || '玩家', choice: choiceText });
        
        let result = null;
        
        if (choice.immediateEffects) {
            this.applyEffects(currentPlayer.id, choice.immediateEffects);
        }
        
        if (choice.randomResults) {
            result = this.random.weightedRandom(choice.randomResults);
            this.logger.change('随机结果', { outcome: result.outcome, weight: result.weight });
            
            if (result.effects) {
                this.applyEffects(currentPlayer.id, result.effects);
            }
        }
        
        const totalPlayers = this.players.getAllPlayers().length;
        
        // 不自动跳转，等待用户手动点击按钮
        // 记录所有玩家是否都已选择
        if (this.choicesThisRound.size >= totalPlayers) {
            this.logger.info('所有玩家已选择', {});
        }
        
        // 始终触发状态更新回调
        if (this.onStateChange) {
            this.onStateChange(this.getState());
        }
        
        return {
            choice,
            result,
            allPlayersDone: this.choicesThisRound.size >= totalPlayers,
            nextNode: this.getCurrentStoryNode()
        };
    }
    
    applyEffects(playerId, effects) {
        for (const effect of effects) {
            if (effect.type === 'attribute') {
                // 旧格式
                const value = this.random.parseValue(effect.value);
                this.players.updateAttribute(playerId, effect.target, value);
                this.logger.change('属性变化', { player: this.players.getPlayer(playerId).name, attribute: effect.target, value });
            } else if (effect.attr) {
                // 新格式（多属性效果）
                const value = effect.calculatedValue || (effect.direction === 'negative' ? -effect.minValue : effect.minValue);
                this.players.updateAttribute(playerId, effect.attr, value);
                this.logger.change('属性变化', { player: this.players.getPlayer(playerId).name, attribute: effect.attr, value });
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
    
    getPlayers() {
        return this.players.getAllPlayers();
    }
    
    getCurrentPlayer() {
        const players = this.players.getAllPlayers();
        return players[this.currentPlayerIndex];
    }
    
    nextPlayer() {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.getAllPlayers().length;
        
        if (this.currentPlayerIndex === 0) {
            this.roundNumber++;
            this.logger.info('回合开始', { round: this.roundNumber });
            this.triggerPassiveEffects('round_start');
        }
        
        return this.getCurrentPlayer();
    }
    
    setCurrentNode(nodeId) {
        this.currentNodeId = nodeId;
    }
    
    setGameState(state) {
        this.state = state;
    }
    
    getGameState() {
        return this.gameState;
    }
    
    toJSON() {
        return {
            gameId: this.loader.getMeta().id,
            roundNumber: this.roundNumber,
            currentNode: this.currentNodeId,
            currentPlayerIndex: this.currentPlayerIndex,
            players: this.players.toJSON(),
            gameState: this.gameState,
            randomSeed: this.random.seed,
            history: this.events.getHistory(),
            roundChoices: this.roundChoices
        };
    }
    
    getState() {
        const node = this.getCurrentStoryNode();
        const meta = this.loader.getMeta();
        const currentPlayer = this.getCurrentPlayer();

        let image = '';
        if (node?.background) {
            if (node?.backgroundAssetId) {
                image = `/games/${meta.id}/assets/images/${node.background}`;
            } else {
                image = node.background;
            }
        }

        let bgm = '';
        if (meta?.bgmAssetId) {
            bgm = `/games/${meta.id}/assets/audio/${meta.bgm}`;
        } else if (meta?.bgm) {
            bgm = meta.bgm;
        }

        return {
            gameName: meta?.name || '游戏进行中',
            round: this.roundNumber,
            nodeTitle: node?.title || '',
            narrative: node?.narrative || '',
            image: image,
            bgm: bgm,
            bgmLoop: meta?.bgmLoop || false,
            bgmVolume: meta?.bgmVolume || 80,
            choices: node?.choices || [],
            currentPlayerId: currentPlayer?.id,
            roundChoices: this.roundChoices
        };
    }
    
    calculateRoundResults() {
        const results = [];

        for (const choiceData of this.roundChoices) {
            const playerId = choiceData.playerId;
            const player = this.players.getPlayer(playerId);
            
            const effectDescriptions = [];
            
            // 应用随机结果效果（使用预计算的值）
            if (choiceData.randomResult) {
                const rr = choiceData.randomResult;
                if (rr.attr && rr.calculatedValue !== undefined) {
                    const value = rr.calculatedValue;
                    this.players.updateAttribute(playerId, rr.attr, value);
                    const currentVal = player.attributes[rr.attr] || 0;
                    const sign = value >= 0 ? '+' : '';
                    effectDescriptions.push(`${rr.attr}: ${sign}${value} (当前: ${currentVal}) [${rr.text}]`);
                }
            }
            
            results.push({
                playerName: choiceData.playerName,
                choiceText: choiceData.choiceText,
                resultText: choiceData.resultText,
                randomOutcome: choiceData.randomResult?.text || '',
                effects: effectDescriptions.length > 0 ? effectDescriptions : ['无效果']
            });
        }
        
        return results;
    }
    
    loadFromJSON(data) {
        this.roundNumber = data.roundNumber;
        this.currentNodeId = data.currentNode;
        this.currentPlayerIndex = data.currentPlayerIndex;
        this.gameState = data.gameState;
        this.random.setSeed(data.randomSeed);
        this.players.loadFromJSON(data.players);
        this.roundChoices = data.roundChoices || [];
        this.choicesThisRound = new Set(this.roundChoices.map(c => c.playerId));
        if (data.history) {
            this.events.loadHistory(data.history);
        }

        this.state = 'playing';
    }
    
    loadState(state) {
        if (state && state.roundNumber !== undefined) {
            this.loadFromJSON(state);
        }
    }
    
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
    
    getStoryNode(nodeId) {
        return this.loader.getStoryNode(nodeId);
    }
    
    // 使用物品
    useItem(playerId, itemId) {
        const player = this.players.getPlayer(playerId);
        const invItem = player.inventory.find(i => i.itemId === itemId);
        
        if (!invItem || invItem.quantity <= 0) {
            return { success: false, message: '物品不存在或数量不足' };
        }
        
        // 查找物品定义
        const itemTypes = this.loader.getItemTypes();
        const itemDef = itemTypes.find(i => i.id === itemId);
        
        if (!itemDef) {
            return { success: false, message: '物品定义不存在' };
        }
        
        // 应用使用效果
        if (itemDef.useEffects && itemDef.useEffects.length > 0) {
            this.applyEffects(playerId, itemDef.useEffects);
            this.logger.item('使用物品', { player: player.name, item: itemDef.name });
        }
        
        // 移除物品
        this.players.removeItem(playerId, itemId, 1);
        
        return { 
            success: true, 
            message: `使用了 ${itemDef.name}`,
            itemName: itemDef.name,
            effects: itemDef.useEffects
        };
    }
}