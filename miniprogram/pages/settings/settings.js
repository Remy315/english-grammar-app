/**
 * 设置页面
 */
const app = getApp();

Page({
  data: {
    theme: 'light',
    historyLimit: 50,
    apiUrl: '',
    appVersion: '1.0.0',
    cacheSize: '计算中...',
    themeClass: '',
  },

  onLoad() {
    this.setThemeClass();
    this.setData({
      theme: app.globalData.theme,
      historyLimit: app.globalData.historyLimit,
      apiUrl: app.getApiBaseUrl(),
    });
    this.calculateCacheSize();
  },

  onShow() {
    this.setThemeClass();
  },

  setThemeClass() {
    const app = getApp();
    this.setData({ themeClass: app.getThemeClass() });
  },

  // 主题切换
  switchTheme(e) {
    const theme = e.detail.value ? 'dark' : 'light';
    this.setData({ theme });
    getApp().setTheme(theme);
  },

  // 历史记录条数设置
  onHistoryLimitChange(e) {
    const limit = parseInt(e.detail.value) || 50;
    const clampedLimit = Math.max(10, Math.min(100, limit));
    this.setData({ historyLimit: clampedLimit });
    app.globalData.historyLimit = clampedLimit;
    wx.setStorageSync('historyLimit', clampedLimit);
  },

  // 清除缓存
  clearCache() {
    wx.showModal({
      title: '清除缓存',
      content: '确定要清除本地缓存数据吗？',
      success: (res) => {
        if (res.confirm) {
          wx.clearStorageSync();
          this.calculateCacheSize();
          wx.showToast({ title: '缓存已清除', icon: 'success' });
        }
      },
    });
  },

  calculateCacheSize() {
    try {
      const info = wx.getStorageInfoSync();
      const sizeMB = (info.currentSize / 1024).toFixed(2);
      this.setData({ cacheSize: `${sizeMB} MB` });
    } catch (e) {
      this.setData({ cacheSize: '0 MB' });
    }
  },

  // 关于页面
  showAbout() {
    wx.showModal({
      title: '关于 Grammar汪',
      content: 'Grammar汪 是一款智能英语语法检查与翻译助手。\n版本 1.0.0\n🐱 汪～ 让你的英语更流畅！',
      showCancel: false,
    });
  },

  // 打开隐私政策
  openPrivacyPolicy() {
    wx.navigateTo({ url: '/pages/privacy-policy/privacy-policy' });
  },

  // 打开用户协议
  openUserAgreement() {
    wx.navigateTo({ url: '/pages/user-agreement/user-agreement' });
  },
});
