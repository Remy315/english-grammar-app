/**
 * Offline Cache Utility
 * Caches translation and grammar check results for offline use
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@grammarfloat_cache_';
const CACHE_METADATA_KEY = '@grammarfloat_cache_metadata';
const MAX_CACHE_SIZE = 100; // Maximum number of cached items

export interface CacheItem {
  key: string;
  input: string;
  output: any;
  type: 'translate' | 'grammar';
  timestamp: number;
  sourceLang?: string;
  targetLang?: string;
}

interface CacheMetadata {
  [key: string]: {
    timestamp: number;
    accessCount: number;
    lastAccessed: number;
  };
}

/**
 * Generate cache key from input text and parameters
 */
function generateCacheKey(
  text: string,
  type: 'translate' | 'grammar',
  params?: Record<string, any>
): string {
  const paramStr = params ? JSON.stringify(params) : '';
  const combined = `${type}:${text}:${paramStr}`;
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return `${CACHE_PREFIX}${Math.abs(hash)}`;
}

/**
 * Get cached item
 */
export async function getCachedResult(
  text: string,
  type: 'translate' | 'grammar',
  params?: Record<string, any>
): Promise<CacheItem | null> {
  try {
    const key = generateCacheKey(text, type, params);
    const cached = await AsyncStorage.getItem(key);
    
    if (cached) {
      const item: CacheItem = JSON.parse(cached);
      // Update access metadata
      await updateAccessMetadata(key);
      return item;
    }
    return null;
  } catch (error) {
    console.error('Cache read error:', error);
    return null;
  }
}

/**
 * Cache a result
 */
export async function cacheResult(
  text: string,
  output: any,
  type: 'translate' | 'grammar',
  params?: Record<string, any>
): Promise<void> {
  try {
    const key = generateCacheKey(text, type, params);
    const item: CacheItem = {
      key,
      input: text,
      output,
      type,
      timestamp: Date.now(),
      ...params,
    };

    // Save the cache item
    await AsyncStorage.setItem(key, JSON.stringify(item));

    // Update metadata
    await updateAccessMetadata(key);

    // Clean up old cache if needed
    await cleanupCache();
  } catch (error) {
    console.error('Cache write error:', error);
  }
}

/**
 * Update access metadata for LRU tracking
 */
async function updateAccessMetadata(key: string): Promise<void> {
  try {
    const metadataStr = await AsyncStorage.getItem(CACHE_METADATA_KEY);
    const metadata: CacheMetadata = metadataStr ? JSON.parse(metadataStr) : {};

    if (metadata[key]) {
      metadata[key].accessCount += 1;
      metadata[key].lastAccessed = Date.now();
    } else {
      metadata[key] = {
        timestamp: Date.now(),
        accessCount: 1,
        lastAccessed: Date.now(),
      };
    }

    await AsyncStorage.setItem(CACHE_METADATA_KEY, JSON.stringify(metadata));
  } catch (error) {
    console.error('Metadata update error:', error);
  }
}

/**
 * Clean up old cache items (LRU strategy)
 */
async function cleanupCache(): Promise<void> {
  try {
    const metadataStr = await AsyncStorage.getItem(CACHE_METADATA_KEY);
    if (!metadataStr) return;

    const metadata: CacheMetadata = JSON.parse(metadataStr);
    const keys = Object.keys(metadata);

    if (keys.length <= MAX_CACHE_SIZE) return;

    // Sort by last accessed (LRU)
    const sortedKeys = keys.sort(
      (a, b) => metadata[a].lastAccessed - metadata[b].lastAccessed
    );

    // Remove oldest items
    const keysToRemove = sortedKeys.slice(0, keys.length - MAX_CACHE_SIZE);
    for (const key of keysToRemove) {
      await AsyncStorage.removeItem(key);
      delete metadata[key];
    }

    await AsyncStorage.setItem(CACHE_METADATA_KEY, JSON.stringify(metadata));
  } catch (error) {
    console.error('Cache cleanup error:', error);
  }
}

/**
 * Check if device is offline
 */
export async function isOffline(): Promise<boolean> {
  try {
    // Simple check - try to fetch a small resource
    const response = await fetch('https://www.google.com/favicon.ico', {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-cache',
    });
    return !response.ok;
  } catch {
    return true;
  }
}

/**
 * Get all cached items (for history/viewing)
 */
export async function getAllCached(): Promise<CacheItem[]> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
    const items = await AsyncStorage.multiGet(cacheKeys);
    
    return items
      .map(([_, value]) => (value ? JSON.parse(value) : null))
      .filter(Boolean)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch (error) {
    console.error('Get all cached error:', error);
    return [];
  }
}

/**
 * Clear all cached data
 */
export async function clearCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter(
      (k) => k.startsWith(CACHE_PREFIX) || k === CACHE_METADATA_KEY
    );
    await AsyncStorage.multiRemove(cacheKeys);
  } catch (error) {
    console.error('Clear cache error:', error);
  }
}

/**
 * Get cache size
 */
export async function getCacheSize(): Promise<number> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    return keys.filter((k) => k.startsWith(CACHE_PREFIX)).length;
  } catch {
    return 0;
  }
}
