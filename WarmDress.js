// ============================================================
//  🧥 暖暖穿衣 (WarmDress) v1.0
//  平台: iOS Scriptable App
//  作者: WarmDress Team
// ============================================================

// ============================================================
//  Layer 0: 配置层 (Config)
// ============================================================
const CONFIG = {
  // --- API Keys ---
  OPENAI_API_KEY: "sk-uf77EEuQOtpVW0dlE8AWcp73zCkEGRaxRlrJSxJRBiTBq97S",
  WEATHER_API_KEY: "YOUR_HEFENG_WEATHER_KEY_HERE",

  // --- 天气 API ---
  WEATHER_BASE_URL: "https://devapi.qweather.com/v7",

  // --- OpenAI 兼容 API（第三方）---
  OPENAI_BASE_URL: "https://hk.n1n.ai/v1/chat/completions",
  OPENAI_MODEL: "gemini-3-pro-preview-11-2025",

  // --- 记忆系统 ---
  MAX_HISTORY_RECORDS: 10,   // 最多保留历史条数
  HISTORY_IN_PROMPT: 5,      // 注入 Prompt 的历史条数

  // --- 缓存策略 ---
  CACHE_DURATION_MS: 60 * 60 * 1000,  // 缓存有效期：1小时
  CACHE_TEMP_DIFF_THRESHOLD: 3,        // 温差超过3°C强制刷新

  // --- 文件路径 ---
  DIR_NAME: "WarmDress",
  HISTORY_FILE: "history.json",
  CACHE_FILE: "cache.json",
};

// ============================================================
//  Layer 1: 数据获取层 (Data Fetching)
// ============================================================

/**
 * 获取当前 GPS 位置
 * @returns {{ latitude: number, longitude: number }}
 */
async function getLocation() {
  try {
    Location.setAccuracyToKilometer();
    const loc = await Location.current();
    return {
      latitude: loc.latitude,
      longitude: loc.longitude,
    };
  } catch (e) {
    console.error("定位失败: " + e.message);
    // 降级：返回北京坐标
    return { latitude: 39.9042, longitude: 116.4074 };
  }
}

/**
 * 根据坐标获取天气数据（和风天气 API）
 * @param {{ latitude: number, longitude: number }} location
 * @returns {WeatherData}
 */
async function getWeather(location) {
  try {
    const { latitude, longitude } = location;
    const locationStr = `${longitude},${latitude}`;

    // 实时天气
    const nowUrl = `${CONFIG.WEATHER_BASE_URL}/weather/now?location=${locationStr}&key=${CONFIG.WEATHER_API_KEY}&lang=zh`;
    const nowReq = new Request(nowUrl);
    const nowData = await nowReq.loadJSON();

    // 逐日预报（获取最高/最低温）
    const dailyUrl = `${CONFIG.WEATHER_BASE_URL}/weather/3d?location=${locationStr}&key=${CONFIG.WEATHER_API_KEY}&lang=zh`;
    const dailyReq = new Request(dailyUrl);
    const dailyData = await dailyReq.loadJSON();

    if (nowData.code !== "200") {
      throw new Error("天气API返回错误: " + nowData.code);
    }

    const now = nowData.now;
    const today = dailyData.daily ? dailyData.daily[0] : null;

    return {
      temp: parseInt(now.temp),           // 实时温度 °C
      feelsLike: parseInt(now.feelsLike), // 体感温度 °C
      windScale: now.windScale,           // 风力等级
      windDir: now.windDir,               // 风向
      text: now.text,                     // 天气描述（晴、多云、小雨...）
      icon: now.icon,                     // 天气图标代码
      humidity: now.humidity,             // 湿度 %
      tempMax: today ? parseInt(today.tempMax) : null,  // 今日最高温
      tempMin: today ? parseInt(today.tempMin) : null,  // 今日最低温
      updateTime: now.obsTime,            // 数据更新时间
    };
  } catch (e) {
    console.error("天气获取失败: " + e.message);
    return getMockWeather();
  }
}

