import {
  loadBundledQuiz,
  loadQuizCatalog,
} from './quiz-data.js';
import {
  finishQuiz,
  chooseLevel,
  getState,
  goToQuestion,
  prepareQuiz,
  reviewMistakes,
  returnToLevels,
  returnToChapters,
  returnToQuizzes,
  returnToSubjects,
  selectAnswer,
  selectChapter,
  selectSubject,
  setBusy,
  setCatalog,
  setCatalogError,
  setLibraryError,
  startQuiz,
  subscribe,
} from './state.js?v=20261207-mistake-review';
import { renderApp } from './views.js?v=20261207-mistake-review';

const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = themeToggle?.querySelector('[data-theme-label]');
const themeColor = document.querySelector('meta[name="theme-color"]');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const themeStorageKey = 'quizify-theme';
let themePreference = null;

try {
  const storedTheme = localStorage.getItem(themeStorageKey);
  if (storedTheme === 'light' || storedTheme === 'dark') {
    themePreference = storedTheme;
  }
} catch (error) {
  console.warn('La préférence de thème enregistrée ne peut pas être lue.', error);
}

function activeTheme() {
  return themePreference || (systemTheme.matches ? 'dark' : 'light');
}

function updateThemeControl() {
  const isDark = activeTheme() === 'dark';
  themeToggle.dataset.currentTheme = isDark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeLabel.textContent = isDark ? 'Mode sombre' : 'Mode clair';
  themeColor?.setAttribute('content', isDark ? '#141821' : '#f5f7fb');
}

if (themePreference) {
  document.documentElement.dataset.theme = themePreference;
}

updateThemeControl();
systemTheme.addEventListener('change', () => {
  if (!themePreference) updateThemeControl();
});

themeToggle.addEventListener('click', () => {
  themePreference = activeTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = themePreference;
  updateThemeControl();

  try {
    localStorage.setItem(themeStorageKey, themePreference);
  } catch (error) {
    console.warn('La préférence de thème ne peut pas être enregistrée.', error);
  }
});

const app = document.querySelector('#app');
if (!app) throw new Error('L’élément racine de l’application est introuvable.');

function render(state = getState()) {
  const focusedKey = document.activeElement?.dataset.focusKey;
  app.innerHTML = renderApp(state);

  if (focusedKey) {
    const focusTarget = [...app.querySelectorAll('[data-focus-key]')].find(
      (element) => element.dataset.focusKey === focusedKey,
    );
    const target =
      focusTarget instanceof HTMLButtonElement && focusTarget.disabled
        ? app
        : focusTarget || app;
    target.focus({ preventScroll: true });
  }
}

subscribe(render);
render();

async function openBundledQuiz(id) {
  const state = getState();
  const subject = state.catalog.find(
    (item) => item.id === state.selectedSubjectId,
  );
  const chapter = subject?.chapters.find(
    (item) => item.id === state.selectedChapterId,
  );
  const entry = chapter?.quizzes.find((item) => item.id === id);
  if (!subject || !chapter || !entry || state.busy) return;
  setBusy(true);
  try {
    prepareQuiz(
      await loadBundledQuiz(entry, {
        id: entry.id,
        module: entry.module,
        subjectId: subject.id,
        chapterId: chapter.id,
      }),
    );
  } catch (error) {
    setLibraryError(
      error instanceof Error
        ? error.message
        : 'Le quiz ne peut pas être chargé.',
    );
  }
}

app.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const state = getState();
  switch (button.dataset.action) {
    case 'load-subject':
      selectSubject(button.dataset.subjectId);
      break;
    case 'load-chapter':
      selectChapter(button.dataset.chapterId);
      break;
    case 'load-quiz':
      void openBundledQuiz(button.dataset.quizId);
      break;
    case 'choose-level':
      chooseLevel(button.dataset.level);
      break;
    case 'start-quiz':
      startQuiz(state.selectedLevel);
      break;
    case 'review-mistakes':
      reviewMistakes();
      break;
    case 'back-to-levels':
      returnToLevels();
      break;
    case 'previous':
      goToQuestion(state.currentIndex - 1);
      break;
    case 'next':
      goToQuestion(state.currentIndex + 1);
      break;
    case 'finish':
      finishQuiz();
      break;
    case 'show-subjects':
      returnToSubjects();
      break;
    case 'show-chapters':
      returnToChapters();
      break;
    case 'show-quizzes':
      returnToQuizzes();
      break;
    default:
      break;
  }
});

app.addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;

  if (input.matches('[data-answer-id]')) selectAnswer(input.dataset.answerId);
});

try {
  const catalog = await loadQuizCatalog();
  setCatalog(catalog.subjects, catalog.errors);
} catch (error) {
  setCatalogError(
    error instanceof Error
      ? error.message
      : 'Le catalogue des questionnaires ne peut pas être chargé.',
  );
}
