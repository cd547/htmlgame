# 桌游游戏引擎设计文档

## 1. 项目概述

**项目名称**：BoardGame Engine (桌游引擎)

**项目类型**：游戏运行平台 + 游戏开发框架（前后端分离架构）

**技术栈**：
- 前端：HTML/CSS/JavaScript (模块化)
- 后端：Node.js + Express
- 数据库：SQLite
- 通信：REST API

**核心功能**：一个基于 Web 的桌游游戏引擎，支持开发者通过 JavaScript 脚本自定义游戏剧情、玩家选项、状态系统和随机规则，实现多人本地游玩的桌游体验。支持文本、图片、视频、语音四种方式呈现剧情。

**目标用户**：
- 游戏开发者：使用后台编辑游戏剧本
- 玩家：通过引擎运行剧本进行游戏

---

## 2. 架构设计

### 2.1 整体架构（前后端分离）

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端 (Frontend)                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ 游戏界面    │  │ 编辑器后台  │  │ 开发者调试面板          │  │
│  │ (index.html)│  │ (editor.html)│  │                         │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP / WebSocket
┌────────────────────────────┴────────────────────────────────────┐
│                        后端 (Backend)                            │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌──────────┐ │
│  │   Express   │  │   路由      │  │   中间件    │  │  SQLite  │ │
│  │   Server    │  │  (API)      │  │  (Auth)    │  │ Database │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └──────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 前端架构

```
┌─────────────────────────────────────────────────────────┐
│                     游戏引擎 (GameEngine)                │
├──────────────┬──────────────┬──────────────┬────────────┤
│ ScriptLoader │ PlayerManager│ EventSystem  │ AssetManager│
│   脚本加载器  │   玩家管理   │   事件系统    │   素材管理  │
├──────────────┴──────────────┴──────────────┴────────────┤
│                   RandomEngine (随机引擎)                │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                      UI Layer (界面层)                   │
│   剧情显示 | 玩家选择 | 状态展示 | 结果结算               │
└─────────────────────────────────────────────────────────┘
```

### 2.2 模块职责

| 模块 | 职责 |
|------|------|
| **GameEngine** | 游戏主引擎，管理游戏生命周期（开始、进行中、结束）、回合流程 |
| **ScriptLoader** | 解析加载游戏脚本，验证脚本结构 |
| **PlayerManager** | 管理所有玩家、玩家状态、属性系统 |
| **EventSystem** | 驱动每个回合的事件序列：剧情 → 选择 → 结算 |
| **RandomEngine** | 随机性计算，支持加权随机、同结果不同概率 |
| **AssetManager** | 加载和管理图片、音频素材 |
| **SpeechEngine** | 文本转语音，朗读剧本文字 |
| **GameLogger** | 游戏日志系统，记录所有游戏事件 |

---

## 3. 数据结构设计

### 3.1 游戏脚本结构 (game.js)

```javascript
// 游戏元信息
const gameMeta = {
  id: "unique-game-id",
  name: "游戏名称",
  version: "1.0.0",
  description: "游戏简介",
  minPlayers: 2,           // 最少玩家数
  maxPlayers: 8,           // 最多玩家数
  // 素材路径配置
  assets: {
    images: "/assets/images/",
    audio: "/assets/audio/"
  },
  // 语音朗读配置 (默认开启，可被玩家关闭)
  speech: {
    enabled: true,          // 是否启用语音朗读（默认开启）
    rate: 1.0,              // 语速 0.1-2.0
    pitch: 1.0,             // 音调 0.1-2.0
    volume: 1.0,            // 音量 0-1
    voice: "zh-CN",        // 语音类型
    autoPlay: true,        // 是否自动朗读剧情
    readChoices: false      // 是否朗读选项文字
  }
};

// 游戏配置
const gameConfig = {
  // 玩家属性定义
  playerAttributes: [
    { id: "health", name: "生命值", default: 100, min: 0, max: 100 },
    { id: "sanity", name: "理智", default: 100, min: 0, max: 100 },
    { id: "gold", name: "金币", default: 0, min: 0 }
  ],
  // 物品定义 (必须)
  itemTypes: [
    {
      id: "potion",
      name: "药水",
      description: "恢复生命值的药水",
      stackable: true,
      maxStack: 10,
      icon: "potion.png",
      // 使用效果（支持随机性）
      useEffects: [
        { type: "attribute", target: "health", value: { min: 15, max: 25 } }
      ],
      // 使用时的随机结果
      useRandomResults: [
        { weight: 70, outcome: "普通恢复", effects: [{ type: "attribute", target: "health", value: { min: 15, max: 25 } }] },
        { weight: 20, outcome: "暴击恢复", effects: [{ type: "attribute", target: "health", value: { min: 30, max: 50 } }] },
        { weight: 10, outcome: "失效", effects: [] }
      ]
    },
    {
      id: "sword",
      name: "剑",
      description: "一把锋利的剑",
      stackable: false,
      icon: "sword.png",
      // 装备效果（可以是随机属性）
      equipEffects: [
        { type: "attribute", target: "attack", value: 5 }
      ]
    },
    {
      id: "mystery_box",
      name: "随机宝箱",
      description: "打开后随机获得物品",
      stackable: true,
      maxStack: 5,
      icon: "box.png",
      // 打开时的随机效果
      useRandomResults: [
        { weight: 10, outcome: "空无一物", effects: [] },
        { weight: 30, outcome: "获得药水", effects: [{ type: "inventory", action: "add", itemId: "potion", quantity: { min: 1, max: 3 } }] },
        { weight: 25, outcome: "获得武器", effects: [{ type: "inventory", action: "add", itemId: "sword", quantity: 1 }] },
        { weight: 20, outcome: "获得钥匙", effects: [{ type: "inventory", action: "add", itemId: "key", quantity: 1 }] },
        { weight: 15, outcome: "获得宝石", effects: [{ type: "inventory", action: "add", itemId: "gem", quantity: 1 }] }
      ]
    },
    // 复杂效果物品示例 - 每回合持续生效
    {
      id: "holy_amulet",
      name: "神圣护符",
      description: "每回合恢复生命，同时免疫魔法伤害",
      stackable: false,
      icon: "amulet.png",
      // 被动效果（装备时持续生效）
      passiveEffects: [
        // 每回合恢复生命
        { 
          type: "turn_based", 
          trigger: "round_start", 
          effect: { type: "attribute", target: "health", value: { min: 3, max: 8 } }
        },
        // 魔法免疫
        { 
          type: "status_immunity", 
         免疫类型: "magic" 
        }
      ]
    },
    {
      id: "magic_ring",
      name: "魔法戒指",
      description: "每回合恢复魔法，每回合获得经验",
      stackable: false,
      icon: "ring.png",
      passiveEffects: [
        { 
          type: "turn_based", 
          trigger: "round_start", 
          effect: { type: "attribute", target: "mana", value: { min: 5, max: 10 } }
        },
        { 
          type: "turn_based", 
          trigger: "round_end", 
          effect: { type: "attribute", target: "experience", value: { base: 10, variance: 5 } }
        }
      ]
    },
    {
      id: "boots",
      name: "速度之靴",
      description: "每回合恢复体力",
      stackable: false,
      icon: "boots.png",
      passiveEffects: [
        { 
          type: "turn_based", 
          trigger: "round_start", 
          effect: { type: "attribute", target: "stamina", value: 20 }
        }
      ]
    }
  ],
  // 全局游戏状态
  gameState: {
    // 初始游戏状态
  }
};

// 剧情节点定义
const storyNodes = {
  "start": {
    title: "开场剧情",
    // 剧情描述文字
    narrative: "这里是剧情描述文字...",
    // 下一节点（必填）- 节点级别的跳转目标
    nextNode: "chapter1",
    // 是否为结局节点
    isEnding: false,
    // 可选：背景图片
    background: "intro.jpg",
    // 可选：背景视频
    video: "intro.mp4",
    // 可选：背景音乐
    bgm: "intro.mp3",
    // 可选：语音朗读配置
    speech: {
      enabled: true,
      rate: 0.9,
      text: "自定义朗读文本，如果不填则使用 narrative"
    }
  },
  // 纯文字剧情示例
  "text_only": {
    title: "文字剧情",
    narrative: "只有文字的剧情..."
  },
  // 文字+图片示例
  "text_image": {
    title: "图文剧情",
    narrative: "文字配合图片的剧情...",
    background: "scene1.jpg"
  },
  // 文字+语音示例
  "text_speech": {
    title: "语音剧情",
    narrative: "文字配合语音朗读...",
    speech: { enabled: true }
  },
  // 文字+视频+语音+音乐 全配示例
  "full_media": {
    title: "全媒体剧情",
    narrative: "完整的剧情呈现...",
    video: "scene2.mp4",
    bgm: "bgm1.mp3",
    speech: { enabled: true }
  }
};
    // 玩家选项 (至少3个) - 选项只配置效果，跳转在节点级别
    choices: [
      {
        id: "choice1",
        text: "选项1描述",
        // 即时效果（可选）
        immediateEffects: [
          { type: "attribute", target: "health", value: -10 },
          { type: "inventory", action: "add", itemId: "potion", quantity: 1 }
        ],
        // 随机结果配置（可选）- 只影响效果，不改变跳转目标
        randomResults: [
          { weight: 30, outcome: "好结果", effects: [...] },
          { weight: 50, outcome: "普通结果", effects: [...] },
          { weight: 20, outcome: "坏结果", effects: [...] }
        ]
      }
    ]
  },
  // 结局节点示例
  "ending_good": {
    title: "完美结局",
    narrative: "恭喜通关...",
    nextNode: null,
    isEnding: true,
    endingType: "good"
  }
};

// 导出游戏定义
export default {
  meta: gameMeta,
  config: gameConfig,
  story: storyNodes
};
```

