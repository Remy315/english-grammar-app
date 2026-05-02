/**
 * 翻译页面
 */
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    mode: 'en2zh', // en2zh | zh2en
    text: '',
    canSubmit: false,
    loading: false,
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

  switchMode(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({
      mode,
      text: '',
      result: null,
      hasError: false,
    });
  },

  async doTranslate() {
    const text = this.data.text.trim();
    if (!text) {
      wx.showToast({ title: '请输入要翻译的文本', icon: 'none' });
      return;
    }

    this.setData({ loading: true, hasError: false, result: null });

    try {
      const targetLang = this.data.mode === 'en2zh' ? 'zh' : 'en';
      const result = await api.translate(text, targetLang);
      this.setData({ result, loading: false });

      // 保存到历史记录
      try {
        await api.addHistory({
          type: 'translate',
          original: text,
          result: JSON.stringify(result),
        });
      } catch (historyError) {
        console.warn('保存历史记录失败:', historyError);
      }
    } catch (error) {
      this.setData({
        loading: false,
        hasError: true,
        errorMessage: error.message || '翻译失败，请稍后再试',
      });
    }
  },

  copyResult() {
    if (this.data.result && this.data.result.translated) {
      util.copyText(this.data.result.translated);
    }
  },

  swapText() {
    if (this.data.result && this.data.result.translated) {
      this.setData({
        mode: this.data.mode === 'en2zh' ? 'zh2en' : 'en2zh',
        text: this.data.result.translated,
        result: null,
        hasError: false,
      });
    }
  },
});
