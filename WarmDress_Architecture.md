# 🧥 暖暖穿衣 (WarmDress) — 整体架构梳理

> 平台：iOS Scriptable App | 版本：v1.0 | 形态：桌面小组件 + 点击交互

---

## 一、整体架构全景图

```
┌─────────────────────────────────────────────────────────────────┐
│                        iOS 桌面 (Home Screen)                    │
│                                                                  │
│   ┌──────────────────────────────────────────────────────────┐  │
│   │                  WarmDress Widget (Medium/Large)          │  │
│   │  ┌──────────────┐  ┌──────────────────────────────────┐  │  │
│   │  │  天气信息区   │  │        AI 穿衣建议区              │  │  │
│   │  │  🌤 15°C     │  │  "宝贝，今天风有点大，建议穿..."  │  │  │
│   │  │  最高18/最低9│  │                                  │  │  │
│   │  └──────────────┘  └──────────────────────────────────┘  │  │
│   │  ─────────────────────────────────────────────────────   │  │
│   │           已记录反馈 7 条，我越来越懂你了 💕              │  │
│   └──────────────────────────────────────────────────────────┘  │
│                          ↓ 用户点击                              │
└─────────────────────────────────────────────────────────────────┘
                           ↓
              ┌────────────────────────┐
              │   Alert 弹窗           │
              │  "宝宝今天感觉怎么样？" │
              │  [输入框]              │
              │  [确认] [取消]         │
              └────────────────────────┘
```

---

## 二、模块架构分层

```
┌─────────────────────────────────────────────────────────────────┐
│                        WarmDress.js (单文件脚本)                  │
├─────────────────────────────────────────────────────────────────┤
│  Layer 0: 配置层 (Config)                                        │
│  ├── OPENAI_API_KEY                                              │
│  ├── WEATHER_API_KEY                                             │
│  └── 常量配置 (最大记录条数、缓存时效等)                           │
├─────────────────────────────────────────────────────────────────┤
│  Layer 1: 数据获取层 (Data Fetching)                             │
│  ├── getLocation()     → Scriptable Location API                │
│  └── getWeather()      → 和风天气 API / Scriptable Weather API   │
│       返回: { temp, feelsLike, windLevel, condition, icon }      │
├─────────────────────────────────────────────────────────────────┤
│  Layer 2: 记忆存储层 (Memory System)                             │
│  ├── readHistory()     → 读取 iCloud/WarmDress/history.json     │
│  ├── saveFeedback()    → 追加写入 history.json (保留最近10条)    │
│  └── readCache()       → 读取 iCloud/WarmDress/cache.json       │
│       数据格式: { date, temp, feedback }                         │
├─────────────────────────────────────────────────────────────────┤
│  Layer 3: AI 智能层 (AI Brain)                                   │
│  ├── buildPrompt()     → 拼接天气 + 历史记录 → 构造 Prompt       │
│  ├── getAIAdvice()     → 调用 OpenAI chat/completions API        │
│  └── saveCache()       → 将 AI 建议缓存到本地                    │
├─────────────────────────────────────────────────────────────────┤
│  Layer 4: UI 渲染层 (Widget UI)                                  │
│  ├── getThemeColor()   → 根据天气返回背景色方案                   │
│  ├── createWidget()    → 构建 ListWidget 组件树                  │
│  │    ├── 天气信息区 (温度 + 图标 + 最高/最低温)                  │
│  │    ├── AI 建议区 (文字流)                                      │
│  │    └── 底部状态栏 (反馈条数)                                   │
│  └── Script.setWidget(widget)                                    │
├─────────────────────────────────────────────────────────────────┤
│  Layer 5: 交互控制层 (Interaction Controller)                    │
│  ├── 判断 config.runsInWidget                                    │
│  │    ├── true  → 走渲染流程                                      │
│  │    └── false → 走反馈收集流程                                  │
│  └── presentFeedbackInput() → Alert 弹窗 + 输入框                │
└─────────────────────────────────────────────────────────────────┘
```

---

## 三、核心数据流

### 3.1 小组件展示流程（自动刷新）

```
iOS 定时刷新
    │
    ▼
getLocation() ──→ 获取 GPS 坐标
    │
    ▼
getWeather(location) ──→ 返回天气数据
    │
    ▼
readHistory() ──→ 从 iCloud 读取历史反馈
    │
    ▼
检查缓存是否有效？
    ├── 有效（<1小时）──→ 直接读取 cache.json 中的 AI 建议
    └── 无效 ──────────→ buildPrompt(weather, history)
                              │
                              ▼
                         getAIAdvice(prompt) ──→ OpenAI API
                              │
                              ▼
                         saveCache(advice)
    │
    ▼
createWidget(weather, advice, historyCount)
    │
    ▼
Script.setWidget(widget) ──→ 渲染到桌面
```

