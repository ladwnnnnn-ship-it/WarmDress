# 🧥 暖暖穿衣 (WarmDress)

> 一个会记住你感受、越来越懂你的 iOS 桌面穿衣建议小组件

**平台：** iOS · Scriptable App  
**版本：** v1.0  
**形态：** 桌面小组件 (Medium / Large) + 点击交互

---

## ✨ 功能特性

- 🌤️ **实时天气** — 自动获取当前位置的温度、体感温度、风力、天气状况
- 🤖 **AI 建议** — 调用 OpenAI 生成温柔甜蜜的个性化穿衣建议
- 💕 **记忆进化** — 记录你的穿衣反馈，AI 越来越懂你的冷暖偏好
- 🎨 **动态主题** — 根据天气自动切换背景色（晴/云/雨/雪/寒冷）
- ⚡ **智能缓存** — 避免频繁消耗 API 额度，体验流畅

---

## 📦 安装步骤

### 1. 准备工作

- 在 App Store 安装 **Scriptable** 应用
- 准备好以下 API Key：
  - [OpenAI API Key](https://platform.openai.com/api-keys)
  - [和风天气 API Key](https://dev.qweather.com/)（免费版即可）

### 2. 导入脚本

1. 打开 Scriptable App
2. 点击右上角 **+** 新建脚本
3. 将 `WarmDress.js` 的全部内容粘贴进去
4. 脚本命名为 `WarmDress`
5. 点击右上角保存

### 3. 填写 API Key

在脚本顶部的 `CONFIG` 对象中填入你的 Key：

```javascript
const CONFIG = {
  OPENAI_API_KEY: "sk-uf77EEuQOtpVW0dlE8AWcp73zCkEGRaxRlrJSxJRBiTBq97S",  // 第三方 API Key
  WEATHER_API_KEY: "你的和风天气密钥",
  OPENAI_BASE_URL: "https://hk.n1n.ai/v1/chat/completions",                 // 第三方接口地址
  OPENAI_MODEL: "gemini-3-pro-preview-11-2025",                             // 使用的模型
  // ...
};
```

### 4. 添加桌面小组件

1. 长按 iOS 桌面进入编辑模式
2. 点击左上角 **+**
3. 搜索 **Scriptable**
4. 选择 **Medium** 或 **Large** 尺寸
5. 添加后点击小组件进行配置
6. 在 Script 选项中选择 **WarmDress**
7. 完成！

---

## 📁 文件结构

```
iCloud Drive/
└── Scriptable/
    ├── WarmDress.js              ← 主脚本（复制到这里）
    └── WarmDress/
        ├── history.json          ← 自动生成：用户反馈历史
        └── cache.json            ← 自动生成：AI 建议缓存
```

> `history.json` 和 `cache.json` 会在首次运行时自动创建，无需手动操作。

---

## 🎮 使用方式

### 小组件展示（自动）
小组件会定期自动刷新，显示：
- 当前温度 + 天气状况
- 今日最高/最低温 + 体感温度
- AI 生成的穿衣建议
- 已记录的反馈条数

### 点击反馈（手动）
点击桌面小组件后：
1. 弹出输入框："宝宝今天感觉怎么样？"
2. 输入你的感受，如：`风大，腿有点冷`
3. 点击「记录下来」
4. AI 立即根据新反馈生成更新的建议
5. 下次小组件刷新时，建议会更贴合你的偏好

---

## ⚙️ 配置说明

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `MAX_HISTORY_RECORDS` | 10 | 最多保留的历史反馈条数 |
| `HISTORY_IN_PROMPT` | 5 | 每次注入 AI Prompt 的历史条数 |
| `CACHE_DURATION_MS` | 3600000 (1小时) | AI 建议缓存有效期 |
| `CACHE_TEMP_DIFF_THRESHOLD` | 3 | 温差超过此值(°C)强制刷新缓存 |
| `OPENAI_MODEL` | `gpt-4o-mini` | 使用的 OpenAI 模型 |

---

## 🎨 主题色方案

| 天气 | 背景色 | 风格 |
|------|--------|------|
| ☀️ 晴天 | 淡橙色 `#FFE4B5` | 温暖活力 |
| ⛅ 多云 | 米白色 `#F5F5DC` | 柔和自然 |
| 🌧️ 雨天 | 灰蓝色 `#B0C4DE` | 沉静安心 |
| ❄️ 雪天 | 冰蓝色 `#E0F0FF` | 清冷纯净 |
| 🥶 寒冷(<5°C) | 深蓝色 `#2C3E6B` | 温馨提醒 |

---

## 🔧 常见问题

**Q: 小组件显示"天气获取失败"？**  
A: 检查和风天气 API Key 是否正确，以及网络连接是否正常。脚本会自动降级使用模拟数据。

**Q: AI 建议没有更新？**  
A: 由于 iOS 限制，小组件刷新频率不固定（通常15分钟~1小时）。点击小组件可以立即触发更新。

**Q: 如何清除所有历史记录？**  
A: 在 iCloud Drive → Scriptable → WarmDress 文件夹中删除 `history.json` 即可。

**Q: 可以换用其他 AI 模型吗？**  
A: 可以，修改 `CONFIG.OPENAI_MODEL` 为你想要的模型名称，如 `gpt-4o`。

---

## 📝 数据格式参考

### history.json
```json
{
  "records": [
    {
      "date": "2024/3/25",
      "timestamp": 1711340400000,
      "temp": "15°C",
      "feelsLike": "12°C",
      "windScale": "3级",
      "condition": "多云",
      "feedback": "风好大，穿短裙冻感冒了"
    }
  ]
}
```

### cache.json
```json
{
  "timestamp": 1711340400000,
  "weatherSnapshot": {
    "temp": 15,
    "condition": "多云"
  },
  "advice": "宝贝，今天15度但风有点大，建议穿一条厚实的长裤配上毛衣，外面套件风衣，既好看又暖和 🧥"
}
```

---

*Made with 💕 · 愿你每天都穿得刚刚好*
