/**
 * GrammarFloat 微信小程序
 * 入口文件 - 云开发版本
 */
App({
  globalData: {
    userInfo: null,
    theme: 'light',      // 主题：light / dark
    historyLimit: 50,    // 历史记录每页数量
  },

  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }

    // 初始化云开发环境（会自动读取 project.config.json 中的 env）
      // 云开发环境 ID
    wx.cloud.init({
      env: 'cloudbase-d2giy0q5u9bc19cc0',
      traceUser: true,
    })

    console.log('☁️ Cloud development initialized')

    // 从本地存储读取主题设置
    const theme = wx.getStorageSync('theme') || 'light'
    this.globalData.theme = theme
  },

  /**
   * 检查网络状态
   */
  checkNetwork() {
    return new Promise((resolve) => {
      wx.getNetworkType({
        success: (res) => {
          const isConnected = res.networkType !== 'none'
          resolve(isConnected)
        },
        fail: () => resolve(true),
      })
    })
  },

  // 获取 API 服务地址（云开发版本）
  getApiBaseUrl() {
    return '☁️ 云开发 (无需服务器)'
  },
})
