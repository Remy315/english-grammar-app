/**
 * API Service for GrammarFloat
 * Handles all backend API calls
 */

import { Platform } from 'react-native';
import { getCachedResult, cacheResult, isOffline } from './offlineCache';

const getApiBaseUrl = (): string => {
  // 1. 优先使用环境变量
  const envUrl = process.env.EXPO_PUBLIC_BACKEND_BASE_URL;
  if (envUrl) return envUrl;
  
  // 2. 开发环境下根据平台自动选择
  if (__DEV__) {
    if (Platform.OS === 'web') {
      return 'http://localhost:9091';
    }
    // 真实设备需要通过局域网 IP 访问
    console.warn(
      '⚠️ 在真实设备上需要配置局域网 IP！\n' +
      '请在 client/.env 中设置 EXPO_PUBLIC_BACKEND_BASE_URL=http://你的IP:9091'
    );
    return 'http://localhost:9091';
  }
  
  // 3. 生产环境必须配置环境变量
  throw new Error(
    '❌ 请配置 EXPO_PUBLIC_BACKEND_BASE_URL 环境变量。\n' +
    '开发环境示例：expo start EXPO_PUBLIC_BACKEND_BASE_URL=http://localhost:9091\n' +
    '生产环境：在 app.config.ts 或 eas.json 中配置'
  );
};

const API_BASE_URL = getApiBaseUrl();

interface GrammarMatch {
  original: string;
  replacement: string;
  index: number;
  length: number;
  type: string;
  message: string;
  context: string;
}

interface GrammarCheckResponse {
  original: string;
  corrected: string;
  matches: GrammarMatch[];
  matchCount: number;
  usedAPI?: boolean;
  timestamp: string;
}

interface VerifyResponse {
  isCorrect: boolean;
  score: number;
  feedback: string;
  suggestions: string[];
  correctAnswer?: string;
}

interface TranslateResponse {
  original: string;
  translated: string;
  sourceLang: 'en' | 'zh';
  targetLang: 'en' | 'zh';
  provider?: string;
  timestamp: string;
}

interface HistoryRecord {
  id: string;
  type: 'grammar' | 'translate';
  original: string;
  result: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  /** 后端实际返回的 snake_case 字段（UNIX 秒级时间戳） */
  created_at?: number;
}

interface HistoryListResponse {
  records: HistoryRecord[];
  total: number;
  limit: number;
  offset: number;
}

// Grammar Check API (with offline cache support)
export async function checkGrammar(text: string): Promise<GrammarCheckResponse> {
  // Try cache first
  const cached = await getCachedResult(text, 'grammar');
  if (cached) {
    console.log('📦 Using cached grammar check result');
    return cached.output;
  }

  // Check if offline
  const offline = await isOffline();
  if (offline) {
    throw new Error('离线模式：无法连接到服务器，且缓存中没有该内容');
  }

  // Make API call
  const response = await fetch(`${API_BASE_URL}/api/v1/grammar/check`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error(`Grammar check failed: ${response.status}`);
  }

  const result = await response.json();
  
  // Cache the result
  await cacheResult(text, result, 'grammar');
  
  return result;
}

// Verify Answer API (for learning mode)
export async function verifyAnswer(
  original: string,
  userAnswer: string,
  correctAnswer: string,
  alternatives?: string[]
): Promise<VerifyResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/grammar/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      original,
      userAnswer,
      correctAnswer,
      alternatives,
    }),
  });

  if (!response.ok) {
    throw new Error(`Verify failed: ${response.status}`);
  }

  return response.json();
}

// Translation API (with offline cache support)
export async function translate(
  text: string,
  targetLang?: string
): Promise<any> {
  // Try cache first
  const cached = await getCachedResult(text, 'translate', { targetLang });
  if (cached) {
    console.log('📦 Using cached translation result');
    return cached.output;
  }

  // Check if offline
  const offline = await isOffline();
  if (offline) {
    throw new Error('离线模式：无法连接到服务器，且缓存中没有该内容');
  }

  // Make API call
  const response = await fetch(`${API_BASE_URL}/api/v1/translate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, targetLang }),
  });

  if (!response.ok) {
    throw new Error(`Translation failed: ${response.status}`);
  }

  const result = await response.json();
  
  // Cache the result
  await cacheResult(text, result, 'translate', { targetLang });
  
  return result;
}

/**
 * Language Detection (client-side only)
 * 服务器端未实现 translate/detect 端点，改由客户端检测
 */
export function detectLanguage(text: string): { language: 'en' | 'zh' } {
  const chineseRegex = /[\u4e00-\u9fff]/;
  const chineseChars = (text.match(chineseRegex) || []).length;
  return { language: chineseChars > text.length * 0.3 ? 'zh' : 'en' };
}

// History APIs
export async function addHistory(
  userId: string,
  type: 'grammar' | 'translate',
  original: string,
  result: string,
  metadata?: Record<string, unknown>
): Promise<{ success: boolean; record: HistoryRecord }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/history/add`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId, type, original, result, metadata }),
  });

  if (!response.ok) {
    throw new Error(`Add history failed: ${response.status}`);
  }

  return response.json();
}

export async function getHistory(
  userId: string,
  limit = 20,
  offset = 0
): Promise<HistoryListResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/history/${userId}?limit=${limit}&offset=${offset}`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Get history failed: ${response.status}`);
  }

  return response.json();
}

export async function deleteHistoryRecord(
  userId: string,
  recordId: string
): Promise<{ success: boolean }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/history/${userId}/${recordId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Delete history failed: ${response.status}`);
  }

  return response.json();
}

export async function clearAllHistory(userId: string): Promise<{ success: boolean }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/history/${userId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Clear history failed: ${response.status}`);
  }

  return response.json();
}

// OCR API - Extract text from image
export async function extractTextFromImage(
  imageFile: Blob,
  language: string = 'eng+chi_sim'
): Promise<{ success: boolean; text: string; confidence: number; language: string }> {
  const formData = new FormData();
  formData.append('image', imageFile, 'ocr_image.jpg');
  formData.append('lang', language);

  const response = await fetch(`${API_BASE_URL}/api/v1/ocr/extract`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `OCR failed: ${response.status}`);
  }

  return response.json();
}

// Get supported OCR languages
export async function getOCRSupportedLanguages(): Promise<{
  languages: Array<{ code: string; name: string }>;
  combinations: Array<{ code: string; name: string }>;
}> {
  const response = await fetch(`${API_BASE_URL}/api/v1/ocr/supported-languages`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Get OCR languages failed: ${response.status}`);
  }

  return response.json();
}