### 3.2 用户点击反馈流程

```
用户点击小组件
    │
    ▼
config.runsInWidget === false
    │
    ▼
presentFeedbackInput()
    │  弹出 Alert："宝宝今天感觉怎么样？"
    │  用户输入：如 "风大，腿冷"
    ▼
saveFeedback(feedback, currentWeather)
    │  写入 iCloud/WarmDress/history.json
    │  格式：{ date, temp, windLevel, feedback }
    ▼
清除缓存 (cache.json)
    │
    ▼
重新请求 AI 建议（携带最新反馈）
    │
    ▼
更新 cache.json
    │
    ▼
提示用户："已记录！下次刷新小组件就能看到新建议 💕"
```

---

## 四、文件结构

```
iCloud Drive/
└── Scriptable/
    ├── WarmDress.js              ← 主脚本（唯一入口）
    └── WarmDress/
        ├── history.json          ← 用户反馈历史（最近10条）
        └── cache.json            ← AI 建议缓存（含时间戳）
```

### history.json 数据结构
```json
{
  "records": [
    {
      "date": "2024-03-25",
      "temp": "15°C",
      "feelsLike": "12°C",
      "windLevel": "3级",
      "condition": "多云",
      "feedback": "风好大，穿短裙冻感冒了"
    }
  ]
}
```

### cache.json 数据结构
```json
{
  "timestamp": 1711340400000,
  "weatherSnapshot": { "temp": "15°C", "condition": "多云" },
  "advice": "宝贝，今天15度但风有点大，建议穿一条厚实的长裤..."
}
```

---

## 五、UI 主题色方案

| 天气状况 | 背景色 | 文字色 | 情绪 |
|---------|--------|--------|------|
| 晴天 ☀️ | 淡橙色 `#FFE4B5` | 深棕 `#5C3D11` | 温暖活力 |
| 多云 ⛅ | 米白色 `#F5F5DC` | 深灰 `#4A4A4A` | 柔和自然 |
| 雨天 🌧️ | 灰蓝色 `#B0C4DE` | 深蓝 `#1C3A5E` | 沉静安心 |
| 雪天 ❄️ | 冰蓝色 `#E0F0FF` | 深蓝 `#1A3A5C` | 清冷纯净 |
| 寒冷(<5°C) | 深蓝色 `#2C3E6B` | 白色 `#FFFFFF` | 温馨提醒 |

---

## 六、AI Prompt 设计策略

```
系统角色 (System):
"你是一个温柔体贴的男友，专门根据天气和女友的身体感受给出穿衣建议。
 建议要具体（上衣/下装/外套/配件），语气要温柔甜蜜，控制在80字以内。"

用户消息 (User):
"今天天气：{condition}，温度{temp}，体感{feelsLike}，风力{windLevel}。

 她最近的穿衣反馈：
 - {date1}，{temp1}时：{feedback1}
 - {date2}，{temp2}时：{feedback2}
 ...（最近5条）

 请根据以上信息，给出今天的穿衣建议。"
```

---

## 七、关键技术决策

| 问题 | 决策 | 原因 |
|------|------|------|
| 天气数据源 | 优先和风天气API，降级用Scriptable内置 | 和风数据更精准，含体感温度和风力 |
| AI 缓存策略 | 缓存1小时，天气变化超过3°C时强制刷新 | 节省API额度，iOS刷新频率不可控 |
| 历史记录上限 | 保留最近10条 | Prompt长度控制，避免超出Token限制 |
| 单文件 vs 多文件 | 单文件 WarmDress.js | Scriptable 环境限制，单脚本更易管理 |
| API Key 存储 | 脚本顶部常量 | Scriptable 无 Keychain 便捷接口，明文存储在私人设备可接受 |

---

## 八、开发里程碑

```
Phase 1 - MVP（核心可用）
├── ✅ 天气数据获取
├── ✅ 基础 Widget UI 渲染
└── ✅ 硬编码穿衣建议（无AI）

Phase 2 - AI 接入
├── ✅ OpenAI API 调用
├── ✅ Prompt 构建
└── ✅ AI 建议缓存机制

Phase 3 - 记忆进化
├── ✅ 用户反馈收集（点击交互）
├── ✅ iCloud 历史存储
└── ✅ 历史上下文注入 Prompt

Phase 4 - 体验打磨
├── ✅ 动态主题色
├── ✅ 天气图标适配
└── ✅ 错误处理 & 降级方案
```

---

*架构梳理完成 · 随时可以开始编码 🚀*
