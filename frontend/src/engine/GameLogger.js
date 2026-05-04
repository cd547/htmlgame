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