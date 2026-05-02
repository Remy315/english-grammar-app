/**
 * 语法检查页面
 */
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    text: '',
    canSubmit: false,
    loading: false,
    checked: false,
    hasError: false,
    errorMessage: '',
    result: null,
    themeClass: '',
  },

  onLoad(options) {
    this.setThemeClass();
    if (options && options.text) {
      const text = decodeURIComponent(options.text);
      this.setData({ text, canSubmit: text.trim().length > 0 });
    }
  },

  onShow() {
    this.setThemeClass();
  },

  setThemeClass() {
    const app = getApp();
    this.setData({ themeClass: app.getThemeClass() });
  },

  onTextInput(e) {
    const value = e.detail.value;
    this.setData({ text: value, canSubmit: value.trim().length > 0 });
  },

  async doCheck() {
    const text = this.data.text.trim();
    if (!text) {
      wx.showToast({ title: '请输入要检查的文本', icon: 'none' });
      return;
    }

    this.setData({ loading: true, checked: false, hasError: false, errorMessage: '', result: null });

    try {
      const result = await api.checkGrammar(text);
      this.setData({
        result,
        checked: true,
        loading: false,
      });

      // 保存到历史记录
      try {
        await api.addHistory({
          type: 'grammar',
          original: text,
          result: JSON.stringify(result),
        });
      } catch (historyError) {
        console.warn('保存历史记录失败:', historyError);
      }
    } catch (error) {
      this.setData({
        loading: false,
        checked: true,
        hasError: true,
        errorMessage: error.message || '语法检查失败，请稍后再试',
      });
    }
  },
});
