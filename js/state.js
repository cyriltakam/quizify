import { scoreQuiz, shuffleQuiz } from './quiz-engine.js?v=20261207';

const listeners = new Set();

let state = {
  page: 'subjects',
  catalog: [],
  catalogStatus: 'loading',
  catalogError: '',
  catalogWarnings: [],
  selectedSubjectId: null,
  selectedChapterId: null,
  busy: false,
  libraryError: '',
  quiz: null,
  currentIndex: 0,
  answers: {},
  score: null,
};

const INCLUDED_LEVELS = {
  essentiel: new Set(['essentiel']),
  approfondi: new Set(['essentiel', 'approfondi']),
  'ultra-exhaustif': new Set([
    'essentiel',
    'approfondi',
    'ultra-exhaustif',
  ]),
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

export function setCatalog(catalog, warnings = []) {
  update({
    catalog,
    catalogStatus: 'ready',
    catalogError: '',
    catalogWarnings: warnings,
  });
}

export function setCatalogError(message) {
  update({ catalogStatus: 'error', catalogError: message });
}

export function setBusy(busy) {
  update({ busy, libraryError: busy ? '' : state.libraryError });
}

export function setLibraryError(message) {
  update({ busy: false, libraryError: message });
}

export function selectSubject(id) {
  if (!state.catalog.some((subject) => subject.id === id)) return;
  update({
    page: 'chapters',
    selectedSubjectId: id,
    selectedChapterId: null,
    libraryError: '',
  });
}

export function selectChapter(id) {
  const subject = state.catalog.find(
    (item) => item.id === state.selectedSubjectId,
  );
  if (!subject?.chapters.some((chapter) => chapter.id === id)) return;
  update({
    page: 'quizzes',
    selectedChapterId: id,
    libraryError: '',
  });
}

export function prepareQuiz(quiz) {
  update({
    page: 'level-selection',
    quiz,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
    busy: false,
  });
}

export function startQuiz(level) {
  const includedLevels = INCLUDED_LEVELS[level];
  if (!state.quiz || !(includedLevels instanceof Set)) return;

  const questions = state.quiz.questions.filter((question) =>
    includedLevels.has(question.level),
  );
  const orderedQuiz = shuffleQuiz({
    ...state.quiz,
    level,
    questions,
  });
  update({
    page: 'quiz',
    quiz: orderedQuiz,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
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

export function returnToSubjects() {
  update({
    page: 'subjects',
    selectedSubjectId: null,
    selectedChapterId: null,
    quiz: null,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
    busy: false,
  });
}

export function returnToChapters() {
  update({
    page: 'chapters',
    selectedChapterId: null,
    quiz: null,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
    busy: false,
  });
}

export function returnToQuizzes() {
  if (!state.selectedSubjectId || !state.selectedChapterId) {
    return returnToSubjects();
  }
  update({
    page: 'quizzes',
    quiz: null,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
    busy: false,
  });
}