### 3.2 玩家状态结构

```javascript
{
  id: "player-1",
  name: "玩家1",
  order: 1,                    // 回合顺序（1, 2, 3...）
  attributes: {
    health: 100,
    sanity: 100,
    gold: 0
  },
  // 物品栏 (必须)
  inventory: [
    { itemId: "potion", quantity: 3 },
    { itemId: "sword", quantity: 1 }
  ],
  statusEffects: []
}
```

### 3.3 玩家顺序机制

- 玩家按添加顺序固定排序（玩家1 → 玩家2 → 玩家3 → ... → 玩家1 循环）
- 每个回合内依次轮换玩家进行选择
- 开发者可在脚本中预设顺序，或按实际添加顺序自动分配

### 3.3 随机结果配置

```javascript
// 随机结果定义
{
  randomResults: [
    { weight: 30, outcome: "幸运", effects: [{ type: "attribute", target: "gold", value: 10 }] },
    { weight: 50, outcome: "一般", effects: [] },
    { weight: 20, outcome: "不幸", effects: [{ type: "attribute", target: "health", value: -10 }] }
  ]
}
```

---

## 4. 游戏流程设计

### 4.1 游戏流程

```
┌──────────────────────────────────────────────────────────────────┐
│                         游戏主流程                               │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│   主菜单 ──→ 选择游戏 ──→ 存档管理                              │
│                           │         │         │                  │
│                           │         │         ▼                  │
│                           │         │    新游戏                  │
│                           │         │      │                    │
│                           │         │      ▼                    │
│                           │         │    设置玩家                │
│                           │         │      │                    │
│                           │         │      ▼                    │
│                           │         │    开始游戏                │
│                           │         │      │                    │
│                           │         │      ▼                    │
│                           │         ▼    ┌─────────────┐        │
│                           └─────→ 加载存档 ─→ 游戏进行中        │
│                                         │                      │
│                                         ▼                      │
│                                     游戏结束                    │
│                                         │                      │
│                                         ▼                      │
│                                     结局展示                    │
│                                         │                      │
│                                         ▼                      │
│                                     返回主菜单                   │
└──────────────────────────────────────────────────────────────────┘
```

### 4.2 回合流程

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   剧情展示   │ -> │  玩家选择    │ -> │  结果计算    │ -> │  状态更新    │
│  ShowStory  │    │  GetChoice   │    │  CalcResult  │    │  UpdateState │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
        │                  │                  │                  │
        ▼                  ▼                  ▼                  ▼
   显示剧情文字      依次让每个        根据选择计算       更新所有玩家
   背景图片/音乐    玩家选择选项      随机结果/属性变化    状态显示
```

### 4.2 游戏状态机

```
┌─────────┐    加载脚本    ┌─────────┐    开始游戏    ┌─────────┐
│  INIT   │ ------------> │ LOADED  │ ------------> │ PLAYING │
└─────────┘               └─────────┘                └─────────┘
                                                          │
                                                          ▼
                                                   ┌─────────┐
                                                   │  ROUND  │
                                                   └─────────┘
                                                          │
                        ┌─────────────────────────────┼───────┐
                        │   游戏结束条件触发            │       │
                        ▼                             ▼       ▼
                   ┌─────────┐                 ┌─────────┐┌─────────┐
                   │ FINISH   │                 │  ENDING ││ GAME_OVER│
                   └─────────┘                 └─────────┘└─────────┘
