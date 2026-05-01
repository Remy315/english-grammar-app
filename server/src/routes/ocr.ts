/**
 * OCR Route
 * Handles image upload and text extraction using Tesseract.js
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { createWorker } from 'tesseract.js';
import path from 'path';
import fs from 'fs';
import os from 'os';

const router = Router();

// Configure multer for memory storage (files stay in memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，请上传 JPG、PNG 或 WebP 图片'));
    }
  },
});

interface OCRRequest extends Request {
  file?: Express.Multer.File;
}

/**
 * POST /api/v1/ocr/extract
 * Extract text from uploaded image
 */
router.post('/extract', upload.single('image'), async (req: OCRRequest, res: Response) => {
  let worker = null;
  let tempFilePath = '';

  try {
    // Validate file
    if (!req.file) {
      return res.status(400).json({
        error: '请上传图片',
        message: '未检测到图片文件',
      });
    }

    console.log('🔍 OCR request received:', {
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });

    // Create temp file for tesseract
    const tempDir = os.tmpdir();
    const fileExt = req.file.originalname?.split('.').pop() || 'png';
    tempFilePath = path.join(tempDir, `ocr_${Date.now()}.${fileExt}`);
    
    // Write buffer to temp file
    fs.writeFileSync(tempFilePath, req.file.buffer);

    // Detect language (default to English + Chinese)
    const lang = req.body.lang || 'eng+chi_sim';

    console.log('🔍 Starting OCR with language:', lang);

    // Create Tesseract worker
    worker = await createWorker(lang, 1, {
      logger: (m: any) => {
        if (m.status === 'recognizing text') {
          console.log(`🔍 OCR Progress: ${Math.round(m.progress * 100)}%`);
        }
      },
    });

    // Recognize text
    const { data } = await worker.recognize(tempFilePath);

    console.log('✅ OCR completed, text length:', data.text.length);

    // Clean up temp file
    try {
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    } catch (cleanupError) {
      console.warn('Warning: Failed to clean up temp file:', cleanupError);
    }

    // Send response
    return res.status(200).json({
      success: true,
      text: data.text.trim(),
      confidence: data.confidence,
      language: lang,
      timestamp: new Date().toISOString(),
    });

  } catch (error: any) {
    console.error('❌ OCR Error:', error);

    // Clean up temp file on error
    try {
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    } catch (cleanupError) {
      // Ignore cleanup errors
    }

    return res.status(500).json({
      error: 'OCR识别失败',
      message: error.message || '请重试或检查图片质量',
      success: false,
    });
  } finally {
    // Always terminate worker
    if (worker) {
      try {
        await worker.terminate();
      } catch (terminateError) {
        console.warn('Warning: Failed to terminate worker:', terminateError);
      }
    }
  }
});

/**
 * GET /api/v1/ocr/supported-languages
 * Get list of supported OCR languages
 */
router.get('/supported-languages', (req: Request, res: Response) => {
  const languages = [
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
  ];

  res.status(200).json({
    languages,
    combinations: [
      { code: 'eng+chi_sim', name: '英文+简体中文' },
      { code: 'eng+jpn', name: '英文+日文' },
      { code: 'eng+kor', name: '英文+韩文' },
    ],
  });
});

export default router;