/**
 * 降级用的模拟天气数据
 */
function getMockWeather() {
  return {
    temp: 15,
    feelsLike: 12,
    windScale: "3",
    windDir: "北风",
    text: "多云",
    icon: "101",
    humidity: "60",
    tempMax: 18,
    tempMin: 9,
    updateTime: new Date().toISOString(),
  };
}

// ============================================================
//  Layer 2: 记忆存储层 (Memory System)
// ============================================================

/**
 * 获取 FileManager 实例及目录路径
 */
function getFileManager() {
  const fm = FileManager.iCloud();
  const baseDir = fm.documentsDirectory();
  const dir = fm.joinPath(baseDir, CONFIG.DIR_NAME);

  // 确保目录存在
  if (!fm.fileExists(dir)) {
    fm.createDirectory(dir, true);
  }

  return {
    fm,
    historyPath: fm.joinPath(dir, CONFIG.HISTORY_FILE),
    cachePath: fm.joinPath(dir, CONFIG.CACHE_FILE),
  };
}

/**
 * 读取历史反馈记录
 * @returns {HistoryRecord[]}
 */
function readHistory() {
  try {
    const { fm, historyPath } = getFileManager();

    if (!fm.fileExists(historyPath)) {
      return [];
    }

    const raw = fm.readString(historyPath);
    const data = JSON.parse(raw);
    return data.records || [];
  } catch (e) {
    console.error("读取历史失败: " + e.message);
    return [];
  }
}

/**
 * 保存用户反馈到历史记录
 * @param {string} feedback - 用户输入的反馈文字
 * @param {WeatherData} weather - 当时的天气数据
 */
function saveFeedback(feedback, weather) {
  try {
    const { fm, historyPath } = getFileManager();

    const records = readHistory();

    const newRecord = {
      date: new Date().toLocaleDateString("zh-CN"),
      timestamp: Date.now(),
      temp: `${weather.temp}°C`,
      feelsLike: `${weather.feelsLike}°C`,
      windScale: `${weather.windScale}级`,
      condition: weather.text,
      feedback: feedback.trim(),
    };

    // 插入最新记录到头部，保留最近 N 条
    records.unshift(newRecord);
    const trimmed = records.slice(0, CONFIG.MAX_HISTORY_RECORDS);

    fm.writeString(historyPath, JSON.stringify({ records: trimmed }, null, 2));
    console.log("反馈已保存: " + feedback);
  } catch (e) {
    console.error("保存反馈失败: " + e.message);
  }
}

/**
 * 读取 AI 建议缓存
 * @returns {CacheData | null}
 */
function readCache() {
  try {
    const { fm, cachePath } = getFileManager();

    if (!fm.fileExists(cachePath)) {
      return null;
    }

    const raw = fm.readString(cachePath);
    return JSON.parse(raw);
  } catch (e) {
    console.error("读取缓存失败: " + e.message);
    return null;
  }
}

/**
 * 保存 AI 建议到缓存
 * @param {string} advice - AI 生成的建议文字
 * @param {WeatherData} weather - 当时的天气快照
 */
function saveCache(advice, weather) {
  try {
    const { fm, cachePath } = getFileManager();

    const cacheData = {
      timestamp: Date.now(),
      weatherSnapshot: {
        temp: weather.temp,
        condition: weather.text,
      },
      advice: advice,
    };

    fm.writeString(cachePath, JSON.stringify(cacheData, null, 2));
  } catch (e) {
    console.error("保存缓存失败: " + e.message);
  }
}

/**
 * 清除 AI 建议缓存（反馈后强制刷新）
 */
function clearCache() {
  try {
    const { fm, cachePath } = getFileManager();
    if (fm.fileExists(cachePath)) {
      fm.remove(cachePath);
    }
  } catch (e) {
    console.error("清除缓存失败: " + e.message);
  }
}

/**
 * 判断缓存是否仍然有效
 * @param {CacheData} cache
 * @param {WeatherData} currentWeather
 * @returns {boolean}
 */
