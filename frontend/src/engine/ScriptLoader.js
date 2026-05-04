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

        if (!this.gameData.story || Object.keys(this.gameData.story).length === 0) {
            throw new Error('脚本缺少剧情节点');
        }

        const hasStartNode = Object.values(this.gameData.story || {}).some(node => node.isStart);
        if (!hasStartNode) {
            throw new Error('脚本缺少起始节点（请在节点编辑器中勾选"起始节点"）');
        }

        if (this.gameData.config.playerAttributes) {
            for (const attr of this.gameData.config.playerAttributes) {
                if (typeof attr.name !== 'string' || !attr.name.trim()) {
                    throw new Error('属性名称无效');
                }
                if (attr.default !== undefined && typeof attr.default !== 'number') {
                    throw new Error(`属性 ${attr.name} 的默认值必须是数字`);
                }
                if (attr.min !== undefined && typeof attr.min !== 'number') {
                    throw new Error(`属性 ${attr.name} 的最小值必须是数字`);
                }
                if (attr.max !== undefined && typeof attr.max !== 'number') {
                    throw new Error(`属性 ${attr.name} 的最大值必须是数字`);
                }
            }
        }

        for (const [nodeId, node] of Object.entries(this.gameData.story)) {
            if (!node || typeof node !== 'object') {
                throw new Error(`节点 ${nodeId} 格式无效`);
            }
            if (node.choices) {
                for (const choice of node.choices) {
                    if (!choice.id) {
                        throw new Error(`节点 ${nodeId} 的选项缺少 ID`);
                    }
                    if (choice.randomResults) {
                        for (const result of choice.randomResults) {
                            if (result.attr && typeof result.attr !== 'string') {
                                throw new Error(`节点 ${nodeId} 选项 ${choice.id} 的随机结果属性无效`);
                            }
                        }
                    }
                }
            }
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