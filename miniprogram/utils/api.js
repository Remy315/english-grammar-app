/**
 * GrammarFloat 微信小程序 API 封装
 * 云开发版本 - 使用云函数调用（无需后端服务器！）
 * 优化版：增加重试机制和更好的错误处理
 */

const app = getApp()

// ==================== 配置常量 ====================

// 客户端重试配置
const MAX_CLIENT_RETRIES = 2 // 客户端最多重试2次
const RETRY_DELAY = 1000 // 重试间隔 1秒

// ==================== 工具函数 ====================

/**
 * 延迟函数
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// ==================== 云函数调用封装 ====================

/**
 * 通用云函数调用封装（带重试机制）
 */
async function callCloudFunction(name, data = {}, options = {}) {
  let lastError = null
  const timeout = options.timeout || 10000 // 默认10秒超时

  for (let attempt = 0; attempt <= MAX_CLIENT_RETRIES; attempt++) {
    try {
      const result = await callOnce(name, data, timeout)
      return result
    } catch (error) {
      lastError = error
      console.warn(`[${name}] attempt ${attempt + 1}/${MAX_CLIENT_RETRIES + 1} failed:`, error.message)

      // 如果不是网络相关错误，不重试
      if (!isRetryableError(error)) {
        throw error
      }

      // 如果还有重试机会，等待后重试
      if (attempt < MAX_CLIENT_RETRIES) {
        console.log(`[${name}] retrying in ${RETRY_DELAY}ms...`)
        await delay(RETRY_DELAY)
      }
    }
  }

  throw lastError
}

/**
 * 判断是否是可重试的错误
 */
function isRetryableError(error) {
  const message = error.message || ''
  return message.includes('timeout') ||
         message.includes('网络') ||
         message.includes('连接失败') ||
         message.includes('fail') ||
         message.includes('超时') ||
         message.includes('FunctionNotFound') ||
         message.includes('not found')
}

/**
 * 单次调用云函数（简化版，直接使用 wx.cloud.callFunction）
 */
function callOnce(name, data, timeout) {
  return new Promise((resolve, reject) => {
    // 超时定时器（微信原生 callFunction 本身有超时，这里作为兜底）
    let timeoutId = null
    if (timeout > 0) {
      timeoutId = setTimeout(() => {
        reject(new Error(`请求超时 (${timeout/1000}s)，网络可能不稳定，正在重试...`))
      }, timeout)
    }

    wx.cloud.callFunction({
      name,
      data,
      success: (res) => {
        if (timeoutId) clearTimeout(timeoutId)

        const result = res.result
        if (result && result.error) {
          reject(new Error(result.message || result.error))
        } else {
          resolve(result)
        }
      },
      fail: (err) => {
        if (timeoutId) clearTimeout(timeoutId)
        console.error(`Cloud function [${name}] error:`, err)

        let errorMessage = '云函数调用失败'
        const errMsg = err.errMsg || ''
        console.warn(`[${name}] raw errMsg:`, errMsg)

        if (errMsg.includes('timeout')) {
          errorMessage = `请求超时：${errMsg}`
        } else if (errMsg.includes('FunctionNotFound') || errMsg.includes('not found') || errMsg.includes('not exist')) {
          errorMessage = `云函数 [${name}] 未部署，请右键上传部署`
        } else if (errMsg.includes('-504003') || errMsg.includes('TIME_LIMIT_EXCEEDED')) {
          errorMessage = `云函数执行超时（需重新部署 config.json）: ${errMsg}`
        } else if (errMsg.includes('unauthorized') || errMsg.includes('-501000') || errMsg.includes('-501001')) {
          errorMessage = `未授权/环境异常，请检查云开发环境是否开通: ${errMsg}`
        } else if (errMsg.includes('permission')) {
          errorMessage = `权限不足: ${errMsg}`
        } else {
          // 显示完整原始错误，不再笼统提示
          errorMessage = `调用失败 (${errMsg})\n\n常见排查:\n1. 微信开发者工具是否已登录?\n2. 云开发控制台环境是否存在?\n3. 右键云函数 → 上传并部署?`
        }

        reject(new Error(errorMessage))
      },
    })
  })
}

/**
 * 检测网络状态并提示
 */
function checkNetworkAndWarn() {
  return new Promise((resolve) => {
    wx.getNetworkType({
      success: (res) => {
        if (res.networkType === 'none') {
          wx.showToast({ title: '网络连接已断开', icon: 'none' })
          resolve(false)
        } else {
          resolve(true)
        }
      },
      fail: () => resolve(true),
    })
  })
}

// ==================== API Methods ====================

/**
 * 语法检查
 * @param {string} text - 待检查文本
 * @returns {Promise<object>} { original, corrected, matches, matchCount }
 */
function checkGrammar(text) {
  if (!text || !text.trim()) {
    return Promise.reject(new Error('请输入要检查的文本'))
  }
  if (text.length > 5000) {
    return Promise.reject(new Error('文本长度不能超过5000个字符'))
  }

  wx.showNavigationBarLoading()
  return callCloudFunction('grammar', {
    action: 'check',
    text,
  }, { timeout: 15000 }).finally(() => {
    wx.hideNavigationBarLoading()
  })
}

