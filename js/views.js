function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function notice(message) {
  return message
    ? `<p class="notice" role="alert">${escapeHtml(message)}</p>`
    : '';
}

function homeView(state) {
  const catalogContent =
    state.catalogStatus === 'loading'
      ? '<p class="empty-state">Chargement des questionnaires…</p>'
      : state.catalogStatus === 'error'
        ? `<p class="notice" role="alert">${escapeHtml(state.catalogError)}</p>`
        : state.catalog.length === 0
          ? '<p class="empty-state">Aucun questionnaire intégré. Vous pouvez importer un fichier JSON.</p>'
          : `<div class="quiz-list">${state.catalog
              .map(
                (entry) => `
                  <button
                    class="quiz-card"
                    type="button"
                    data-action="load-quiz"
                    data-quiz-id="${escapeHtml(entry.id)}"
                    data-focus-key="quiz-${escapeHtml(entry.id)}"
                    ${state.busy ? 'disabled' : ''}
                  >
                    <strong>${escapeHtml(entry.title)}</strong>
                    <span>${escapeHtml(entry.description || 'Ouvrir le questionnaire')}</span>
                  </button>
                `,
              )
              .join('')}</div>`;

  return `
    <section class="page-heading">
      <p class="eyebrow">Réviser simplement</p>
      <h1>Choisissez un questionnaire</h1>
      <p class="lead">Entraînez-vous à votre rythme ou ouvrez un questionnaire JSON depuis votre appareil.</p>
    </section>
    ${notice(state.homeError)}
    <div class="home-grid">
      <section class="panel" aria-labelledby="available-title">
        <h2 id="available-title">Questionnaires disponibles</h2>
        <p class="panel-intro">Sélectionnez un quiz pour commencer.</p>
        ${catalogContent}
      </section>
      <aside class="panel" aria-labelledby="import-title">
        <h2 id="import-title">Importer un fichier</h2>
        <p class="panel-intro">Les fichiers sont traités localement et ne sont jamais envoyés.</p>
        <form id="import-form">
          <label for="quiz-file">Questionnaire JSON</label>
          <input
            class="file-picker"
            id="quiz-file"
            name="quiz-file"
            type="file"
            accept=".json,application/json"
            required
            ${state.busy ? 'disabled' : ''}
          />
          <button
            class="button"
            type="submit"
            data-focus-key="import-submit"
            ${state.busy ? 'disabled' : ''}
          >
            ${state.busy ? 'Chargement…' : 'Charger le questionnaire'}
          </button>
        </form>
        <div class="setting-list" aria-label="Préférences du quiz">
          <label class="setting-label">
            <input
              type="checkbox"
              data-setting="shuffleQuestions"
              data-focus-key="setting-shuffle-questions"
              ${state.settings.shuffleQuestions ? 'checked' : ''}
            />
            <span>Mélanger les questions du prochain quiz</span>
          </label>
          <label class="setting-label">
            <input
              type="checkbox"
              data-setting="shuffleAnswers"
              data-focus-key="setting-shuffle-answers"
              ${state.settings.shuffleAnswers ? 'checked' : ''}
            />
            <span>Mélanger les réponses du prochain quiz</span>
          </label>
        </div>
      </aside>
    </div>
  `;
}

function quizView(state) {
  const { quiz, currentIndex } = state;
  const question = quiz.questions[currentIndex];
  const selected = state.answers[question.id] || [];
  const total = quiz.questions.length;
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === total - 1;
  const progress = ((currentIndex + 1) / total) * 100;
  const inputType = question.type === 'single' ? 'radio' : 'checkbox';

  return `
    <div class="quiz-topline">
      <span>Question <strong>${currentIndex + 1}</strong> sur ${total}</span>
      <span class="quiz-title">${escapeHtml(quiz.title || 'Questionnaire')}</span>
    </div>
    <div
      class="progress-track"
      role="progressbar"
      aria-label="Progression du quiz"
      aria-valuemin="1"
      aria-valuemax="${total}"
      aria-valuenow="${currentIndex + 1}"
    >
      <div class="progress-value" style="width: ${progress}%"></div>
    </div>
    <section class="question-card" aria-labelledby="question-title">
      <h1 id="question-title">${escapeHtml(question.question)}</h1>
      ${question.type === 'multi' ? '<p class="question-kind">Sélectionnez toutes les réponses correctes.</p>' : ''}
      <div class="answer-list">
        ${question.options
          .map(
            (option) => `
              <label class="answer-option" for="answer-${escapeHtml(option.id)}">
                <input
                  id="answer-${escapeHtml(option.id)}"
                  type="${inputType}"
                  name="answer"
                  value="${escapeHtml(option.id)}"
                  data-answer-id="${escapeHtml(option.id)}"
                  data-focus-key="answer-${escapeHtml(option.id)}"
                  ${selected.includes(option.id) ? 'checked' : ''}
                />
                <span class="answer-text">${escapeHtml(option.text)}</span>
              </label>
            `,
          )
          .join('')}
      </div>
    </section>
    <nav class="quiz-navigation" aria-label="Navigation entre les questions">
      <button
        class="button button-secondary"
        type="button"
        data-action="previous"
        data-focus-key="previous"
        ${isFirst ? 'disabled' : ''}
      >Précédent</button>
      ${
        isLast
          ? '<button class="button" type="button" data-action="finish" data-focus-key="finish">Terminer le quiz</button>'
          : '<button class="button" type="button" data-action="next" data-focus-key="next">Question suivante</button>'
      }
    </nav>
  `;
}

function resultCard(result, index) {
  const { question, selectedIds, correct } = result;
  const optionText = (id) =>
    question.options.find((option) => option.id === id)?.text || '';
  const selectedText = selectedIds.map(optionText);
  const correctText = question.correctIds.map(optionText);

  return `
    <article class="result-card">
      <h2>${index + 1}. ${escapeHtml(question.question)}</h2>
      <p class="result-status ${correct ? 'is-correct' : 'is-incorrect'}">
        ${correct ? 'Correct' : 'Incorrect'}
      </p>
      <div class="answer-review">
        <p>
          <strong>Votre réponse</strong>
          ${selectedText.length ? selectedText.map(escapeHtml).join(', ') : '<em>Sans réponse</em>'}
        </p>
        <p>
          <strong>Bonne réponse</strong>
          ${correctText.map(escapeHtml).join(', ')}
        </p>
      </div>
      ${
        question.explanation
          ? `<div class="explanation"><strong>Explication</strong><p>${escapeHtml(question.explanation)}</p></div>`
          : ''
      }
    </article>
  `;
}

function resultsView(state) {
  const { correctCount, total, results } = state.score;
  const percentage = total ? Math.round((correctCount / total) * 100) : 0;

  return `
    <section class="score-panel" aria-labelledby="results-title">
      <p id="results-title">Votre résultat</p>
      <p class="score-number">${correctCount} / ${total}</p>
      <p>${percentage} % de bonnes réponses</p>
    </section>
    <section aria-labelledby="review-title">
      <h1 id="review-title">Correction</h1>
      <div class="results-list">
        ${results.map(resultCard).join('')}
      </div>
    </section>
    <div class="results-actions">
      <button class="button" type="button" data-action="home" data-focus-key="home">
        Retour aux questionnaires
      </button>
    </div>
  `;
}

export function renderApp(state) {
  if (state.page === 'quiz' && state.quiz) return quizView(state);
  if (state.page === 'results' && state.score) return resultsView(state);
  return homeView(state);
}
