/**
 * 隐私政策页面
 */
Page({
  data: {
    themeClass: '',
  },

  onLoad() {
    this.setThemeClass();
  },

  onShow() {
    this.setThemeClass();
  },

  setThemeClass() {
    const app = getApp();
    this.setData({ themeClass: app.getThemeClass() });
  },
});
