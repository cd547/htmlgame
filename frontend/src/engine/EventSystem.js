export class EventSystem {
    constructor(gameEngine) {
        this.game = gameEngine;
        this.history = [];
    }
    
    goToNode(nodeId) {
        const node = this.game.getStoryNode(nodeId);
        if (!node) {
            throw new Error(`节点不存在: ${nodeId}`);
        }

        this.history.push(nodeId);
        this.game.setCurrentNode(nodeId);

        if (node.isEnding) {
            this.game.setGameState('ending');
        }

        return node;
    }
    
    checkConditionJump(node) {
        if (!node.conditions) return null;
        
        for (const condition of node.conditions) {
            if (condition.check(this.game.getGameState())) {
                return condition.nextNode;
            }
        }
        
        return null;
    }
    
    getHistory() {
        return [...this.history];
    }

    loadHistory(history) {
        this.history = history ? [...history] : [];
    }

    getCurrentNodeId() {
        return this.history[this.history.length - 1];
    }
    
    clear() {
        this.history = [];
    }
}