```

### 4.3 非线性剧情机制

剧情节点之间可以是**任意连接关系**，支持：
- **分支**：一个节点可以跳转到多个不同节点
- **循环**：节点可以返回之前的节点
- **条件跳转**：根据玩家属性/状态决定跳转目标
- **并行**：多个节点可以同时或交替触发

```javascript
// 分支示例 - 节点级别跳转
"start": {
  narrative: "你来到一个岔路口...",
  nextNode: "forest",  // 统一跳转目标
  
  choices: [
    { id: "left", text: "走左边", immediateEffects: [...] },
    { id: "right", text: "走右边", immediateEffects: [...] },
    { id: "wait", text: "原地等待", immediateEffects: [...] }
  ]
}

// 循环示例
"loop_node": {
  narrative: "你一直在绕圈子...",
  nextNode: "loop_node",  // 循环回到自己
  
  choices: [
    { id: "continue", text: "继续走" },
    { id: "escape", text: "想办法突围", nextNode: "escape_path" }
  ]
}

// 随机结果示例 - 只影响效果，不改变跳转
"random_encounter": {
  narrative: "你遇到了一个神秘商人...",
  nextNode: "normal_path",
  
  choices: [
    { id: "trade", text: "交易",
      randomResults: [
        { weight: 30, outcome: "好运", effects: [{ type: "attribute", target: "gold", value: 50 }] },
        { weight: 40, outcome: "普通", effects: [] },
        { weight: 30, outcome: "坏运", effects: [{ type: "attribute", target: "gold", value: -20 }] }
      ]
    }
  ]
}

// 汇合节点（多路径汇聚）
"unite": {
  narrative: "所有人终于汇合了...",
  nextNode: "chapter2",
  // 从多个节点到达这里
}
```

### 4.4 游戏结束机制

游戏结束可以由以下条件触发：
- **剧情节点结束**：指定了 `isEnding: true` 的节点
- **所有玩家死亡**：玩家属性全部归零
- **达成结局条件**：满足特定的属性条件触发结局
- **手动结束**：开发者自定义结束条件

```javascript
// 结局节点示例
"ending_good": {
  title: "完美结局",
  narrative: "恭喜你们成功完成任务...",
  isEnding: true,                    // 标记为结局节点
  endingType: "good",               // good/normal/bad 结局类型
  endingImage: "ending_good.jpg",   // 结局背景图
  endingVideo: "ending_good.mp4",   // 结局视频（可选）
  showFinalStats: true,             // 显示最终状态
  finalResults: [
    { type: "winner", playerId: "player-1", message: "玩家1 获得胜利" },
    { type: "stats", message: "存活玩家: 2人" }
  ]
}

"ending_bad": {
  title: "失败结局",
  narrative: "全员阵亡，游戏结束...",
  isEnding: true,
  endingType: "bad",
  endingImage: "ending_bad.jpg"
}
```

### 4.4 结局展示界面

游戏结束时显示：
```
┌─────────────────────────────────────────────────────────────┐
│                        游戏结束                               │
│                     [结局标题]                                │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│              [结局图片/视频]                                  │
│                                                              │
│                  结局描述文字...                              │
│                                                              │
├─────────────────────────────────────────────────────────────┤
│                     最终状态                                  │
│   玩家1: 生命100 理智80 金币50  物品: 药水x2, 剑x1           │
│   玩家2: 生命0   理智0   金币20  物品: 钥匙x1                │
├─────────────────────────────────────────────────────────────┤
│                    存活: 1/2 玩家                            │
│                   总回合数: 5                                 │
├─────────────────────────────────────────────────────────────┤
│                      [重新开始] [返回主菜单]                    │
└─────────────────────────────────────────────────────────────┘
```

结局界面支持：
- 结局类型区分（完美/普通/失败）显示不同样式
- 显示所有玩家最终状态
- 汇总游戏数据（回合数、存活玩家等）
- 重新开始游戏或返回主菜单

---

## 5. 界面设计

### 5.1 游戏主界面结构

#### 5.1.1 游戏开始界面（主菜单）

```
┌─────────────────────────────────────────────────────────────┐
│                      桌游游戏引擎                            │
│                      BoardGame Engine                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │              🎮 选择游戏                              │   │
│   │                                                     │   │
│   │   ┌─────────────┐  ┌─────────────┐  ┌───────────┐  │   │
│   │   │   恐怖屋    │  │   冒险岛    │  │   更多...  │  │   │
│   │   │  ver 1.0.0  │  │  ver 2.0.0  │  │            │  │   │
│   │   └─────────────┘  └─────────────┘  └───────────┘  │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │              💾 存档管理                             │   │
│   │                                                     │   │
│   │   📁 第1次通关 - 2026/05/03 15:30  (5回合)          │   │
│   │   📁 第二次尝试 - 2026/05/02 20:15  (3回合)         │   │
│   │   📁 测试存档   - 2026/05/01 10:00  (1回合)          │   │
│   │                                                     │   │
│   │   [新游戏]  [继续]  [删除]                           │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
│                    [⚙️ 开发者后台]                          │
└─────────────────────────────────────────────────────────────┘
```

#### 5.1.2 新游戏 - 玩家设置

```
┌─────────────────────────────────────────────────────────────┐
│  新游戏 - 恐怖屋                    上一步 ←                │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   玩家人数:    [-] 2 [────●────] 8 [+]                     │
│                                                             │
│   玩家名称:                                              │
│   ┌─────────────────────────────────────────────────────┐ │
│   │ 玩家1: [玩家1_________] ✓                           │ │
│   │ 玩家2: [玩家2_________] ✓                           │ │
│   │ 玩家3: [+ 添加玩家]                                  │ │
│   │                                                     │ │
│   │ 提示: 至少2名玩家，最多8名                          │ │
│   └─────────────────────────────────────────────────────┘ │
│                                                             │
│   语音设置:                                                │
│   ☑ 自动朗读剧情文字 (默认开启)                           │
│   ☐ 朗读选项文字                                          │
│                                                             │
│                        [开始游戏]                           │
└─────────────────────────────────────────────────────────────┘
```

#### 5.1.3 继续游戏/删除存档

```
┌─────────────────────────────────────────────────────────────┐
│  存档管理 - 恐怖屋                                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  📁 第1次通关 - 2026/05/03 15:30  (第5回合)                │
│     玩家: 玩家1, 玩家2, 玩家3                              │
│     [继续游戏]  [删除存档]                                  │
│                                                             │
│  📁 第二次尝试 - 2026/05/02 20:15  (第3回合)              │
│     玩家: 玩家1, 玩家2                                     │
│     [继续游戏]  [删除存档]                                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

