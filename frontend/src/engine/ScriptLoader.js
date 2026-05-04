export class ScriptLoader {
    constructor() {
        this.gameData = null;
    }
    
    setData(script) {
        this.gameData = {
            meta: script.meta,
            config: script.config,
            story: script.story
        };
        
        this.validate();
    }
    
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
        
        // 检查是否有起始节点
        const hasStartNode = Object.values(this.gameData.story || {}).some(node => node.isStart);
        if (!this.gameData.story || Object.keys(this.gameData.story).length === 0) {
            throw new Error('脚本缺少剧情节点');
        }
        if (!hasStartNode) {
            throw new Error('脚本缺少起始节点（请在节点编辑器中勾选"起始节点"）');
        }
        
        return true;
    }
    
    getMeta() {
        return this.gameData?.meta;
    }
    
    getConfig() {
        return this.gameData?.config;
    }
    
    getStoryNode(nodeId) {
        return this.gameData?.story[nodeId];
    }
    
    getAllNodes() {
        return this.gameData?.story || {};
    }
    
    getStartNodeId() {
        const nodes = this.gameData?.story || {};
        for (const [id, node] of Object.entries(nodes)) {
            if (node.isStart) return id;
        }
        // 兼容旧数据：查找名为start的节点
        if (nodes.start) return 'start';
        // 返回第一个节点作为后备
        const keys = Object.keys(nodes);
        return keys.length > 0 ? keys[0] : null;
    }
    
    getItemTypes() {
        return this.gameData?.config?.itemTypes || [];
    }
    
    getPlayerAttributes() {
        return this.gameData?.config?.playerAttributes || [];
    }
}