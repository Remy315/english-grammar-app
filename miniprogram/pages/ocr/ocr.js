/**
 * OCR文字识别页面
 */
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    imagePath: '',
    languageList: [
      { code: 'eng+chi_sim', name: '英文+简体中文' },
      { code: 'eng', name: '英文' },
      { code: 'chi_sim', name: '简体中文' },
      { code: 'chi_tra', name: '繁体中文' },
      { code: 'jpn', name: '日文' },
      { code: 'kor', name: '韩文' },
      { code: 'fra', name: '法文' },
      { code: 'deu', name: '德文' },
    ],
    languageIndex: 0,
    loading: false,
    hasError: false,
    errorMessage: '',
    result: null,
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

  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        this.setData({
          imagePath: res.tempFiles[0].tempFilePath,
          result: null,
          hasError: false,
        });
      },
      fail: (err) => {
        if (err.errMsg !== 'chooseMedia:fail cancel') {
          util.showError('选择图片失败');
        }
      },
    });
  },

  onLanguageChange(e) {
    this.setData({ languageIndex: e.detail.value });
  },

  async doOCR() {
    if (!this.data.imagePath) return;

    this.setData({ loading: true, hasError: false, result: null });

    try {
      const lang = this.data.languageList[this.data.languageIndex].code;
      const result = await api.extractTextFromImage(this.data.imagePath, lang);
      this.setData({ result, loading: false });
    } catch (error) {
      this.setData({
        loading: false,
        hasError: true,
        errorMessage: error.message || 'OCR识别失败',
      });
    }
  },

  copyResult() {
    if (this.data.result && this.data.result.text) {
      util.copyText(this.data.result.text);
    }
  },

  useForGrammar() {
    if (this.data.result && this.data.result.text) {
      wx.navigateTo({
        url: `/pages/grammar-check/grammar-check?text=${encodeURIComponent(this.data.result.text)}`,
      });
    }
  },
});