#### 5.1.4 游戏进行中界面

```
┌──────────────────────────────────────────────────────────┐
│  游戏标题 / 回合数  [🔊] [⏸] [1x]  [📊 玩家状态] [💾 存档] [🔧 开发者]│
├──────────────────────────────────────────────────────────┤
│                                                          │
│                   剧情呈现区域                            │
│            (视频/图片 + 文本 + 语音/音乐)                  │
│                                                          │
├──────────────────────────────────────────────────────────┤
│  玩家1: 生命100 理智100 金币0    玩家2: 生命80 理智90 金币10 │
│  物品: 药水x2 剑x1              [点击查看详情]             │
├──────────────────────────────────────────────────────────┤
│                                                          │
│                   选项按钮区域                            │
│    [选项1]    [选项2]    [选项3]    [+自定义选项]          │
│                                                          │
├──────────────────────────────────────────────────────────┐
│              当前玩家: 玩家1 的选择                       │
└──────────────────────────────────────────────────────────┘
```

**手动存档按钮**：点击弹出存档命名对话框，保存当前游戏状态

#### 5.1.5 物品交易功能

在玩家状态详情面板中，玩家之间可以互相转移物品：

```
┌──────────────────────────────────────────────────────────┐
│                    物品交易                                │
├──────────────────────────────────────────────────────────┤
│  交易玩家: 玩家1 ↔ 玩家2                                  │
│                                                          │
│  玩家1的物品:          玩家2的物品:                       │
│  ┌────┬────┬────┐    ┌────┬────┬────┐                   │
│  │药水│钥匙│    │    │剑  │金币│    │                   │
│  │ x3 │ x1 │    │    │ x1 │ 50 │    │                   │
│  └────┴────┴────┘    └────┴────┴────┘                   │
│                                                          │
│  [选择]                [选择]                             │
│                                                          │
│  交易结果预览: 玩家1 → 玩家2  药水 x1                    │
│                                                          │
│                     [取消]  [确认交易]                    │
└──────────────────────────────────────────────────────────┘
```

**交易规则**：
- 玩家可选择自己物品栏中的物品，转移给其他玩家
- 物品数量可选择（部分转移或全部转移）
- 可附加金币交易

#### 5.1.6 脚本错误处理

游戏脚本有错误时：

```
┌─────────────────────────────────────────────────────────────┐
│                        ❌ 游戏错误                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   脚本加载失败，游戏无法继续                                  │
│                                                             │
│   错误类型: 语法错误                                         │
│   位置: game.js 第 45 行                                    │
│                                                             │
│   错误信息: Unexpected token '}'                             │
│                                                             │
│   请联系游戏开发者修复后重新加载                              │
│                                                             │
│              [返回主菜单]                                    │
└─────────────────────────────────────────────────────────────┘
```

**错误处理**：
- 脚本语法错误：页面报错，显示错误位置和详情，游戏终止
- 无效节点跳转：页面报错，游戏终止
- 开发者需修复脚本后重新开始

语音控制说明：
- `🔊` 朗读按钮：点击朗读当前剧情
- `⏸` 暂停/继续：暂停或继续朗读
- `1x` 语速调节：可调节语速 (0.5x, 1x, 1.5x, 2x)
- 语音默认自动开启，可点击关闭

### 5.2 界面交互

- **剧情展示**：显示当前剧情节点的内容，支持富文本
- **玩家轮换**：通过高亮或序号显示当前应选择的玩家
- **选项显示**：每个选项显示文字，点击后确认
- **状态显示**：实时显示所有玩家状态
- **状态详情**：玩家可查看自己的详细状态面板
- **结果公示**：选择完成后显示结果弹窗
- **语音控制**：朗读按钮、语速调节、暂停/继续

---

## 6. API 设计

### 6.1 游戏引擎 API

```javascript
// 初始化游戏引擎
const engine = new GameEngine();

// 加载游戏脚本
await engine.loadScript('/games/my-game/game.js');

// 设置玩家
engine.addPlayer('玩家1');
engine.addPlayer('玩家2');

// 开始游戏
await engine.startGame();

// 获取当前剧情
const currentNode = engine.getCurrentStoryNode();

// 获取玩家可选项
const choices = engine.getCurrentChoices();

// 玩家选择
await engine.makeChoice(playerId, choiceId);

// 获取游戏结果
const result = engine.getRoundResult();

// 获取所有玩家状态
const players = engine.getPlayers();

// 结束游戏
engine.endGame();
```

### 6.2 脚本加载器 API

```javascript
const loader = new ScriptLoader();

// 验证脚本结构
const validation = loader.validate(script);

// 解析游戏配置
const config = loader.parseConfig(script);

// 提取剧情节点
const story = loader.parseStory(script);
```

### 6.3 随机引擎 API

```javascript
const random = new RandomEngine();

// 加权随机选择
const result = random.weightedRandom(results);

// 范围随机
const value = random.range(min, max);

// 带方差的随机
const value = random.variance(base, variance);

// 随机种子（确保存档可复现）
random.setSeed(seed);
const seed = random.getSeed();
```

### 6.4 随机性设计

游戏随机性通过 **RandomEngine** 统一管理，支持以下随机类型：

#### 6.4.1 随机类型

| 类型 | 说明 | 示例 |
|------|------|------|
| **加权随机** | 按权重选择结果 | 30%好/50%一般/20%坏 |
| **范围随机** | 数值在 min-max 之间 | 生命值 -10 到 -20 |
| **方差随机** | 基础值 ± 方差 | 理智 -5 ± 10 |
| **判定随机** | 百分比判定成功/失败 | 50% 成功几率 |
| **随机选择** | 从列表中随机选 | 随机获得一个物品 |

#### 6.4.2 物品效果类型

物品效果分为以下几类：

##### 1. 使用效果 (useEffects)
使用物品时立即生效，消耗物品。

```javascript
{
  useEffects: [
    { type: "attribute", target: "health", value: 20 },                    // 固定值
    { type: "attribute", target: "health", value: { min: 15, max: 25 } }, // 范围随机
    { type: "attribute", target: "health", value: { base: 20, variance: 5 } }, // 方差随机
    { type: "inventory", action: "add", itemId: "gold", quantity: 10 }    // 增加物品
  ]
}
```

##### 2. 被动效果 (passiveEffects)
装备时持续生效，不消耗物品。

