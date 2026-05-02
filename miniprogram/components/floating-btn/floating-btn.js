const api = require('../../utils/api')

Component({
  properties: {},

  data: {
    btnX: 580,
    btnY: 600,
    showResult: false,
    loading: false,
    showError: false,
    errorMsg: '',
    originalText: '',
    correctedText: '',
    matchCount: 0,
    lastCheckText: '',
  },

  methods: {
    async onBtnTap() {
      if (this.data.loading) return

      this.setData({ loading: true, showResult: true, showError: false })

      try {
        const clipRes = await new Promise((resolve, reject) => {
          wx.getClipboardData({
            success: resolve,
            fail: reject,
          })
        })

        const text = (clipRes.data || '').trim()
        if (!text) {
          this.setData({
            loading: false,
            showError: true,
            errorMsg: '剪贴板为空，请先复制一段英文文本',
          })
          return
        }

        this.setData({ originalText: text })

        const result = await api.checkGrammar(text)

        this.setData({
          correctedText: result.corrected || text,
          matchCount: result.matchCount || 0,
          loading: false,
          showError: false,
          lastCheckText: text,
        })
      } catch (err) {
        console.error('语法检查失败:', err)
        this.setData({
          loading: false,
          showError: true,
          errorMsg: err.message || '语法检查失败，请检查网络后重试',
        })
      }
    },

    copyCorrected() {
      const text = this.data.correctedText
      if (!text) return

      wx.setClipboardData({
        data: text,
        success: () => {
          wx.showToast({ title: '已复制到剪贴板', icon: 'success' })
          this.closeResult()
        },
        fail: () => {
          wx.showToast({ title: '复制失败', icon: 'none' })
        },
      })
    },

    async retryCheck() {
      await this.onBtnTap()
    },

    closeResult() {
      this.setData({
        showResult: false,
        showError: false,
        loading: false,
      })
    },
  },
})
