// 云函数入口文件
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// ====== 云函数入口 ======

exports.main = async (event, context) => {
  const { action, fileID, lang } = event

  switch (action) {
    case 'extract':
      return await extractText(fileID, lang)
    
    case 'getSupportedLanguages':
      return getSupportedLanguages()
    
    default:
      return { error: '未知操作', supportedActions: ['extract', 'getSupportedLanguages'] }
  }
}

/**
 * OCR 文字识别
 * 从云存储文件 ID 获取图片并进行 OCR 识别
 */
async function extractText(fileID, lang = 'eng+chi_sim') {
  try {
    if (!fileID) {
      return { error: '请提供文件 ID' }
    }

    console.log('OCR request received, fileID:', fileID)
    console.log('Starting OCR with language:', lang)

    // 从云存储下载文件
    const res = await cloud.downloadFile({
      fileID: fileID,
    })

    const fileContent = res.fileContent

    if (!fileContent || fileContent.length === 0) {
      return { error: '文件内容为空' }
    }

    console.log('File downloaded successfully, size:', fileContent.length)

    // 使用 Tesseract.js 进行 OCR 识别
    // 注意：云函数环境中使用 Tesseract 需要特殊处理
    // 这里使用简化的实现，实际部署时可能需要调整

    let text = ''
    let confidence = 0

    try {
      // 动态导入 tesseract.js
      const Tesseract = await import('tesseract.js')
      
      // 创建 worker 并进行识别
      const worker = await Tesseract.default.createWorker(lang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`)
          }
        },
      })

      // 将 Buffer 转换为可用的格式
      // Tesseract.js 支持从 Buffer 直接识别
      const { data } = await worker.recognize(fileContent)

      text = data.text.trim()
      confidence = data.confidence

      console.log('OCR completed, text length:', text.length, 'confidence:', confidence)

      // 终止 worker
      await worker.terminate()

    } catch (tesseractError) {
      console.error('Tesseract error:', tesseractError)
      
      // 如果 Tesseract 不可用，返回提示信息
      return {
        success: false,
        error: 'OCR 服务暂时不可用',
        message: 'Tesseract.js 初始化失败',
        details: tesseractError.message,
      }
    }

    if (!text) {
      return {
        success: true,
        text: '',
        confidence: 0,
        language: lang,
        message: '未识别到文字内容，请检查图片质量',
        timestamp: new Date().toISOString(),
      }
    }

    return {
      success: true,
      text,
      confidence,
      language: lang,
      timestamp: new Date().toISOString(),
    }

  } catch (error) {
    console.error('OCR Error:', error)

    return {
      success: false,
      error: 'OCR识别失败',
      message: error.message || '请重试或检查图片质量',
      details: error.stack,
    }
  }
}

/**
 * 获取支持的 OCR 语言列表
 */
function getSupportedLanguages() {
  return {
    languages: [
      { code: 'eng', name: 'English' },
      { code: 'chi_sim', name: '简体中文' },
      { code: 'chi_tra', name: '繁体中文' },
      { code: 'jpn', name: 'Japanese' },
      { code: 'kor', name: 'Korean' },
      { code: 'fra', name: 'French' },
      { code: 'deu', name: 'German' },
      { code: 'spa', name: 'Spanish' },
      { code: 'ita', name: 'Italian' },
      { code: 'por', name: 'Portuguese' },
      { code: 'rus', name: 'Russian' },
      { code: 'ara', name: 'Arabic' },
    ],
    combinations: [
      { code: 'eng+chi_sim', name: '英文+简体中文' },
      { code: 'eng+jpn', name: '英文+日文' },
      { code: 'eng+kor', name: '英文+韩文' },
    ],
  }
}