```javascript
{
  passiveEffects: [
    // 每回合开始时触发
    { 
      type: "turn_based", 
      trigger: "round_start",  // round_start | round_end
      effect: { type: "attribute", target: "health", value: 5 }
    },
    // 免疫特定类型伤害
    { 
      type: "status_immunity", 
      immuneType: "magic"  // magic | physical | poison | fire | ice 等
    },
    // 属性加成（常驻）
    { 
      type: "attribute_boost", 
      target: "attack", 
      value: 10 
    },
    // 特殊状态
    { 
      type: "special", 
      effect: "night_vision"  // 夜视能力
    }
  ]
}
```

##### 3. 使用时随机结果 (useRandomResults)
使用物品时有不同概率获得不同效果。

```javascript
{
  useRandomResults: [
    { weight: 70, outcome: "普通恢复", effects: [{ type: "attribute", target: "health", value: 20 }] },
    { weight: 20, outcome: "暴击恢复", effects: [{ type: "attribute", target: "health", value: 50 }] },
    { weight: 10, outcome: "失效", effects: [] }
  ]
}
```

#### 6.4.3 回合触发机制

每个回合各个阶段触发物品被动效果：

```
┌────────────────┐
│  回合开始      │
│  round_start  │
├────────────────┤
│  1. 被动效果   │ ← 装备的物品触发（如每回合回血）
│  2. 剧情展示   │
│  3. 玩家选择   │
│  4. 结果计算   │
│  5. 状态更新   │
├────────────────┤
│  回合结束      │
│  round_end    │
├────────────────┤
│  1. 被动效果   │ ← 某些物品在回合结束触发（如经验获取）
│  2. 检查结束   │
└────────────────┘
```

#### 6.4.4 随机结果配置

```javascript
// 选项的随机结果配置
{
  id: "explore",
  text: "探索周围",
  // 随机结果（同样选择不同结果）
  randomResults: [
    {
      weight: 20,              // 权重 20%
      outcome: "好运",          // 结果名称（显示给玩家）
      description: "你发现了宝藏！",
      // 效果
      effects: [
        { type: "attribute", target: "gold", value: { min: 10, max: 50 } },
        { type: "inventory", action: "add", itemId: "gem", quantity: 1 }
      ]
    },
    {
      weight: 60,              // 权重 60%
      outcome: "普通",
      description: "你什么都没发现...",
      effects: []
    },
    {
      weight: 20,              // 权重 20%
      outcome: "糟糕",
      description: "你遇到了陷阱！",
      effects: [
        { type: "attribute", target: "health", value: { base: -15, variance: 10 } }
      ]
    }
  ]
}

// 属性变化的随机配置
{
  type: "attribute",
  target: "health",
  // 固定值
  value: -10,
  // 或范围随机
  value: { min: -15, max: -5 },
  // 或方差随机
  value: { base: -10, variance: 5 }
}

// 判定随机（百分比判定）
{
  type: "check",
  skill: "luck",              // 使用 luck 属性作为判定
  difficulty: 50,            // 难度 50
  success: {
    effects: [...]           // 成功效果
  },
  failure: {
    effects: [...]           // 失败效果
  }
}

// 随机选择（从列表随机选一个）
{
  type: "randomPick",
  pool: ["sword", "shield", "potion"],
  count: 2,                  // 选2个
  unique: true,             // 不重复
  effects: [
    { type: "inventory", action: "add", itemId: "sword", quantity: 1 }
  ]
}
```

#### 6.4.3 随机种子机制

为确保存档可复现，随机使用种子机制：

```javascript
// 创建新游戏时生成随机种子
const seed = random.generateSeed(); // 如 123456789

// 存档中保存种子
const save = {
  game_id: "...",
  randomSeed: 123456789,
  players: [...],
  // ...
}

// 加载存档时恢复种子
random.setSeed(save.randomSeed);
```

#### 6.4.4 随机结果展示

玩家选择后的结果展示：

```
┌─────────────────────────────────────────────────┐
│              结果公示                            │
├─────────────────────────────────────────────────┤
│  玩家1 选择了：探索周围                          │
│                                                 │
│  ┌─────────────────────────────────────────┐   │
│  │  🎲 随机结果：好运 (20%)                 │   │
│  │  你发现了宝藏！                          │   │
│  │  +30 到 +50 金币                        │   │
│  │  获得物品：宝石 x1                       │   │
│  └─────────────────────────────────────────┘   │
└─────────────────────────────────────────────────┘
```

#### 6.4.5 开发者配置示例

完整选项配置示例：

```javascript
{
  id: "choice1",
  text: "尝试开门",
  // 即时效果（固定生效）
  immediateEffects: [
    { type: "attribute", target: "sanity", value: -5 }
  ],
  // 随机结果（需要掷骰）
  randomResults: [
    { 
      weight: 40, 
      outcome: "成功打开", 
      description: "门锁被打开了",
      effects: [
        { type: "attribute", target: "gold", value: 10 }
      ]
    },
    { 
      weight: 35, 
      outcome: "没有打开", 
      description: "门似乎卡住了",
      effects: []
    },
    { 
      weight: 25, 
      outcome: "触发了陷阱", 
      description: "门后有陷阱！",
      effects: [
        { type: "attribute", target: "health", value: { base: -20, variance: 10 } }
      ]
    }
  ]
}
```

### 简化说明

所有玩家共同跳转模式：
- **nextNode**: 统一的目标节点（必填）
- **randomResults**: 随机结果只影响效果，不改变跳转目标
- **immediateEffects**: 即时效果，所有玩家共同受影响

### 6.4 语音引擎 API

```javascript
const speech = new SpeechEngine();

// 朗读文本
speech.speak("这里是剧情描述文字...");

// 停止朗读
speech.stop();

// 暂停/继续
speech.pause();
speech.resume();

// 设置语音参数
speech.setRate(1.0);    // 语速 0.1-2.0
speech.setPitch(1.0);   // 音调 0.1-2.0
speech.setVolume(1.0);  // 音量 0-1
speech.setVoice("zh-CN"); // 中文语音

// 获取可用语音列表
const voices = speech.getVoices();
```

---

## 7. 后端设计

### 7.1 后端技术栈

- **运行时**：Node.js
- **框架**：Express.js
- **数据库**：SQLite3 (better-sqlite3)
- **文件处理**：Multer (素材上传)

### 7.2 项目结构

