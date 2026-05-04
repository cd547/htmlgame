export class PlayerManager {
    constructor() {
        this.players = [];
    }
    
    clear() {
        this.players = [];
    }
    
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
    
    initAttributes(attributeDefs) {
        for (const player of this.players) {
            player.attributes = {};
            for (const attr of attributeDefs) {
                player.attributes[attr.name] = attr.default || 0;
            }
        }
    }
    
    getPlayer(id) {
        return this.players.find(p => p.id === id);
    }
    
    getAllPlayers() {
        return this.players;
    }
    
    updateAttribute(playerId, attribute, value) {
        const player = this.getPlayer(playerId);
        if (!player || player.attributes[attribute] === undefined) return;
        
        player.attributes[attribute] = Math.max(0, player.attributes[attribute] + value);
    }
    
    setAttribute(playerId, attribute, value) {
        const player = this.getPlayer(playerId);
        if (!player) return;
        
        player.attributes[attribute] = value;
    }
    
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
    
    isAlive(playerId) {
        const player = this.getPlayer(playerId);
        if (!player) return false;
        return player.attributes.health > 0;
    }
    
    toJSON() {
        return this.players.map(p => ({
            ...p,
            inventory: [...p.inventory]
        }));
    }
    
    loadFromJSON(data) {
        this.players = data;
    }
}