function isCacheValid(cache, currentWeather) {
  if (!cache) return false;

  // 检查时间有效期
  const age = Date.now() - cache.timestamp;
  if (age > CONFIG.CACHE_DURATION_MS) return false;

  // 检查温差是否超过阈值
  const tempDiff = Math.abs(cache.weatherSnapshot.temp - currentWeather.temp);
  if (tempDiff >= CONFIG.CACHE_TEMP_DIFF_THRESHOLD) return false;

  return true;
}

// ============================================================
//  Layer 3: AI 智能层 (AI Brain)
// ============================================================

/**
 * 构建发送给 OpenAI 的 Prompt
 * @param {WeatherData} weather
 * @param {HistoryRecord[]} history
 * @returns {{ system: string, user: string }}
 */
function buildPrompt(weather, history) {
  const systemPrompt = `你是一个温柔体贴的男友，专门根据天气和女友的身体感受给出穿衣建议。
建议要具体（包含上衣、下装、外套、配件等），语气要温柔甜蜜，像在跟心爱的人说话。
回复控制在80字以内，不要使用markdown格式，直接输出建议文字。`;

  let historyText = "";
  if (history.length > 0) {
    const recentHistory = history.slice(0, CONFIG.HISTORY_IN_PROMPT);
    historyText = "\n\n她最近的穿衣反馈：\n";
    recentHistory.forEach((record) => {
      historyText += `- ${record.date}，${record.temp}时（${record.condition}）：${record.feedback}\n`;
    });
    historyText += "\n请参考以上反馈，避免重复让她不舒服的穿搭。";
  }

  const userPrompt = `今天天气：${weather.text}，温度${weather.temp}°C，体感${weather.feelsLike}°C，${weather.windDir}${weather.windScale}级，湿度${weather.humidity}%。
今日最高${weather.tempMax}°C，最低${weather.tempMin}°C。${historyText}

请给出今天的穿衣建议。`;

  return { system: systemPrompt, user: userPrompt };
}

/**
 * 调用 OpenAI API 获取穿衣建议
 * @param {WeatherData} weather
 * @param {HistoryRecord[]} history
 * @returns {string} AI 生成的建议文字
 */
