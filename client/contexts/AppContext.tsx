/**
 * GrammarFloat App Context
 * Manages global app state including floating window UI and clipboard monitoring
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus, Animated, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { getHistory as fetchHistoryFromAPI, addHistory as addHistoryToAPI } from '@/utils/api';

interface HistoryItem {
  id: string;
  type: 'grammar' | 'translate';
  original: string;
  result: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

interface AppContextType {
  // Floating window state
  isPanelExpanded: boolean;
  setPanelExpanded: (expanded: boolean) => void;
  
  // Clipboard state
  hasClipboardContent: boolean;
  clipboardText: string;
  checkClipboard: () => Promise<void>;
  
  // History
  history: HistoryItem[];
  addToHistory: (item: Omit<HistoryItem, 'id' | 'timestamp'>) => void;
  clearHistory: () => void;
  
  // User settings
  defaultMode: 'auto' | 'learn';
  setDefaultMode: (mode: 'auto' | 'learn') => void;
  
  // User info (simplified auth)
  userName: string;
  setUserName: (name: string) => void;
  isLoggedIn: boolean;
  
  // Device ID for history
  deviceId: string;
  
  // Toast/feedback
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Generate or retrieve persistent device ID
async function getOrCreateDeviceId(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem('@grammarfloat_device_id');
    if (stored) {
      return stored;
    }
    // Generate a simple device ID
    const id = 'user_' + Math.random().toString(36).substring(2, 15);
    await AsyncStorage.setItem('@grammarfloat_device_id', id);
    return id;
  } catch {
    return 'anonymous_' + Date.now();
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isPanelExpanded, setPanelExpanded] = useState(false);
  const [hasClipboardContent, setHasClipboardContent] = useState(false);
  const [clipboardText, setClipboardText] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [defaultMode, setDefaultMode] = useState<'auto' | 'learn'>('auto');
  const [deviceId, setDeviceId] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<{ message: string; type: string } | null>(null);
  const [userName, setUserNameState] = useState<string>('');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  
  const lastClipboardContent = useRef<string>('');
  const clipboardTextRef = useRef<string>('');
  const hasClipboardRef = useRef<boolean>(false);

  // Initialize device ID and load history
  useEffect(() => {
    const init = async () => {
      const id = await getOrCreateDeviceId();
      setDeviceId(id);
      
      // 优先从后端API加载历史记录
      try {
        const apiHistory = await fetchHistoryFromAPI(id, 50, 0);
        if (apiHistory && apiHistory.records && apiHistory.records.length > 0) {
          // 转换API返回的格式为本地格式
          // 兼容 snake_case (created_at) 和 camelCase (createdAt)
          // 同时处理 UNIX 秒级时间戳 → ISO 字符串
          const formattedHistory = apiHistory.records.map((record: any) => {
            const rawTimestamp = record.createdAt || record.created_at;
            const timestamp = rawTimestamp
              ? typeof rawTimestamp === 'number'
                ? new Date(rawTimestamp * 1000).toISOString()
                : rawTimestamp
              : new Date().toISOString();
            return {
              id: record.id,
              type: record.type,
              original: record.original,
              result: record.result,
              timestamp,
              metadata: record.metadata,
            };
          });
          setHistory(formattedHistory);
          // 同步到本地存储作为备份
          await AsyncStorage.setItem('@grammarfloat_history', JSON.stringify(formattedHistory));
        } else {
          // 后端无数据，从本地存储加载
          const stored = await AsyncStorage.getItem('@grammarfloat_history');
          if (stored) {
            setHistory(JSON.parse(stored));
          }
        }
      } catch (e) {
        console.warn('Failed to load history from API, using local storage:', e);
        // API失败，从本地存储加载
        try {
          const stored = await AsyncStorage.getItem('@grammarfloat_history');
          if (stored) {
            setHistory(JSON.parse(stored));
          }
        } catch (e2) {
          console.error('Failed to load history from storage:', e2);
        }
      }
      
      // Load default mode
      try {
        const mode = await AsyncStorage.getItem('@grammarfloat_default_mode');
        if (mode === 'learn' || mode === 'auto') {
          setDefaultMode(mode);
        }
      } catch (e) {
        console.error('Failed to load default mode:', e);
      }
      
      // Load user name
      try {
        const name = await AsyncStorage.getItem('@grammarfloat_username');
        if (name) {
          setUserNameState(name);
          setIsLoggedIn(true);
        }
      } catch (e) {
        console.error('Failed to load user name:', e);
      }
    };
    init();
  }, []);

  // Check clipboard periodically
  const checkClipboardInternal = useCallback(async () => {
    try {
      const content = await Clipboard.getStringAsync();
      if (content && content.trim() !== lastClipboardContent.current) {
        lastClipboardContent.current = content;
        clipboardTextRef.current = content;
        hasClipboardRef.current = content.length > 0;
        
        // Vibrate to indicate new content
        if (content.length > 0) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    } catch (e) {
      console.error('Clipboard check error:', e);
    }
  }, []);

  // Sync clipboard state (called when interval triggers)
  const syncClipboardState = useCallback(() => {
    setClipboardText(clipboardTextRef.current);
    setHasClipboardContent(hasClipboardRef.current);
  }, []);

  // Optimized clipboard monitoring using AppState
  useEffect(() => {
    // Only monitor when panel is expanded
    if (!isPanelExpanded) return;
    
    // Check clipboard immediately when panel opens
    checkClipboardInternal();
    syncClipboardState();
    
    // Listen for app state changes (front/background)
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      // Only check when app comes to foreground
      if (nextAppState === 'active') {
        checkClipboardInternal();
        syncClipboardState();
      }
    });
    
    return () => {
      subscription.remove();
    };
  }, [isPanelExpanded, checkClipboardInternal, syncClipboardState]);

  // Add item to history
  const addToHistory = useCallback(async (item: Omit<HistoryItem, 'id' | 'timestamp'>) => {
    const newItem: HistoryItem = {
      ...item,
      id: Date.now().toString(),
      timestamp: new Date().toISOString()
    };
    
    // 先更新本地状态
    setHistory(prev => {
      const updated = [newItem, ...prev].slice(0, 50); // Keep last 50
      // Persist to storage
      AsyncStorage.setItem('@grammarfloat_history', JSON.stringify(updated)).catch(console.error);
      return updated;
    });

    // 同步到后端API
    try {
      await addHistoryToAPI(deviceId, item.type, item.original, item.result, item.metadata);
      console.log('✅ History saved to backend');
    } catch (e) {
      console.warn('⚠️ Failed to save history to backend:', e);
      // 失败不影响用户体验，数据已保存在本地
    }
  }, [deviceId]);

  // Clear history
  const clearHistory = useCallback(async () => {
    setHistory([]);
    AsyncStorage.removeItem('@grammarfloat_history').catch(console.error);
    
    // 同时清除后端数据
    try {
      const { clearAllHistory } = await import('@/utils/api');
      await clearAllHistory(deviceId);
      console.log('✅ History cleared from backend');
    } catch (e) {
      console.warn('⚠️ Failed to clear history from backend:', e);
    }
  }, [deviceId]);

  // Update user name (simplified auth)
  const setUserName = useCallback((name: string) => {
    setUserNameState(name);
    setIsLoggedIn(name.trim().length > 0);
    if (name.trim()) {
      AsyncStorage.setItem('@grammarfloat_username', name.trim()).catch(console.error);
    } else {
      AsyncStorage.removeItem('@grammarfloat_username').catch(console.error);
      setIsLoggedIn(false);
    }
  }, []);

  // Update default mode
  const updateDefaultMode = useCallback((mode: 'auto' | 'learn') => {
    setDefaultMode(mode);
    AsyncStorage.setItem('@grammarfloat_default_mode', mode).catch(console.error);
  }, []);

  // Show toast
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isPanelExpanded,
        setPanelExpanded,
        hasClipboardContent,
        clipboardText,
        checkClipboard: checkClipboardInternal,
        history,
        addToHistory,
        clearHistory,
        defaultMode,
        setDefaultMode: updateDefaultMode,
        userName,
        setUserName,
        isLoggedIn,
        deviceId,
        showToast,
      }}
    >
      {children}
      {/* Toast notification */}
      {toastMessage && (
        <ToastMessage message={toastMessage.message} type={toastMessage.type} />
      )}
    </AppContext.Provider>
  );
}

// Toast component
function ToastMessage({ message, type }: { message: string; type: string }) {
  const backgroundColor = type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : '#6366F1';
  
  return (
    <Animated.View
      style={{
        position: 'absolute',
        bottom: 100,
        left: 20,
        right: 20,
        backgroundColor,
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 12,
        zIndex: 9999,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
      }}
    >
      <Text style={{ color: '#fff', fontSize: 14, fontWeight: '500', textAlign: 'center' }}>
        {message}
      </Text>
    </Animated.View>
  );
}


export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}

export { AppContext };