```
htmlgame/
├── server/                     # 后端代码
│   ├── index.js               # 服务入口
│   ├── routes/
│   │   ├── game.js            # 游戏脚本 API
│   │   ├── asset.js           # 素材管理 API
│   │   └── user.js            # 用户管理 API
│   ├── middleware/
│   │   └── auth.js            # 认证中间件
│   ├── db/
│   │   ├── init.js            # 数据库初始化
│   │   └── schema.sql         # 数据库表结构
│   └── utils/
│       └── file.js            # 文件处理工具
├── database/
│   └── games.db               # SQLite 数据库文件
├── frontend/                  # 前端代码
│   ├── index.html            # 游戏主入口
│   ├── editor.html           # 编辑器后台
│   ├── src/
│   │   ├── engine/            # 游戏引擎
│   │   ├── ui/                # UI 组件
│   │   └── styles/            # 样式
│   └── assets/                # 前端静态资源
├── games/                     # 游戏脚本目录 (由后端管理)
│   └── {game-id}/
│       ├── game.js
│       └── assets/
│           ├── images/
│           ├── audio/
│           └── video/
├── package.json
└── README.md
```

### 7.3 数据库设计 (SQLite)

#### 7.3.1 游戏表 (games)

```sql
CREATE TABLE games (
    id TEXT PRIMARY KEY,           -- 游戏唯一ID
    name TEXT NOT NULL,            -- 游戏名称
    version TEXT DEFAULT '1.0.0',  -- 版本号
    description TEXT,              -- 游戏简介
    min_players INTEGER DEFAULT 2, -- 最少玩家数
    max_players INTEGER DEFAULT 8, -- 最多玩家数
    script TEXT,                   -- 游戏脚本内容 (JSON)
    status TEXT DEFAULT 'draft',   -- 状态: draft/published
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 7.3.2 物品表 (items)

```sql
CREATE TABLE items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,         -- 所属游戏ID
    item_id TEXT NOT NULL,         -- 物品定义ID (游戏内)
    name TEXT NOT NULL,            -- 物品名称
    description TEXT,             -- 物品描述
    stackable INTEGER DEFAULT 1,   -- 是否可堆叠
    max_stack INTEGER DEFAULT 99, -- 最大堆叠数
    icon TEXT,                     -- 图标文件名
    effects TEXT,                 -- 物品效果 (JSON)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id)
);
```

#### 7.3.3 素材表 (assets)

```sql
CREATE TABLE assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,         -- 所属游戏ID
    type TEXT NOT NULL,            -- 类型: image/audio/video
    filename TEXT NOT NULL,         -- 文件名
    filepath TEXT NOT NULL,        -- 文件路径
    size INTEGER,                  -- 文件大小 (字节)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id)
);
```

#### 7.3.4 游戏存档表 (saves)

```sql
CREATE TABLE saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,         -- 游戏ID
    save_name TEXT NOT NULL,       -- 存档名称
    player_count INTEGER,          -- 玩家数量
    round_number INTEGER,           -- 当前回合数
    current_node TEXT,             -- 当前节点ID
    players TEXT,                  -- 玩家状态 (JSON)
    game_state TEXT,               -- 游戏全局状态 (JSON)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id)
);
```

#### 7.3.5 用户表 (users) - 可选

```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,         -- 哈希存储
    role TEXT DEFAULT 'developer', -- 角色: admin/developer
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 7.4 REST API 设计

#### 7.4.1 游戏管理 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/games | 获取游戏列表 |
| GET | /api/games/:id | 获取游戏详情 |
| POST | /api/games | 创建新游戏 |
| PUT | /api/games/:id | 更新游戏脚本 |
| DELETE | /api/games/:id | 删除游戏 |
| POST | /api/games/:id/publish | 发布游戏 |

#### 7.4.2 物品管理 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/games/:id/items | 获取游戏物品列表 |
| POST | /api/games/:id/items | 添加物品 |
| PUT | /api/games/:id/items/:itemId | 更新物品 |
| DELETE | /api/games/:id/items/:itemId | 删除物品 |

#### 7.4.3 素材管理 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/games/:id/assets | 获取素材列表 |
| POST | /api/games/:id/assets | 上传素材 |
| GET | /api/games/:id/assets/:filename | 下载素材 |
| DELETE | /api/games/:id/assets/:id | 删除素材 |

#### 7.4.4 存档管理 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/saves | 获取存档列表 |
| GET | /api/saves/:id | 读取存档 |
| POST | /api/saves | 保存存档 |
| DELETE | /api/saves/:id | 删除存档 |

### 7.5 前端项目结构

```
frontend/
├── index.html              # 游戏主入口页面
├── editor.html             # 游戏开发者后台编辑页面
├── src/
│   ├── engine/
│   │   ├── GameEngine.js   # 游戏主引擎
│   │   ├── ScriptLoader.js # 脚本加载器
│   │   ├── PlayerManager.js# 玩家管理器
│   │   ├── EventSystem.js  # 事件系统
│   │   ├── RandomEngine.js # 随机引擎
│   │   ├── AssetManager.js # 素材管理器
│   │   └── SpeechEngine.js # 语音引擎
│   ├── ui/
│   │   ├── GameUI.js       # 游戏界面控制器
│   │   ├── EditorUI.js    # 后台编辑界面控制器
│   │   ├── components/     # UI组件
│   │   └── styles/
│   │       ├── game.css    # 游戏样式
│   │       └── editor.css  # 编辑器样式
│   ├── api/
│   │   └── client.js       # API 客户端
│   └── main.js             # 应用入口
├── package.json
└── vite.config.js          # Vite 配置
```

---

## 8. 后台编辑系统设计

### 8.1 编辑器功能模块

| 功能 | 描述 |
|------|------|
| **节点编辑** | 可视化编辑剧情节点，包括游戏元信息、属性配置、剧情节点 |
| **物品管理** | 添加、编辑、删除游戏物品，定义物品属性和效果 |
| **素材管理** | 上传和管理图片、音频、视频素材 |
| **剧情可视化** | 以节点图形式展示剧情分支，支持拖拽查看 |
| **游戏测试** | 在编辑器中直接运行游戏，测试流程 |

### 8.2 编辑器界面结构

界面采用标签页形式切换：

```
┌─────────────────────────────────────────────────────────────────┐
│ 游戏编辑器                                                       │
│ [节点编辑] [物品管理] [素材管理] [剧情可视化]   保存 | 测试 | 返回 │
├───────────────┬─────────────────────────────────────────────────┤
│               │                                                 │
│   剧情节点    │           节点编辑器                            │
│   列表树      │                                                 │
│               │  - 剧情文本 (富文本编辑器)                        │
│  ├ start      │  - 背景图片/音乐选择                             │
│  ├ chapter1   │  - 下一节点 (下拉选择)                            │
│  │  └ node1   │  - 选项配置 (添加/删除/编辑)                      │
│  │  └ node2   │    - 选项文字                                    │
│  └ chapter2   │    - 即时效果                                    │
│               │    - 随机结果配置                                 │
│               │                                                 │
├───────────────┴─────────────────────────────────────────────────┤
│ 玩家属性：  名称 | 默认值 | 最小值 | 最大值                      │
└─────────────────────────────────────────────────────────────────┘
```