async function getAIAdvice(weather, history) {
  try {
    const { system, user } = buildPrompt(weather, history);

    const req = new Request(CONFIG.OPENAI_BASE_URL);
    req.method = "POST";
    req.headers = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${CONFIG.OPENAI_API_KEY}`,
    };
    req.body = JSON.stringify({
      model: CONFIG.OPENAI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: 200,
      temperature: 0.8,
    });

    const response = await req.loadJSON();

    if (response.error) {
      throw new Error(response.error.message);
    }

    const advice = response.choices[0].message.content.trim();
    return advice;
  } catch (e) {
    console.error("AI 请求失败: " + e.message);
    return getFallbackAdvice(weather);
  }
}

/**
 * AI 请求失败时的降级建议
 * @param {WeatherData} weather
 * @returns {string}
 */
function getFallbackAdvice(weather) {
  const temp = weather.temp;
  if (temp <= 5) {
    return "宝贝，今天好冷呀，一定要穿厚厚的羽绒服，围巾手套都带上，不许冻着自己哦 🧣";
  } else if (temp <= 12) {
    return "宝贝，今天有点凉，穿件毛衣加外套吧，下面穿条厚裤子，暖暖的出门 🧥";
  } else if (temp <= 20) {
    return "宝贝，今天温度刚好，穿件长袖加薄外套就好啦，舒舒服服的一天 😊";
  } else if (temp <= 28) {
    return "宝贝，今天挺暖和的，穿件短袖就好，记得防晒哦，不要晒黑了 ☀️";
  } else {
    return "宝贝，今天好热，穿清凉一点吧，记得多喝水，注意防暑哦 🌞";
  }
}

// ============================================================
//  Layer 4: UI 渲染层 (Widget UI)
// ============================================================

/**
 * 根据天气获取主题色方案
 * @param {WeatherData} weather
 * @returns {{ bg: Color, textPrimary: Color, textSecondary: Color }}
 */
function getTheme(weather) {
  const temp = weather.temp;
  const condition = weather.text;

  // 寒冷优先
  if (temp <= 5) {
    return {
      bg: new Color("#2C3E6B"),
      textPrimary: new Color("#FFFFFF"),
      textSecondary: new Color("#A8C0E8"),
      accent: new Color("#7EB8F7"),
    };
  }

  // 根据天气状况
  if (condition.includes("雪")) {
    return {
      bg: new Color("#E0F0FF"),
      textPrimary: new Color("#1A3A5C"),
      textSecondary: new Color("#4A7AAA"),
      accent: new Color("#2C7BE5"),
    };
  }

  if (condition.includes("雨")) {
    return {
      bg: new Color("#B0C4DE"),
      textPrimary: new Color("#1C3A5E"),
      textSecondary: new Color("#3A5A7E"),
      accent: new Color("#2C5F8A"),
    };
  }

  if (condition.includes("云") || condition.includes("阴")) {
    return {
      bg: new Color("#F5F5DC"),
      textPrimary: new Color("#4A4A4A"),
      textSecondary: new Color("#7A7A6A"),
      accent: new Color("#8A8A5A"),
    };
  }

  // 晴天（默认）
  return {
    bg: new Color("#FFE4B5"),
    textPrimary: new Color("#5C3D11"),
    textSecondary: new Color("#8B6914"),
    accent: new Color("#D4820A"),
  };
}

/**
 * 根据天气图标代码返回 emoji
 * @param {string} iconCode
 * @param {string} conditionText
 * @returns {string}
 */
function getWeatherEmoji(iconCode, conditionText) {
  const text = conditionText || "";
  if (text.includes("晴")) return "☀️";
  if (text.includes("多云")) return "⛅";
  if (text.includes("阴")) return "☁️";
  if (text.includes("小雨")) return "🌦️";
  if (text.includes("中雨") || text.includes("大雨")) return "🌧️";
  if (text.includes("暴雨")) return "⛈️";
  if (text.includes("雪")) return "❄️";
  if (text.includes("雾") || text.includes("霾")) return "🌫️";
  if (text.includes("风")) return "💨";
  return "🌤️";
}

/**
 * 构建 Widget UI
 * @param {WeatherData} weather
 * @param {string} advice
 * @param {number} historyCount
 * @returns {ListWidget}
 */
function createWidget(weather, advice, historyCount) {
  const widget = new ListWidget();
  const theme = getTheme(weather);

  // 背景色
  widget.backgroundColor = theme.bg;
  widget.setPadding(14, 16, 14, 16);

  // ── 顶部：天气信息区 ──────────────────────────────
  const topRow = widget.addStack();
  topRow.layoutHorizontally();
  topRow.centerAlignContent();

  // 天气 emoji + 温度
  const weatherEmoji = getWeatherEmoji(weather.icon, weather.text);
  const tempText = topRow.addText(`${weatherEmoji} ${weather.temp}°`);
  tempText.font = Font.boldSystemFont(32);
  tempText.textColor = theme.textPrimary;

  topRow.addSpacer();

  // 右侧：天气描述 + 最高/最低温
  const rightStack = topRow.addStack();
  rightStack.layoutVertically();
  rightStack.centerAlignContent();

  const conditionText = rightStack.addText(weather.text);
  conditionText.font = Font.mediumSystemFont(13);
  conditionText.textColor = theme.textSecondary;

  if (weather.tempMax !== null && weather.tempMin !== null) {
    const rangeText = rightStack.addText(`↑${weather.tempMax}° ↓${weather.tempMin}°`);
    rangeText.font = Font.systemFont(12);
    rangeText.textColor = theme.textSecondary;
  }

  const feelsText = rightStack.addText(`体感 ${weather.feelsLike}°`);
  feelsText.font = Font.systemFont(11);
  feelsText.textColor = theme.textSecondary;

  widget.addSpacer(8);

  // ── 分割线 ────────────────────────────────────────
  const divider = widget.addStack();
  divider.backgroundColor = new Color(theme.textSecondary.hex, 0.3);
  divider.size = new Size(0, 1);

  widget.addSpacer(8);

  // ── 中部：AI 穿衣建议区 ───────────────────────────
  const adviceText = widget.addText(advice);
  adviceText.font = Font.systemFont(13);
  adviceText.textColor = theme.textPrimary;
  adviceText.minimumScaleFactor = 0.7;

  widget.addSpacer();

  // ── 底部：状态栏 ──────────────────────────────────
  const bottomRow = widget.addStack();
  bottomRow.layoutHorizontally();
  bottomRow.centerAlignContent();

  const statusEmoji = historyCount > 0 ? "💕" : "👆";
  const statusMsg = historyCount > 0
    ? `已记录反馈 ${historyCount} 条，我越来越懂你了 ${statusEmoji}`
    : `点击告诉我你的感受 ${statusEmoji}`;

  const statusText = bottomRow.addText(statusMsg);
  statusText.font = Font.systemFont(10);
  statusText.textColor = theme.textSecondary;

  return widget;
}

// ============================================================
//  Layer 5: 交互控制层 (Interaction Controller)
// ============================================================

/**
 * 弹出反馈输入框
 * @returns {string | null} 用户输入的文字，取消则返回 null
 */
async function presentFeedbackInput() {
  const alert = new Alert();
  alert.title = "宝宝今天感觉怎么样？";
  alert.message = "告诉我你的穿衣感受，我会越来越懂你 💕";
  alert.addTextField("例如：风大，腿有点冷...");
  alert.addAction("记录下来 ✓");
  alert.addCancelAction("下次再说");

  const idx = await alert.present();

  if (idx === -1) {
    // 用户点击取消
    return null;
  }

  return alert.textFieldValue(0);
}

/**
 * 显示操作结果提示
 * @param {string} message
 */
async function showToast(message) {
  const alert = new Alert();
  alert.title = "暖暖穿衣";
  alert.message = message;
  alert.addAction("好的 💕");
  await alert.present();
}

// ============================================================
//  主入口 (Main Entry Point)
// ============================================================

async function main() {
  // Step 1: 获取位置和天气
  const location = await getLocation();
  const weather = await getWeather(location);

  // Step 2: 读取历史记录
  const history = readHistory();

  if (config.runsInWidget) {
    // ── 小组件渲染模式 ────────────────────────────────
    let advice;
    const cache = readCache();

    if (isCacheValid(cache, weather)) {
      // 使用缓存的 AI 建议
      advice = cache.advice;
      console.log("使用缓存建议");
    } else {
      // 重新请求 AI
      advice = await getAIAdvice(weather, history);
      saveCache(advice, weather);
      console.log("已更新 AI 建议");
    }

    const widget = createWidget(weather, advice, history.length);
    Script.setWidget(widget);

  } else {
    // ── 点击交互模式 ──────────────────────────────────
    const feedback = await presentFeedbackInput();

    if (feedback && feedback.trim().length > 0) {
      // 保存反馈
      saveFeedback(feedback, weather);

      // 清除旧缓存，强制下次刷新时重新生成建议
      clearCache();

      // 立即生成新建议（可选，给用户即时反馈）
      const updatedHistory = readHistory();
      const newAdvice = await getAIAdvice(weather, updatedHistory);
      saveCache(newAdvice, weather);

      await showToast(`已记录！\n\n新建议：${newAdvice}`);
    }

    // 在非 Widget 环境下预览小组件
    const previewAdvice = readCache()?.advice || getFallbackAdvice(weather);
    const widget = createWidget(weather, previewAdvice, history.length);
    widget.presentMedium();
  }

  Script.complete();
}

// 启动
await main();
