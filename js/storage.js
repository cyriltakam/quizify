const STORAGE_KEY = 'quizify-settings';

const DEFAULT_SETTINGS = Object.freeze({
  shuffleQuestions: false,
  shuffleAnswers: false,
});

export function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      shuffleQuestions: stored?.shuffleQuestions === true,
      shuffleAnswers: stored?.shuffleAnswers === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        shuffleQuestions: settings.shuffleQuestions === true,
        shuffleAnswers: settings.shuffleAnswers === true,
      }),
    );
    return true;
  } catch {
    return false;
  }
}
