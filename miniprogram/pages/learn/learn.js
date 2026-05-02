/**
 * 学习模式页面
 */
const api = require('../../utils/api');

Page({
  data: {
    questions: [],
    currentIndex: -1,
    currentQuestion: null,
    selectedOption: null,
    userAnswer: '',
    answered: false,
    isCorrect: false,
    correctIndex: -1,
    correctCount: 0,
    percentage: 0,
    canSubmit: false,
    loading: false,
    themeClass: '',
  },

  onLoad() {
    this.setThemeClass();
    this.loadQuestions();
  },

  onShow() {
    this.setThemeClass();
  },

  setThemeClass() {
    const app = getApp();
    this.setData({ themeClass: app.getThemeClass() });
  },

  loadQuestions() {
    // 预置练习题（本地题库，无网络依赖）- 22道题
    const questions = [
      // ===== 选择题 (12题) =====
      {
        type: 'choice',
        sentence: 'She ___ to school every day.',
        options: ['go', 'goes', 'going', 'gone'],
        correct: 'goes',
        explanation: '第三人称单数主语 (She) 需要使用动词的第三人称单数形式 goes。',
      },
      {
        type: 'choice',
        sentence: 'They ___ playing football now.',
        options: ['is', 'are', 'am', 'be'],
        correct: 'are',
        explanation: '复数主语 (They) 与 are 搭配，表示正在进行的动作。',
      },
      {
        type: 'choice',
        sentence: 'I have ___ finished my homework.',
        options: ['already', 'yet', 'still', 'ever'],
        correct: 'already',
        explanation: 'already 用于肯定句，表示"已经"完成某事。',
      },
      {
        type: 'choice',
        sentence: 'This is ___ interesting book.',
        options: ['a', 'an', 'the', 'none'],
        correct: 'an',
        explanation: 'interesting 以元音音素开头，所以使用不定冠词 an。',
      },
      {
        type: 'choice',
        sentence: 'She ___ a book when I called her.',
        options: ['reads', 'was reading', 'has read', 'will read'],
        correct: 'was reading',
        explanation: '过去进行时 (was reading) 表示在过去某个时间点正在进行的动作。',
      },
      {
        type: 'choice',
        sentence: 'If it ___ tomorrow, we will stay at home.',
        options: ['rains', 'rained', 'will rain', 'is raining'],
        correct: 'rains',
        explanation: '在 if 条件句中，用一般现在时表示将来。',
      },
      {
        type: 'choice',
        sentence: 'The book ___ by Mark Twain.',
        options: ['wrote', 'was written', 'is writing', 'has written'],
        correct: 'was written',
        explanation: '书是被马克·吐温写的，所以用被动语态 was written。',
      },
      {
        type: 'choice',
        sentence: 'You ___ brush your teeth before bed.',
        options: ['must', 'should', 'can', 'would'],
        correct: 'should',
        explanation: 'should 表示建议，意为"应该"做某事。',
      },
      {
        type: 'choice',
        sentence: 'He is ___ than his brother.',
        options: ['tall', 'taller', 'tallest', 'more tall'],
        correct: 'taller',
        explanation: '两者比较用比较级，tall 的比较级是 taller。',
      },
      {
        type: 'choice',
        sentence: 'There ___ some milk in the fridge.',
        options: ['is', 'are', 'have', 'has'],
        correct: 'is',
        explanation: 'milk 是不可数名词，所以用 There is。',
      },
      {
        type: 'choice',
        sentence: 'The man ___ is sitting there is my teacher.',
        options: ['who', 'which', 'what', 'whom'],
        correct: 'who',
        explanation: 'who 引导定语从句，修饰先行词 the man（人）。',
      },
      {
        type: 'choice',
        sentence: 'We have known each other ___ 2015.',
        options: ['since', 'for', 'from', 'in'],
        correct: 'since',
        explanation: 'since + 具体时间点（2015年），表示"自从..."。',
      },
      // ===== 填空题 (10题) =====
      {
        type: 'fill',
        sentence: 'He (be) a student. → He ___ a student.',
        correct: 'is',
        explanation: '第三人称单数主语 (He) 使用 be 动词的 is 形式。',
      },
      {
        type: 'fill',
        sentence: 'They (not like) coffee. → They ___ coffee.',
        correct: "don't like",
        explanation: "复数主语 (They) 的否定形式使用 don't + 动词原形。",
      },
      {
        type: 'fill',
        sentence: 'I (go) to Beijing last year. → I ___ to Beijing last year.',
        correct: 'went',
        explanation: 'last year 表示过去的时间，使用动词的过去式 went。',
      },
      {
        type: 'fill',
        sentence: 'She (read) a book right now. → She ___ a book right now.',
        correct: 'is reading',
        explanation: 'right now 表示此刻正在进行的动作，使用现在进行时 is reading。',
      },
      {
        type: 'fill',
        sentence: 'We (live) here since 2010. → We ___ here since 2010.',
        correct: 'have lived',
        explanation: 'since 2010 表示从过去持续到现在的动作，使用现在完成时 have lived。',
      },
      {
        type: 'fill',
        sentence: 'The cake (make) by my mother. → The cake ___ by my mother.',
        correct: 'was made',
        explanation: '蛋糕是被妈妈做的，所以用被动语态 was made。',
      },
      {
        type: 'fill',
        sentence: 'You (should/study) harder. → You ___ harder.',
        correct: 'should study',
        explanation: '情态动词 should 后面跟动词原形。',
      },
      {
        type: 'fill',
        sentence: 'She is the (beautiful) girl in class. → She is the ___ girl in class.',
        correct: 'most beautiful',
        explanation: '多音节形容词的最高级用 the most + 形容词形式。',
      },
      {
        type: 'fill',
        sentence: 'He (go) to bed at 10 PM last night. → He ___ to bed at 10 PM last night.',
        correct: 'went',
        explanation: 'last night 表示过去的时间点，使用一般过去式 went。',
      },
      {
        type: 'fill',
        sentence: 'They (play) football when it started to rain. → They ___ football when it started to rain.',
        correct: 'were playing',
        explanation: '过去进行时 were playing 表示"正在踢球时"另一件事发生。',
      },
    ];

    this.setData({
      questions,
      currentIndex: 0,
      currentQuestion: questions[0],
      percentage: 0,
    });
  },

  selectOption(e) {
    if (this.data.answered) return;

    const index = e.currentTarget.dataset.index;
    this.setData({
      selectedOption: index,
      canSubmit: true,
    });
  },

  onAnswerInput(e) {
    this.setData({
      userAnswer: e.detail.value,
      canSubmit: e.detail.value.trim().length > 0,
    });
  },

  async submitAnswer() {
    const q = this.data.currentQuestion;

    if (q.type === 'choice') {
      const selectedIndex = this.data.selectedOption;
      if (selectedIndex === null) return;

      const correctIndex = q.options.indexOf(q.correct);
      const isCorrect = selectedIndex === correctIndex;

      this.setData({
        answered: true,
        isCorrect,
        correctIndex,
        correctCount: this.data.correctCount + (isCorrect ? 1 : 0),
        percentage: Math.round(((this.data.correctCount + (isCorrect ? 1 : 0)) / this.data.questions.length) * 100),
      });
    } else {
      // 填空模式 - 使用后端 verify API
      const userAnswer = this.data.userAnswer.trim();
      if (!userAnswer) return;

      try {
        const result = await api.verifyAnswer({
          userAnswer,
          correctAnswer: q.correct,
        });

        this.setData({
          answered: true,
          isCorrect: result.isCorrect,
          correctCount: this.data.correctCount + (result.isCorrect ? 1 : 0),
          percentage: Math.round(((this.data.correctCount + (result.isCorrect ? 1 : 0)) / this.data.questions.length) * 100),
          apiVerifyResult: result,
        });
      } catch (error) {
        // 离线fallback：本地比对
        const isCorrect = userAnswer.toLowerCase() === q.correct.toLowerCase();
        this.setData({
          answered: true,
          isCorrect,
          correctCount: this.data.correctCount + (isCorrect ? 1 : 0),
          percentage: Math.round(((this.data.correctCount + (isCorrect ? 1 : 0)) / this.data.questions.length) * 100),
        });
      }
    }
  },

  nextQuestion() {
    const nextIndex = this.data.currentIndex + 1;
    if (nextIndex >= this.data.questions.length) return;

    this.setData({
      currentIndex: nextIndex,
      currentQuestion: this.data.questions[nextIndex],
      selectedOption: null,
      userAnswer: '',
      answered: false,
      isCorrect: false,
      correctIndex: -1,
      canSubmit: false,
      apiVerifyResult: null,
    });
  },

  resetQuiz() {
    this.setData({
      currentIndex: 0,
      currentQuestion: this.data.questions[0],
      selectedOption: null,
      userAnswer: '',
      answered: false,
      isCorrect: false,
      correctIndex: -1,
      correctCount: 0,
      percentage: 0,
      canSubmit: false,
      apiVerifyResult: null,
    });
  },
});