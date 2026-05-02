/**
 * 首页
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

  goToGrammarCheck() {
    wx.navigateTo({ url: '/pages/grammar-check/grammar-check' });
  },

  goToTranslate() {
    wx.navigateTo({ url: '/pages/translate/translate' });
  },

  goToLearn() {
    wx.navigateTo({ url: '/pages/learn/learn' });
  },

  goToOCR() {
    wx.navigateTo({ url: '/pages/ocr/ocr' });
  },

  goToPrivacyPolicy() {
    wx.navigateTo({ url: '/pages/privacy-policy/privacy-policy' });
  },

  goToUserAgreement() {
    wx.navigateTo({ url: '/pages/user-agreement/user-agreement' });
  },
});
