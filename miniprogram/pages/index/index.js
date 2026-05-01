/**
 * 首页
 */
Page({
  data: {},

  onLoad() {},

  goToGrammarCheck() {
    wx.navigateTo({ url: '/pages/grammar-check/grammar-check' });
  },

  goToTranslate() {
    wx.navigateTo({ url: '/pages/translate/translate' });
  },

  goToLearn() {
    wx.navigateTo({ url: '/pages/learn/learn' });
  },

  goToHistory() {
    wx.switchTab({ url: '/pages/history/history' });
  },

  goToOCR() {
    wx.navigateTo({ url: '/pages/ocr/ocr' });
  },

  goToSettings() {
    wx.switchTab({ url: '/pages/settings/settings' });
  },

  goToPrivacyPolicy() {
    wx.navigateTo({ url: '/pages/privacy-policy/privacy-policy' });
  },

  goToUserAgreement() {
    wx.navigateTo({ url: '/pages/user-agreement/user-agreement' });
  },
});