### 8.3 节点编辑器

功能：
- 编辑游戏元信息（名称、简介、玩家人数）
- 编辑玩家属性配置（名称、默认值、最小/最大限制）
- 编辑剧情节点：
  - 节点标题、剧情文本
  - 背景图片/视频/音乐
  - 下一节点（下拉选择或设为结局）
  - 选项配置（至少3个选项）
- 保存/导出游戏脚本
├───────────────┬─────────────────────────────────────────────┤
│               │                                             │
│   剧情节点    │           节点编辑器                        │
│   列表树      │                                             │
│               │  - 剧情文本 (富文本编辑器)                    │
│  ├ start      │  - 背景图片/音乐选择                         │
│  ├ chapter1   │  - 选项配置 (添加/删除/编辑)                  │
│  │  ├ node1   │    - 选项文本                               │
│  │  └ node2   │    - 效果配置                               │
│  └ chapter2   │    - 随机结果配置                            │
│               │    - 跳转节点                                │
└───────────────┴─────────────────────────────────────────────┘
```

### 8.3 物品管理

功能：
- 物品列表展示（支持搜索、筛选）
- 添加新物品
- 编辑物品属性（名称、描述、图标、堆叠、效果）
- 删除物品
- 物品效果预览

物品编辑表单：
```
┌────────────────────────────────────────┐
│  物品编辑                               │
├────────────────────────────────────────┤
│  物品ID: [sword_______]                 │
│  名称:   [剑_______________]           │
│  描述:   [描述文本__________]           │
│  可堆叠: [✓ 是]  最大堆叠: [10]         │
│  图标:   [选择文件] [预览]             │
│                                        │
│  物品效果:                              │
│  ┌────────────────────────────────┐    │
│  │ + 添加效果                      │    │
│  │ 属性: 攻击力 +5                 │    │
│  └────────────────────────────────┘    │
│                                        │
│        [取消]        [保存]            │
└────────────────────────────────────────┘
```

### 8.4 剧情可视化

功能：
- 节点图展示（当前节点高亮）
- 节点关系可视化（分支、汇合）
- 点击节点跳转到编辑器
- 缩放/拖拽导航

可视化示例：
```
    [start]
       │
   ┌───┼───┐
   │   │   │
[v1] [v2] [v3]
   │   │   │
   └───┼───┘
       │
   [chapter2]
```

### 8.5 素材上传

功能：
- 拖拽上传文件
- 支持格式：图片(jpg/png/gif/svg)、音频(mp3/wav/ogg)
- 文件预览
- 文件重命名/删除
- 文件路径自动生成

### 8.6 游戏测试

功能：
- 在编辑器内启动游戏
- 模拟玩家进行选择
- 实时查看玩家状态变化
- 调试模式：显示所有属性变化日志
- 可随时暂停/重置

---

## 9. 开发工作分解

### 后端开发
1. **Node.js + Express 服务**
2. **SQLite 数据库初始化**
3. **REST API 实现**：
   - 游戏管理 API
   - 物品管理 API
   - 素材上传 API
   - 存档管理 API

### 前端开发
4. **核心引擎模块**：GameEngine、ScriptLoader、PlayerManager、EventSystem、RandomEngine、SpeechEngine、GameLogger
5. **素材管理模块**：AssetManager
6. **游戏UI层**：游戏界面显示、交互逻辑
7. **后台编辑系统**：
   - 脚本编辑器（剧情节点编辑）
   - 物品管理系统
   - 剧情可视化
   - 素材上传功能
   - 游戏测试功能
8. **开发者调试面板**
9. **示例游戏**：提供演示用的游戏脚本

---

## 10. 验收标准

- [ ] 引擎能够加载和解析游戏脚本
- [ ] 主界面显示游戏列表
- [ ] 显示已有存档列表（新游戏/继续游戏/删除存档）
- [ ] 新游戏时设置玩家人数（2-8人）
- [ ] 新游戏时手动输入每个玩家名称
- [ ] 语音默认自动开启，页面可关闭
- [ ] 支持 2-8 名玩家进行本地游戏
- [ ] 每个回合显示剧情并提供至少 3 个选项
- [ ] 支持剧情分支（非线性跳转）
- [ ] 支持条件跳转（根据属性判断）
- [ ] 支持循环剧情
- [ ] 玩家选择后根据随机规则计算结果
- [ ] 玩家属性系统正常工作
- [ ] 物品栏系统正常工作（获取、使用、丢弃物品）
- [ ] 玩家可随时查看自己和其他玩家的详细状态
- [ ] 玩家之间可以交易物品
- [ ] 脚本错误时页面报错，游戏终止
- [ ] 游戏界面有手动存档按钮
- [ ] 物品效果可以影响玩家属性
- [ ] 支持图片、视频、音频素材
- [ ] 剧情呈现支持文本+图片/视频+语音/音乐
- [ ] 游戏结束后显示结局界面
- [ ] 结局支持多种类型（完美/普通/失败）
- [ ] 显示玩家最终状态和游戏统计
- [ ] 后台可编辑游戏脚本
- [ ] 后台可管理游戏物品
- [ ] 后台可可视化剧情分支
- [ ] 后台上传和管理素材
- [ ] 后台可测试运行游戏
- [ ] 支持文本转语音朗读剧本
- [ ] 玩家可控制语音播放（播放/暂停/语速）
- [ ] 开发者调试面板：实时查看剧情状态、玩家状态、游戏日志
- [ ] 后端服务正常运行
- [ ] SQLite 数据库存储游戏数据

---

## 11. 角色管理系统

### 11.1 角色定义

游戏支持预设角色系统，角色具有固定的初始属性：

```javascript
// 角色定义
const characters = [
  {
    id: "char_1",
    name: "勇士",
    description: "勇敢的战士",
    avatar: "warrior.png",
    attributes: {
      health: 120,
      sanity: 80,
      attack: 15,
      defense: 10
    }
  },
  {
    id: "char_2",
    name: "法师",
    description: "神秘的施法者",
    avatar: "mage.png", 
    attributes: {
      health: 80,
      sanity: 120,
      attack: 20,
      defense: 5
    }
  }
];
```

### 11.2 角色选择界面

游戏开始前，玩家从预设角色列表中选择角色：

```
┌─────────────────────────────────────────────────────────────┐
│  新游戏 - 恐怖屋                    上一步 ←                │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   玩家人数:    [-] 2 [────●────] 8 [+]                     │
│                                                             │
│   选择角色:                                                 │
│   ┌─────────────────────────────────────────────────────┐   │
│   │ 玩家1: ▼ [勇士___________]  玩家2: ▼ [法师___________]   │
│   │ 玩家3: ▼ [+ 添加玩家]                                │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
│                        [开始游戏]                           │
└─────────────────────────────────────────────────────────────┘
```

### 11.3 角色数据导入导出

角色数据会随游戏数据一起导入导出：

```javascript
// 导出格式
const exportData = {
  version: '1.0',
  exportedAt: '2026-05-03T10:00:00Z',
  game: { ... },
  attributes: [...],
  items: [...],
  characters: [...],  // 角色数据
};
```

---

## 12. 编辑器布局设计

### 12.1 编辑器主界面

编辑器采用三栏布局：

```
┌─────────────────────────────────────────────────────────────────┐
│  游戏编辑器                      [文件] [编辑] [帮助]          │
├───────────────┬───────────────────────────┬───────────────────┤
│               │                           │                   │
│   左侧栏      │      主编辑区              │     右侧属性面板   │
│   (游戏列表)  │                           │                   │
│               │                           │                   │
│   • 游戏列表  │   ┌───────────────────┐   │   • 节点属性      │
│   • 剧情节点  │   │   游戏信息编辑    │   │   • 选项配置      │
│               │   └───────────────────┘   │   • 效果设置      │
│               │                           │                   │
└───────────────┴───────────────────────────┴───────────────────┘
```

### 12.2 左侧栏动态内容

左侧栏根据当前选中的标签页显示不同内容：

| 标签页 | 游戏列表 | 剧情节点 |
|--------|----------|----------|
| 游戏信息 | 显示所有游戏 | 隐藏 |
| 节点编辑 | 只显示选中游戏 | 显示 |
| 物品管理 | 只显示选中游戏 | 隐藏 |
| 素材管理 | 只显示选中游戏 | 隐藏 |
| 剧情可视化 | 只显示选中游戏 | 隐藏 |

### 12.3 删除权限控制

- **游戏信息标签**：可删除游戏（显示删除按钮）
- **其他标签**：不可删除游戏（隐藏删除按钮）

---

## 13. 多属性效果系统

### 13.1 随机结果多属性支持

每个随机结果支持一对多的属性效果配置：

```javascript
// 单个属性效果（旧格式 - 兼容）
{
  text: "成功逃脱",
  attr: "勇气",
  direction: "positive",
  minValue: 1,
  maxValue: 3
}

