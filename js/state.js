import { scoreQuiz, shuffleQuiz } from './quiz-engine.js';
import { loadSettings, saveSettings } from './storage.js';

const listeners = new Set();

let state = {
  page: 'home',
  catalog: [],
  catalogStatus: 'loading',
  catalogError: '',
  busy: false,
  homeError: '',
  settings: loadSettings(),
  quiz: null,
  currentIndex: 0,
  answers: {},
  score: null,
};

function update(changes) {
  state = { ...state, ...changes };
  for (const listener of listeners) listener(state);
}

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCatalog(catalog) {
  update({ catalog, catalogStatus: 'ready', catalogError: '' });
}

export function setCatalogError(message) {
  update({ catalogStatus: 'error', catalogError: message });
}

export function setBusy(busy) {
  update({ busy });
}

export function setHomeError(message) {
  update({ busy: false, homeError: message });
}

export function updateSetting(name, value) {
  if (!['shuffleQuestions', 'shuffleAnswers'].includes(name)) return;
  const settings = { ...state.settings, [name]: value === true };
  const saved = saveSettings(settings);
  update({
    settings,
    homeError: saved
      ? ''
      : 'La préférence est active pour cette session, mais n’a pas pu être enregistrée.',
  });
}

export function startQuiz(quiz) {
  const orderedQuiz = shuffleQuiz(quiz, state.settings);
  update({
    page: 'quiz',
    quiz: orderedQuiz,
    currentIndex: 0,
    answers: {},
    score: null,
    homeError: '',
    busy: false,
  });
}

export function selectAnswer(optionId) {
  const question = state.quiz?.questions[state.currentIndex];
  if (!question || !question.options.some((option) => option.id === optionId)) {
    return;
  }

  const current = state.answers[question.id] || [];
  const next =
    question.type === 'single'
      ? [optionId]
      : current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];

  update({ answers: { ...state.answers, [question.id]: next } });
}

export function goToQuestion(index) {
  if (!state.quiz) return;
  const lastIndex = state.quiz.questions.length - 1;
  if (!Number.isInteger(index) || index < 0 || index > lastIndex) return;
  update({ currentIndex: index });
}

export function finishQuiz() {
  if (!state.quiz) return;
  update({
    page: 'results',
    score: scoreQuiz(state.quiz, state.answers),
  });
}

export function returnHome() {
  update({
    page: 'home',
    quiz: null,
    currentIndex: 0,
    answers: {},
    score: null,
    homeError: '',
    busy: false,
  });
}
