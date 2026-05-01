/**
 * GrammarFloat 工具函数
 */

/**
 * 格式化时间戳
 * @param {number|string} timestamp - UNIX时间戳(秒)或ISO字符串
 * @returns {string} 格式化时间
 */
function formatTime(timestamp) {
  if (!timestamp) return '';
  
  let date;
  if (typeof timestamp === 'number') {
    // 假设是秒级时间戳
    date = new Date(timestamp * 1000);
  } else if (typeof timestamp === 'string') {
    date = new Date(timestamp);
  } else {
    return '';
  }

  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const diff = now - date;

  // 今天
  if (diff < 86400000 && date.getDate() === now.getDate()) {
    return formatHHMM(date);
  }
  // 昨天
  if (diff < 172800000 && date.getDate() === now.getDate() - 1) {
    return `昨天 ${formatHHMM(date)}`;
  }
  // 今年
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日 ${formatHHMM(date)}`;
  }
  // 更久
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatHHMM(date) {
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * 节流函数
 * @param {function} fn - 要执行的函数
 * @param {number} delay - 延迟时间(ms)
 * @returns {function} 节流后的函数
 */
function throttle(fn, delay = 300) {
  let lastTime = 0;
  return function (...args) {
    const now = Date.now();
    if (now - lastTime >= delay) {
      fn.apply(this, args);
      lastTime = now;
    }
  };
}

/**
 * 防抖函数
 * @param {function} fn - 要执行的函数
 * @param {number} delay - 延迟时间(ms)
 * @returns {function} 防抖后的函数
 */
function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn.apply(this, args);
      timer = null;
    }, delay);
  };
}

/**
 * 截断文本
 * @param {string} text - 原始文本
 * @param {number} maxLength - 最大长度
 * @returns {string} 截断后的文本
 */
function truncateText(text, maxLength = 100) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

/**
 * 复制文本到剪贴板
 * @param {string} text - 要复制的文本
 */
function copyText(text) {
  wx.setClipboardData({
    data: text,
    success: () => {
      wx.showToast({ title: '已复制到剪贴板', icon: 'success' });
    },
    fail: () => {
      wx.showToast({ title: '复制失败', icon: 'none' });
    },
  });
}

/**
 * 显示错误提示
 * @param {Error|string} error - 错误对象或错误消息
 */
function showError(error) {
  const msg = typeof error === 'string' ? error : (error.message || '操作失败');
  wx.showToast({
    title: msg.length > 20 ? msg.substring(0, 20) + '...' : msg,
    icon: 'none',
    duration: 2000,
  });
}

/**
 * 显示加载中
 * @param {string} title - 加载提示文字
 */
function showLoading(title = '处理中...') {
  wx.showLoading({ title, mask: true });
}

/**
 * 隐藏加载
 */
function hideLoading() {
  wx.hideLoading();
}

module.exports = {
  formatTime,
  throttle,
  debounce,
  truncateText,
  generateId,
  copyText,
  showError,
  showLoading,
  hideLoading,
};
