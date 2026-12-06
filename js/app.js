import {
  loadBundledQuiz,
  loadImportedQuiz,
  loadQuizCatalog,
} from './quiz-data.js';
import {
  finishQuiz,
  getState,
  goToQuestion,
  returnHome,
  selectAnswer,
  setBusy,
  setCatalog,
  setCatalogError,
  setHomeError,
  startQuiz,
  subscribe,
  updateSetting,
} from './state.js';
import { renderApp } from './views.js';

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
  const entry = getState().catalog.find((item) => item.id === id);
  if (!entry || getState().busy) return;
  setBusy(true);
  try {
    startQuiz(await loadBundledQuiz(entry));
  } catch (error) {
    setHomeError(
      error instanceof Error
        ? error.message
        : 'Le questionnaire ne peut pas être chargé.',
    );
  }
}

app.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const state = getState();
  switch (button.dataset.action) {
    case 'load-quiz':
      void openBundledQuiz(button.dataset.quizId);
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
    case 'home':
      returnHome();
      break;
    default:
      break;
  }
});

app.addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;

  if (input.matches('[data-answer-id]')) {
    selectAnswer(input.dataset.answerId);
  } else if (input.matches('[data-setting]')) {
    updateSetting(input.dataset.setting, input.checked);
  }
});

app.addEventListener('submit', async (event) => {
  if (
    !(event.target instanceof HTMLFormElement) ||
    event.target.id !== 'import-form'
  ) {
    return;
  }
  event.preventDefault();

  const fileInput = event.target.elements.namedItem('quiz-file');
  const file = fileInput?.files?.[0];
  if (!file || getState().busy) return;

  setBusy(true);
  const result = await loadImportedQuiz(file);
  if (result.ok) {
    startQuiz(result.quiz);
  } else {
    setHomeError(result.errors.join(' '));
  }
});

try {
  setCatalog(await loadQuizCatalog());
} catch (error) {
  setCatalogError(
    error instanceof Error
      ? error.message
      : 'Le catalogue des questionnaires ne peut pas être chargé.',
  );
}
