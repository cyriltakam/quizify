import { scoreQuiz, shuffleQuiz } from './quiz-engine.js?v=20261207';

const PROGRESS_STORAGE_KEY = 'quizify-progress';
const MISTAKES_STORAGE_KEY = 'quizify-mistakes';
const QUIZ_LEVELS = new Set([
  'essentiel',
  'approfondi',
  'ultra-exhaustif',
]);
const listeners = new Set();

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function loadQuizProgress() {
  let serialized;
  try {
    serialized = localStorage.getItem(PROGRESS_STORAGE_KEY);
  } catch (error) {
    console.warn('Les résultats enregistrés ne peuvent pas être lus.', error);
    return {};
  }
  if (!serialized) return {};

  let storedProgress;
  try {
    storedProgress = JSON.parse(serialized);
  } catch (error) {
    console.warn('Les résultats enregistrés sont illisibles.', error);
    return {};
  }
  if (!isRecord(storedProgress)) {
    console.warn('Les résultats enregistrés ont un format invalide.');
    return {};
  }

  const progress = {};
  for (const [quizId, levelScores] of Object.entries(storedProgress)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(quizId) || !isRecord(levelScores)) {
      console.warn(`Les résultats du quiz « ${quizId} » sont ignorés.`);
      continue;
    }

    const validScores = {};
    for (const [level, percentage] of Object.entries(levelScores)) {
      if (
        QUIZ_LEVELS.has(level) &&
        Number.isInteger(percentage) &&
        percentage >= 0 &&
        percentage <= 100
      ) {
        validScores[level] = percentage;
      } else {
        console.warn(
          `Le résultat « ${level} » du quiz « ${quizId} » est ignoré.`,
        );
      }
    }

    if (Object.keys(validScores).length > 0) {
      progress[quizId] = validScores;
    }
  }
  return progress;
}

function saveQuizProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn('Les résultats ne peuvent pas être enregistrés.', error);
  }
}

function loadQuizMistakes() {
  let serialized;
  try {
    serialized = localStorage.getItem(MISTAKES_STORAGE_KEY);
  } catch (error) {
    console.warn('Les erreurs enregistrées ne peuvent pas être lues.', error);
    return {};
  }
  if (!serialized) return {};

  let storedMistakes;
  try {
    storedMistakes = JSON.parse(serialized);
  } catch (error) {
    console.warn('Les erreurs enregistrées sont illisibles.', error);
    return {};
  }
  if (!isRecord(storedMistakes)) {
    console.warn('Les erreurs enregistrées ont un format invalide.');
    return {};
  }

  const mistakes = {};
  for (const [quizId, levelMistakes] of Object.entries(storedMistakes)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(quizId) || !isRecord(levelMistakes)) {
      console.warn(`Les erreurs du quiz « ${quizId} » sont ignorées.`);
      continue;
    }

    const validLevels = {};
    for (const [level, entries] of Object.entries(levelMistakes)) {
      if (
        !QUIZ_LEVELS.has(level) ||
        !Array.isArray(entries) ||
        entries.some(
          (entry) =>
            !isRecord(entry) ||
            typeof entry.questionId !== 'string' ||
            !/^q\d+$/.test(entry.questionId) ||
            !Array.isArray(entry.selectedIds) ||
            entry.selectedIds.some((id) => typeof id !== 'string'),
        )
      ) {
        console.warn(
          `Les erreurs « ${level} » du quiz « ${quizId} » sont ignorées.`,
        );
        continue;
      }

      validLevels[level] = entries.map((entry) => ({
        questionId: entry.questionId,
        selectedIds: [...new Set(entry.selectedIds)],
      }));
    }

    if (Object.keys(validLevels).length > 0) {
      mistakes[quizId] = validLevels;
    }
  }
  return mistakes;
}

function saveQuizMistakes(mistakes) {
  try {
    localStorage.setItem(MISTAKES_STORAGE_KEY, JSON.stringify(mistakes));
  } catch (error) {
    console.warn('Les erreurs ne peuvent pas être enregistrées.', error);
  }
}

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
  quizProgress: loadQuizProgress(),
  quizMistakes: loadQuizMistakes(),
  selectedLevel: null,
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
    selectedLevel: null,
    libraryError: '',
    busy: false,
  });
}

export function chooseLevel(level) {
  const includedLevels = INCLUDED_LEVELS[level];
  if (!state.quiz || !(includedLevels instanceof Set)) return;

  const questionIds = new Set(
    state.quiz.questions
      .filter((question) => includedLevels.has(question.level))
      .map((question) => question.id),
  );
  const mistakes = (state.quizMistakes[state.quiz.id]?.[level] || []).filter(
    (entry) => questionIds.has(entry.questionId),
  );

  if (mistakes.length === 0) return startQuiz(level);
  update({
    page: 'level-options',
    selectedLevel: level,
    score: null,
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
    selectedLevel: level,
    currentIndex: 0,
    answers: {},
    score: null,
    libraryError: '',
    busy: false,
  });
}

export function reviewMistakes() {
  if (!state.quiz || !state.selectedLevel) return;
  update({ page: 'mistake-review', currentIndex: 0 });
}

export function returnToLevels() {
  if (!state.quiz) return;
  update({ page: 'level-selection', currentIndex: 0 });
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
  const score = scoreQuiz(state.quiz, state.answers);
  const playedLevels = INCLUDED_LEVELS[state.quiz.level];
  const scoresByLevel = {};

  for (const [level, includedLevels] of Object.entries(INCLUDED_LEVELS)) {
    const levelIsCovered = [...includedLevels].every((questionLevel) =>
      playedLevels.has(questionLevel),
    );
    if (!levelIsCovered) continue;

    const levelResults = score.results.filter((result) =>
      includedLevels.has(result.question.level),
    );
    const correctCount = levelResults.filter((result) => result.correct).length;
    scoresByLevel[level] = Math.round(
      (correctCount / levelResults.length) * 100,
    );
  }

  const quizProgress = {
    ...state.quizProgress,
    [state.quiz.id]: {
      ...state.quizProgress[state.quiz.id],
      ...scoresByLevel,
    },
  };
  const quizMistakes = {
    ...state.quizMistakes,
    [state.quiz.id]: {
      ...state.quizMistakes[state.quiz.id],
    },
  };
  for (const [level, includedLevels] of Object.entries(INCLUDED_LEVELS)) {
    const levelIsCovered = [...includedLevels].every((questionLevel) =>
      playedLevels.has(questionLevel),
    );
    if (!levelIsCovered) continue;

    quizMistakes[state.quiz.id][level] = score.results
      .filter(
        (result) =>
          includedLevels.has(result.question.level) && !result.correct,
      )
      .map((result) => ({
        questionId: result.question.id,
        selectedIds: result.selectedIds,
      }));
  }
  saveQuizProgress(quizProgress);
  saveQuizMistakes(quizMistakes);
  update({
    page: 'results',
    score,
    quizProgress,
    quizMistakes,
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
    selectedLevel: null,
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
    selectedLevel: null,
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
    selectedLevel: null,
    libraryError: '',
    busy: false,
  });
}