// 多个属性效果（新格式）
{
  text: "成功逃脱",
  effects: [
    { attr: "勇气", direction: "positive", minValue: 1, maxValue: 3 },
    { attr: "智慧", direction: "positive", minValue: 0, maxValue: 2 },
    { attr: "恐惧", direction: "negative", minValue: 1, maxValue: 2 }
  ]
}
```

### 13.2 属性效果配置

每个属性效果包含以下配置：

| 字段 | 类型 | 说明 |
|------|------|------|
| attr | string | 属性名称 |
| direction | string | 正负向：`positive` 或 `negative` |
| minValue | number | 最小值 |
| maxValue | number | 最大值 |

### 13.3 游戏运行时计算

游戏运行时，每个属性效果会独立计算随机值：

```javascript
// 计算逻辑
for (const effect of result.effects) {
  const min = effect.minValue || 0;
  const max = effect.maxValue !== undefined ? effect.maxValue : min;
  let value = (min === max) ? min : random.range(min, max);
  if (effect.direction === 'negative') {
    value = -value;
  }
  player.updateAttribute(effect.attr, value);
}
```

### 13.4 属性值限制

玩家属性值会被限制在定义的范围内：

```javascript
// 属性定义
{ id: "health", name: "生命值", default: 100, min: 0, max: 100 }

// 更新时自动限制
updateAttribute(playerId, attribute, value) {
  const attrDef = this.getAttributeDef(attribute);
  const current = this.players[playerId].attributes[attribute];
  const newValue = Math.max(attrDef.min, Math.min(attrDef.max, current + value));
  this.players[playerId].attributes[attribute] = newValue;
}
```

---

## 14. 属性增减操作位置

### 14.1 架构说明

本项目采用前后端分离架构：

| 操作 | 位置 | 说明 |
|------|------|------|
| 游戏数据存储 | 后端 | SQLite 数据库 |
| 游戏脚本读取 | 前端调用后端 API | 通过 `/api/games/:id/script` |
| 属性增减计算 | 前端 | 运行时执行 |
| 玩家状态管理 | 前端 | 内存中维护 |

### 14.2 属性更新流程

```
前端加载游戏脚本 → 初始化游戏引擎 → 玩家选择选项 → 
计算随机结果 → 更新玩家属性 → 触发状态回调
```

### 14.3 关键代码位置

属性更新在前端 `PlayerManager.js` 中执行：

```javascript
// frontend/src/engine/PlayerManager.js
updateAttribute(playerId, attribute, value) {
  // 检查属性定义
  const attrDef = this.attributeDefinitions.find(a => a.name === attribute);
  if (!attrDef) return;
  
  // 获取当前值
  const player = this.players[playerId];
  let currentValue = player.attributes[attribute] || attrDef.default;
  
  // 计算新值（限制在 min-max 范围内）
  let newValue = currentValue + value;
  newValue = Math.max(attrDef.min, Math.min(attrDef.max, newValue));
  
  // 更新属性
  player.attributes[attribute] = newValue;
}
```

---

## 15. 更新日志

### 2026-05-04 更新

1. **角色管理系统**
   - 新增预设角色定义
   - 玩家选择界面改为下拉框选择角色
   - 角色数据支持导入导出

2. **编辑器布局优化**
   - 左侧栏根据标签页动态显示内容
   - 游戏信息标签显示所有游戏，其他标签只显示选中游戏
   - 删除权限控制：仅游戏信息标签可删除游戏

3. **多属性效果系统**
   - 随机结果支持一对多属性效果
   - 每个结果可添加多个属性变化
   - 游戏运行时正确处理多属性效果

4. **属性值限制**
   - 属性更新时自动限制在定义范围内
   - 防止属性超过最大值或低于最小值

5. **导入导出兼容性**
   - 支持新旧格式的属性效果
   - 完整导入导出角色数据
- [ ] REST API 正确响应
- [ ] 素材上传到服务器并可访问

---

*设计版本：2.1*
*创建日期：2026-05-03*
*更新内容：前后端分离架构 + SQLite 数据库支持*