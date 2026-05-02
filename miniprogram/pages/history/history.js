/**
 * 历史记录页面
 */
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    records: [],
    total: 0,
    loading: false,
    hasMore: true,
    currentPage: 0,
    pageSize: 20,
    activeTab: 'all', // all | grammar | translate
    themeClass: '',
  },

  onLoad() {
    this.setThemeClass();
    this.loadHistory();
  },

  onShow() {
    this.setThemeClass();
    // 每次显示页面时刷新数据
    this.setData({ currentPage: 0, records: [], hasMore: true });
    this.loadHistory();
  },

  setThemeClass() {
    const app = getApp();
    this.setData({ themeClass: app.getThemeClass() });
  },

  onPullDownRefresh() {
    this.setData({ currentPage: 0, records: [], hasMore: true });
    this.loadHistory().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadHistory();
    }
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab,
      currentPage: 0,
      records: [],
      hasMore: true,
    });
    this.loadHistory();
  },

  async loadHistory() {
    if (this.data.loading) return;

    this.setData({ loading: true });

    try {
      const offset = this.data.currentPage * this.data.pageSize;
      const result = await api.getHistory(this.data.pageSize, offset);

      let records = result.records || [];
      // 按类型过滤
      if (this.data.activeTab !== 'all') {
        records = records.filter(r => r.type === this.data.activeTab);
      }

      // 格式化时间和截断文本
      records = records.map(r => ({
        ...r,
        formattedTime: util.formatTime(r.created_at || r.createdAt),
        truncatedOriginal: util.truncateText(r.original, 80),
        truncatedResult: util.truncateText(r.result, 80),
      }));

      this.setData({
        records: [...this.data.records, ...records],
        total: result.total || 0,
        loading: false,
        currentPage: this.data.currentPage + 1,
        hasMore: records.length >= this.data.pageSize,
      });
    } catch (error) {
      this.setData({ loading: false });
      util.showError(error);
    }
  },

  deleteRecord(e) {
    const recordId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.doDeleteRecord(recordId);
        }
      },
    });
  },

  async doDeleteRecord(recordId) {
    try {
      await api.deleteHistoryRecord(recordId);
      const records = this.data.records.filter(r => r.id !== recordId);
      this.setData({
        records,
        total: this.data.total - 1,
      });
      wx.showToast({ title: '已删除', icon: 'success' });
    } catch (error) {
      util.showError(error);
    }
  },

  clearAll() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有历史记录吗？此操作不可撤销。',
      success: (res) => {
        if (res.confirm) {
          this.doClearAll();
        }
      },
    });
  },

  async doClearAll() {
    try {
      await api.clearAllHistory();
      this.setData({ records: [], total: 0 });
      wx.showToast({ title: '已清空', icon: 'success' });
    } catch (error) {
      util.showError(error);
    }
  },

  viewDetail(e) {
    const record = e.currentTarget.dataset.record;
    if (record.type === 'grammar') {
      wx.navigateTo({
        url: `/pages/grammar-check/grammar-check?text=${encodeURIComponent(record.original)}`,
      });
    } else {
      wx.navigateTo({
        url: `/pages/translate/translate?text=${encodeURIComponent(record.original)}`,
      });
    }
  },
});