/**
 * 验证答案
 * @param {object} params - { userAnswer, correctAnswer, alternatives }
 * @returns {Promise<object>} { isCorrect, score, feedback, suggestions }
 */
function verifyAnswer(params) {
  if (!params.userAnswer || !params.correctAnswer) {
    return Promise.reject(new Error('答案不能为空'))
  }

  return callCloudFunction('grammar', {
    action: 'verify',
    ...params,
  })
}

/**
 * 翻译
 * @param {string} text - 待翻译文本
 * @param {string} [targetLang] - 目标语言 (en/zh)
 * @returns {Promise<object>} { original, translated, sourceLang, targetLang }
 */
function translate(text, targetLang) {
  if (!text || !text.trim()) {
    return Promise.reject(new Error('请输入要翻译的文本'))
  }
  if (text.length > 5000) {
    return Promise.reject(new Error('文本长度不能超过5000个字符'))
  }

  wx.showNavigationBarLoading()
  return callCloudFunction('translate', {
    text,
    targetLang,
  }, { timeout: 15000 }).finally(() => {
    wx.hideNavigationBarLoading()
  })
}

/**
 * 语言检测（客户端检测，无需后端接口）
 * @param {string} text - 待检测文本
 * @returns {Promise<object>} { language }
 */
function detectLanguage(text) {
  const chineseRegex = /[\u4e00-\u9fff]/
  const chineseChars = (text.match(chineseRegex) || []).length
  const language = chineseChars > text.length * 0.3 ? 'zh' : 'en'
  return Promise.resolve({ language })
}

/**
 * 添加历史记录
 * @param {object} params - { type, original, result, metadata }
 * @returns {Promise<object>} { success, record }
 */
function addHistory(params) {
  return callCloudFunction('history', {
    action: 'add',
    type: params.type,
    original: params.original,
    result: params.result,
    metadata: params.metadata || {},
  })
}

/**
 * 获取历史记录
 * @param {number} [limit=20] - 每页数量
 * @param {number} [offset=0] - 偏移量
 * @returns {Promise<object>} { records, total, limit, offset }
 */
function getHistory(limit = 20, offset = 0) {
  return callCloudFunction('history', {
    action: 'get',
    limit,
    offset,
  })
}

/**
 * 删除单条历史记录
 * @param {string} recordId - 记录ID
 * @returns {Promise<object>} { success }
 */
function deleteHistoryRecord(recordId) {
  return callCloudFunction('history', {
    action: 'delete',
    recordId,
  })
}

/**
 * 清空所有历史记录
 * @returns {Promise<object>} { success }
 */
function clearAllHistory() {
  return callCloudFunction('history', {
    action: 'clear',
  })
}

/**
 * OCR文字识别
 * @param {string} tempFilePath - 图片临时路径（小程序本地临时文件）
 * @param {string} [language] - 识别语言
 * @returns {Promise<object>} { success, text, confidence }
 */
async function extractTextFromImage(tempFilePath, language = 'eng+chi_sim') {
  wx.showNavigationBarLoading()

  try {
    // 第一步：上传图片到云存储
    const uploadResult = await new Promise((resolve, reject) => {
      wx.cloud.uploadFile({
        cloudPath: `ocr/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.png`,
        filePath: tempFilePath,
        success: (res) => resolve(res),
        fail: (err) => reject(err),
      })
    })

    console.log('File uploaded to cloud storage:', uploadResult.fileID)

    // 第二步：调用 OCR 云函数识别文字
    const ocrResult = await callCloudFunction('ocr', {
      action: 'extract',
      fileID: uploadResult.fileID,
      lang: language,
    }, { timeout: 30000 })

    // 第三步：可选 - 删除云存储中的临时文件（节省空间）
    // 如果你希望保留图片用于后续分析，可以注释掉下面这段代码
    try {
      await wx.cloud.deleteFile({
        fileList: [uploadResult.fileID],
      })
      console.log('Temp file deleted from cloud storage')
    } catch (deleteError) {
      console.warn('Failed to delete temp file:', deleteError)
      // 不影响主流程
    }

    return ocrResult

  } catch (error) {
    throw error
  } finally {
    wx.hideNavigationBarLoading()
  }
}

/**
 * 获取支持的OCR语言
 * @returns {Promise<object>} { languages, combinations }
 */
function getOCRSupportedLanguages() {
  return callCloudFunction('ocr', {
    action: 'getSupportedLanguages',
  })
}

/**
 * 健康检查（云开发版本：直接调用云函数测试连通性）
 * @returns {Promise<object>} { status, timestamp }
 */
async function healthCheck() {
  try {
    // 尝试调用一个简单的操作来验证云函数可用性
    const result = await callCloudFunction('history', {
      action: 'get',
      limit: 1,
      offset: 0,
    })
    
    return {
      status: 'ok',
      service: 'cloud-development',
      timestamp: new Date().toISOString(),
      message: '云服务运行正常',
    }
  } catch (error) {
    return {
      status: 'error',
      service: 'cloud-development',
      timestamp: new Date().toISOString(),
      message: error.message || '云服务不可用',
    }
  }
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
}
