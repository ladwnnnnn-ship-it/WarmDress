# 📂 WarmDress 项目结构总览

## 本地开发目录（此仓库）

```
WarmDress/
├── WarmDress.js                  ← ⭐ 核心：Scriptable 主脚本（唯一需要部署的文件）
├── README.md                     ← 安装说明 & 使用文档
├── PROJECT_STRUCTURE.md          ← 本文件：项目结构说明
└── data/
    ├── history.example.json      ← 历史反馈数据示例（格式参考）
    └── cache.example.json        ← AI 建议缓存示例（格式参考）
```

## 部署到 iOS 后的目录（iCloud）

```
iCloud Drive/
└── Scriptable/
    ├── WarmDress.js              ← 将主脚本复制到这里
    └── WarmDress/                ← 脚本运行时自动创建
        ├── history.json          ← 运行时生成：用户反馈历史（最多10条）
        └── cache.json            ← 运行时生成：AI 建议缓存（含时间戳）
```

---

## 脚本内部结构（WarmDress.js）

```
WarmDress.js
│
├── Layer 0: CONFIG 配置层
│   ├── OPENAI_API_KEY            API 密钥
│   ├── WEATHER_API_KEY           天气 API 密钥
│   ├── OPENAI_MODEL              AI 模型选择
│   ├── MAX_HISTORY_RECORDS       历史记录上限
│   ├── CACHE_DURATION_MS         缓存有效期
│   └── CACHE_TEMP_DIFF_THRESHOLD 强制刷新温差阈值
│
├── Layer 1: 数据获取层
│   ├── getLocation()             GPS 定位
│   ├── getWeather(location)      和风天气 API 调用
│   └── getMockWeather()          降级模拟数据
│
├── Layer 2: 记忆存储层
│   ├── getFileManager()          iCloud 文件管理器
│   ├── readHistory()             读取历史反馈
│   ├── saveFeedback()            保存用户反馈
│   ├── readCache()               读取 AI 建议缓存
│   ├── saveCache()               保存 AI 建议缓存
│   ├── clearCache()              清除缓存
│   └── isCacheValid()            缓存有效性判断
│
├── Layer 3: AI 智能层
│   ├── buildPrompt()             构建 OpenAI Prompt
│   ├── getAIAdvice()             调用 OpenAI API
│   └── getFallbackAdvice()       AI 失败时的降级建议
│
├── Layer 4: UI 渲染层
│   ├── getTheme()                天气主题色方案
│   ├── getWeatherEmoji()         天气 Emoji 映射
│   └── createWidget()            构建 ListWidget 组件树
│       ├── 顶部天气信息区         温度 + 天气状况 + 最高/最低温
│       ├── 分割线
│       ├── 中部 AI 建议区         穿衣建议文字
│       └── 底部状态栏             反馈条数提示
│
├── Layer 5: 交互控制层
│   ├── presentFeedbackInput()    Alert 弹窗 + 输入框
│   └── showToast()               操作结果提示
│
└── main()                        ← 主入口
    ├── 获取位置 & 天气
    ├── 读取历史记录
    ├── if config.runsInWidget    → 渲染小组件
    └── else                      → 收集用户反馈
```

---

## 核心数据类型说明

### WeatherData（天气数据对象）
```
{
  temp        : number   // 实时温度 °C
  feelsLike   : number   // 体感温度 °C
  windScale   : string   // 风力等级（如 "3"）
  windDir     : string   // 风向（如 "北风"）
  text        : string   // 天气描述（如 "多云"）
  icon        : string   // 和风天气图标代码
  humidity    : string   // 湿度 %
  tempMax     : number   // 今日最高温
  tempMin     : number   // 今日最低温
  updateTime  : string   // 数据更新时间
}
```

### HistoryRecord（历史反馈记录）
```
{
  date        : string   // 日期（如 "2024/3/25"）
  timestamp   : number   // Unix 时间戳（毫秒）
  temp        : string   // 温度（如 "15°C"）
  feelsLike   : string   // 体感温度（如 "12°C"）
  windScale   : string   // 风力（如 "3级"）
  condition   : string   // 天气状况（如 "多云"）
  feedback    : string   // 用户反馈文字
}
```

### CacheData（AI 建议缓存）
```
{
  timestamp       : number   // 缓存写入时间戳（毫秒）
  weatherSnapshot : {
    temp          : number   // 缓存时的温度
    condition     : string   // 缓存时的天气状况
  }
  advice          : string   // AI 生成的建议文字
}
```

---

## 关键流程决策树

```
脚本启动
    │
    ├─ config.runsInWidget === true
    │       │
    │       ├─ isCacheValid() === true  →  使用缓存建议  →  createWidget()
    │       │
    │       └─ isCacheValid() === false →  getAIAdvice() →  saveCache() →  createWidget()
    │
    └─ config.runsInWidget === false（用户点击）
            │
            ├─ presentFeedbackInput()
            │
            ├─ 用户输入内容  →  saveFeedback()  →  clearCache()  →  getAIAdvice()  →  saveCache()  →  showToast()
            │
            └─ 用户取消     →  直接预览当前小组件
```

---

## 开发 & 调试建议

1. **本地调试**：在 Scriptable App 内直接运行脚本，会进入「点击交互模式」，可以看到 Widget 预览
2. **查看日志**：Scriptable 内置 Console，`console.log()` 输出可在运行后查看
3. **测试天气降级**：将 `WEATHER_API_KEY` 设为空字符串，触发 `getMockWeather()` 降级逻辑
4. **测试 AI 降级**：将 `OPENAI_API_KEY` 设为空字符串，触发 `getFallbackAdvice()` 降级逻辑
5. **强制刷新缓存**：删除 iCloud 中的 `cache.json` 文件，下次运行会重新请求 AI

---

*项目骨架生成完毕 · 开始填充业务逻辑吧 🚀*
