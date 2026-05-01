/**
 * GrammarFloat 微信小程序
 * 入口文件
 */
App({
  globalData: {
    userInfo: null,
    userId: '',          // 小程序用户唯一标识
    apiBaseUrl: '',      // API基础URL，由环境决定
    theme: 'light',      // 主题：light / dark
    historyLimit: 50,    // 历史记录每页数量
  },

  onLaunch() {
    // 初始化用户标识
    this.initUserId();

    // 根据环境设置API地址
    this.initApiUrl();

    // 从本地存储读取主题设置
    const theme = wx.getStorageSync('theme') || 'light';
    this.globalData.theme = theme;
  },

  initUserId() {
    let userId = wx.getStorageSync('userId');
    if (!userId) {
      // 生成唯一用户ID（使用设备ID + 时间戳）
      const sysInfo = wx.getSystemInfoSync();
      const timestamp = Date.now().toString(36);
      const model = (sysInfo.model || '').replace(/[^a-zA-Z0-9]/g, '');
      userId = `wx_${model}_${timestamp}`;
      wx.setStorageSync('userId', userId);
    }
    this.globalData.userId = userId;
  },

  initApiUrl() {
    // 开发环境：本地后端
    // 生产环境：微信云托管域名
    try {
      const accountInfo = wx.getAccountInfoSync();
      const isDev = accountInfo.miniProgram.envVersion === 'develop';
      if (isDev) {
        this.globalData.apiBaseUrl = 'http://127.0.0.1:9091';
      } else {
        // ⚠️ 上架前替换为你的微信云托管域名（必须 HTTPS）
        this.globalData.apiBaseUrl = 'https://english-grammar-api1-253085-9-1427930358.sh.run.tcloudbase.com';
      }
    } catch (e) {
      // 默认使用云托管域名
      this.globalData.apiBaseUrl = 'https://english-grammar-api1-253085-9-1427930358.sh.run.tcloudbase.com';
    }
  },

  /**
   * 获取API基础URL
   */
  getApiBaseUrl() {
    return this.globalData.apiBaseUrl;
  },

  /**
   * 获取用户ID
   */
  getUserId() {
    return this.globalData.userId;
  },

  /**
   * 检查网络状态
   */
  checkNetwork() {
    return new Promise((resolve) => {
      wx.getNetworkType({
        success: (res) => {
          const isConnected = res.networkType !== 'none';
          resolve(isConnected);
        },
        fail: () => resolve(true),
      });
    });
  },
});
