/**
 * GrammarFloat 微信小程序 API 封装
 * 对接后端 Express.js API
 */

const app = getApp();

/**
 * 通用请求封装
 */
function request(method, path, data = {}, options = {}) {
  const baseUrl = app.getApiBaseUrl();
  const userId = app.getUserId();
  const url = `${baseUrl}${path}`;

  return new Promise((resolve, reject) => {
    const requestTask = wx.request({
      url,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'X-User-Id': userId,
      },
      timeout: options.timeout || 10000,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else if (res.statusCode === 400) {
          reject(new Error(res.data.message || res.data.error || '请求参数错误'));
        } else if (res.statusCode === 429) {
          reject(new Error('请求过于频繁，请稍后再试'));
        } else if (res.statusCode === 503) {
          reject(new Error('服务暂时不可用，请稍后再试'));
        } else {
          reject(new Error(res.data.error || `请求失败 (${res.statusCode})`));
        }
      },
      fail: (err) => {
        if (err.errMsg && err.errMsg.includes('timeout')) {
          reject(new Error('请求超时，请检查网络连接'));
        } else if (err.errMsg && err.errMsg.includes('fail')) {
          reject(new Error('网络连接失败，请检查网络设置'));
        } else {
          reject(new Error(err.errMsg || '网络请求失败'));
        }
      },
      complete: () => {
        wx.hideNavigationBarLoading();
      },
    });

    // 如果指定了超时时间
    if (options.timeout) {
      setTimeout(() => {
        requestTask.abort();
        reject(new Error('请求超时'));
      }, options.timeout);
    }
  });
}

/**
 * 检测网络状态
 */
function checkNetworkAndWarn() {
  return new Promise((resolve) => {
    wx.getNetworkType({
      success: (res) => {
        if (res.networkType === 'none') {
          wx.showToast({ title: '网络连接已断开', icon: 'none' });
          resolve(false);
        } else {
          resolve(true);
        }
      },
      fail: () => resolve(true),
    });
  });
}

// ==================== API Methods ====================

/**
 * 语法检查 - POST /api/v1/grammar/check
 * @param {string} text - 待检查文本
 * @returns {Promise<object>} { original, corrected, matches, matchCount }
 */
function checkGrammar(text) {
  if (!text || !text.trim()) {
    return Promise.reject(new Error('请输入要检查的文本'));
  }
  if (text.length > 5000) {
    return Promise.reject(new Error('文本长度不能超过5000个字符'));
  }
  wx.showNavigationBarLoading();
  return request('POST', '/api/v1/grammar/check', { text }, { timeout: 15000 });
}

/**
 * 验证答案 - POST /api/v1/grammar/verify
 * @param {object} params - { original, userAnswer, correctAnswer, alternatives }
 * @returns {Promise<object>} { isCorrect, score, feedback, suggestions }
 */
function verifyAnswer(params) {
  if (!params.userAnswer || !params.correctAnswer) {
    return Promise.reject(new Error('答案不能为空'));
  }
  return request('POST', '/api/v1/grammar/verify', params);
}

/**
 * 翻译 - POST /api/v1/translate
 * @param {string} text - 待翻译文本
 * @param {string} [targetLang] - 目标语言 (en/zh)
 * @returns {Promise<object>} { original, translated, sourceLang, targetLang }
 */
function translate(text, targetLang) {
  if (!text || !text.trim()) {
    return Promise.reject(new Error('请输入要翻译的文本'));
  }
  if (text.length > 5000) {
    return Promise.reject(new Error('文本长度不能超过5000个字符'));
  }
  wx.showNavigationBarLoading();
  return request('POST', '/api/v1/translate', { text, targetLang }, { timeout: 15000 });
}

/**
 * 语言检测（客户端检测，无需后端接口）
 * @param {string} text - 待检测文本
 * @returns {Promise<object>} { language }
 */
function detectLanguage(text) {
  const chineseRegex = /[\u4e00-\u9fff]/;
  const chineseChars = (text.match(chineseRegex) || []).length;
  const language = chineseChars > text.length * 0.3 ? 'zh' : 'en';
  return Promise.resolve({ language });
}

/**
 * 添加历史记录 - POST /api/v1/history/add
 * @param {object} params - { type, original, result, metadata }
 * @returns {Promise<object>} { success, record }
 */
function addHistory(params) {
  const userId = app.getUserId();
  return request('POST', '/api/v1/history/add', {
    userId,
    type: params.type,
    original: params.original,
    result: params.result,
    metadata: params.metadata || {},
  });
}

/**
 * 获取历史记录 - GET /api/v1/history/:userId
 * @param {number} [limit=20] - 每页数量
 * @param {number} [offset=0] - 偏移量
 * @returns {Promise<object>} { records, total, limit, offset }
 */
function getHistory(limit = 20, offset = 0) {
  const userId = app.getUserId();
  return request('GET', `/api/v1/history/${userId}?limit=${limit}&offset=${offset}`);
}

/**
 * 删除单条历史记录 - DELETE /api/v1/history/:userId/:recordId
 * @param {string} recordId - 记录ID
 * @returns {Promise<object>} { success }
 */
function deleteHistoryRecord(recordId) {
  const userId = app.getUserId();
  return request('DELETE', `/api/v1/history/${userId}/${recordId}`);
}

/**
 * 清空所有历史记录 - DELETE /api/v1/history/:userId
 * @returns {Promise<object>} { success }
 */
function clearAllHistory() {
  const userId = app.getUserId();
  return request('DELETE', `/api/v1/history/${userId}`);
}

/**
 * OCR文字识别 - POST /api/v1/ocr/extract
 * @param {string} tempFilePath - 图片临时路径
 * @param {string} [language] - 识别语言
 * @returns {Promise<object>} { success, text, confidence }
 */
function extractTextFromImage(tempFilePath, language = 'eng+chi_sim') {
  const baseUrl = app.getApiBaseUrl();
  const userId = app.getUserId();
  const url = `${baseUrl}/api/v1/ocr/extract`;

  wx.showNavigationBarLoading();

  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url,
      filePath: tempFilePath,
      name: 'image',
      formData: {
        lang: language,
      },
      header: {
        'X-User-Id': userId,
      },
      timeout: 30000,
      success: (res) => {
        wx.hideNavigationBarLoading();
        try {
          const data = JSON.parse(res.data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error(data.message || data.error || 'OCR识别失败'));
          }
        } catch (e) {
          reject(new Error('服务器响应格式错误'));
        }
      },
      fail: (err) => {
        wx.hideNavigationBarLoading();
        reject(new Error(err.errMsg || 'OCR请求失败'));
      },
    });
  });
}

/**
 * 获取支持的OCR语言 - GET /api/v1/ocr/supported-languages
 * @returns {Promise<object>} { languages, combinations }
 */
function getOCRSupportedLanguages() {
  return request('GET', '/api/v1/ocr/supported-languages');
}

/**
 * 健康检查 - GET /api/v1/health
 * @returns {Promise<object>} { status, timestamp }
 */
function healthCheck() {
  return request('GET', '/api/v1/health');
}

module.exports = {
  checkGrammar,
  verifyAnswer,
  translate,
  detectLanguage,
  addHistory,
  getHistory,
  deleteHistoryRecord,
  clearAllHistory,
  extractTextFromImage,
  getOCRSupportedLanguages,
  healthCheck,
};
