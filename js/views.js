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

function libraryWarnings(state) {
  if (state.catalogWarnings.length === 0) return '';
  return `
    <div class="notice" role="status">
      <strong>Certains éléments ou champs du catalogue posent problème :</strong>
      <ul>${state.catalogWarnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>
    </div>
  `;
}

function libraryView(state) {
  const subject = state.catalog.find(
    (item) => item.id === state.selectedSubjectId,
  );
  const chapter = subject?.chapters.find(
    (item) => item.id === state.selectedChapterId,
  );

  let title = 'Choisissez une matière';
  let intro = 'Sélectionnez une matière pour parcourir ses chapitres.';
  let content = '';
  let backButton = '';

  if (state.page === 'chapters') {
    title = subject?.name || 'Matière introuvable';
    intro = 'Choisissez un chapitre pour consulter ses quiz.';
    backButton = `
      <button class="button button-secondary" type="button" data-action="show-subjects">
        Toutes les matières
      </button>
    `;

    if (!subject) {
      content = '<p class="empty-state">Cette matière n’est plus disponible dans le catalogue.</p>';
    } else if (subject.chapters.length === 0) {
      content = '<p class="empty-state">Cette matière ne contient encore aucun chapitre ni quiz.</p>';
    } else {
      const quizCount = subject.chapters.reduce(
        (total, item) => total + item.quizzes.length,
        0,
      );
      content = `
        ${quizCount === 0 ? '<p class="empty-state">Cette matière ne contient encore aucun quiz.</p>' : ''}
        <div class="quiz-list">${subject.chapters
          .map(
            (item) => `
              <button
                class="quiz-card"
                type="button"
                data-action="load-chapter"
                data-chapter-id="${escapeHtml(item.id)}"
                data-focus-key="chapter-${escapeHtml(item.id)}"
              >
                <strong>${escapeHtml(item.name)}</strong>
                <span>${item.quizzes.length === 0 ? 'Aucun quiz pour le moment' : `${item.quizzes.length} quiz`}</span>
              </button>
            `,
          )
          .join('')}</div>
      `;
    }
  } else if (state.page === 'quizzes') {
    title = chapter?.name || 'Chapitre introuvable';
    intro = subject ? `Matière : ${subject.name}` : '';
    backButton = `
      <button class="button button-secondary" type="button" data-action="show-chapters">
        Retour aux chapitres
      </button>
    `;

    if (!chapter) {
      content = '<p class="empty-state">Ce chapitre n’est plus disponible dans le catalogue.</p>';
    } else if (chapter.quizzes.length === 0) {
      content = '<p class="empty-state">Ce chapitre ne contient encore aucun quiz.</p>';
    } else {
      content = `
        <div class="quiz-list">${chapter.quizzes
          .map(
            (item) => `
              <button
                class="quiz-card"
                type="button"
                data-action="load-quiz"
                data-quiz-id="${escapeHtml(item.id)}"
                data-focus-key="quiz-${escapeHtml(item.id)}"
                ${state.busy ? 'disabled' : ''}
              >
                <strong>${escapeHtml(item.module)}</strong>
                <span>${state.busy ? 'Chargement…' : 'Ouvrir le quiz'}</span>
              </button>
            `,
          )
          .join('')}</div>
      `;
    }
  } else if (state.catalogStatus === 'loading') {
    content = '<p class="empty-state">Chargement du catalogue…</p>';
  } else if (state.catalogStatus === 'error') {
    content = `<p class="notice" role="alert">${escapeHtml(state.catalogError)}</p>`;
  } else if (state.catalog.length === 0) {
    content = '<p class="empty-state">Aucune matière disponible dans le catalogue.</p>';
  } else {
    content = `
      <div class="quiz-list">${state.catalog
        .map((item) => {
          const quizCount = item.chapters.reduce(
            (total, chapterItem) => total + chapterItem.quizzes.length,
            0,
          );
          return `
            <button
              class="quiz-card"
              type="button"
              data-action="load-subject"
              data-subject-id="${escapeHtml(item.id)}"
              data-focus-key="subject-${escapeHtml(item.id)}"
            >
              <strong>${escapeHtml(item.name)}</strong>
              <span>${quizCount === 0 ? 'Aucun quiz disponible pour le moment' : `${item.chapters.length} chapitre(s)`}</span>
            </button>
          `;
        })
        .join('')}</div>
    `;
  }

  const libraryContent = `
    <section class="page-heading">
      <p class="eyebrow">Réviser simplement</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="lead">${escapeHtml(intro)}</p>
      ${backButton}
    </section>
    ${notice(state.libraryError)}
    ${libraryWarnings(state)}
    <section class="panel" aria-label="${escapeHtml(title)}">
      ${content}
    </section>
  `;

  return libraryContent;
}

function levelSelectionView(state) {
  const { quiz } = state;
  const essentialCount = quiz.questions.filter(
    (question) => question.level === 'essentiel',
  ).length;
  const advancedCount =
    essentialCount +
    quiz.questions.filter((question) => question.level === 'approfondi')
      .length;
  const levels = [
    {
      id: 'essentiel',
      name: 'Essentiel',
      description: 'Les notions incontournables pour réviser.',
      tag: 'Les indispensables',
      count: essentialCount,
      icon: '<circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2" />',
    },
    {
      id: 'approfondi',
      name: 'Approfondi',
      description: 'Les notions clés et de quoi aller plus loin.',
      tag: 'Pour progresser',
      count: advancedCount,
      icon: '<path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" />',
    },
    {
      id: 'ultra-exhaustif',
      name: 'Ultra-exhaustif',
      description: 'Tout le contenu pour une révision complète.',
      tag: 'Tout le quiz',
      count: quiz.questions.length,
      icon: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" />',
    },
  ];

  return `
    <section class="page-heading">
      <p class="eyebrow">Votre parcours</p>
      <h1>${escapeHtml(quiz.title || 'Questionnaire')}</h1>
      <p class="lead">Choisissez le niveau qui correspond au temps que vous souhaitez consacrer à cette révision.</p>
      <button class="button button-secondary" type="button" data-action="show-quizzes">
        Retour aux quiz
      </button>
    </section>
    <section class="panel level-selection-panel" aria-labelledby="level-selection-title">
      <h2 id="level-selection-title">Quel niveau souhaitez-vous travailler ?</h2>
      <p class="panel-intro">Chaque niveau inclut les questions du précédent.</p>
      <div class="quiz-level-list">
        ${levels
          .map(
            (level) => `
              <button
                class="level-card level-card--${level.id}"
                type="button"
                data-action="choose-level"
                data-level="${level.id}"
                data-focus-key="level-${level.id}"
              >
                <span class="level-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">${level.icon}</svg>
                </span>
                <span class="level-card-content">
                  <span class="level-card-heading">
                    <strong>${level.name}</strong>
                    <span class="level-card-arrow" aria-hidden="true">→</span>
                  </span>
                  <span class="level-card-description">${level.description}</span>
                  ${
                    Number.isInteger(
                      state.quizProgress?.[quiz.id]?.[level.id],
                    )
                      ? `
                        <span class="level-card-progress">
                          <span class="level-card-progress-heading">
                            <span>Dernier résultat</span>
                            <strong>${state.quizProgress[quiz.id][level.id]} %</strong>
                          </span>
                          <span
                            class="level-card-progress-track"
                            role="progressbar"
                            aria-label="Dernier résultat : ${level.name}"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow="${state.quizProgress[quiz.id][level.id]}"
                            aria-valuetext="${state.quizProgress[quiz.id][level.id]} %"
                          >
                            <span
                              class="level-card-progress-value"
                              style="width: ${state.quizProgress[quiz.id][level.id]}%"
                            ></span>
                          </span>
                        </span>
                      `
                      : ''
                  }
                  <span class="level-card-footer">
                    <span class="level-card-count">${level.count} question${level.count === 1 ? '' : 's'}</span>
                    <span class="level-card-tag">${level.tag}</span>
                  </span>
                </span>
              </button>
            `,
          )
          .join('')}
      </div>
    </section>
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
      ${question.theme ? `<span class="question-theme">${escapeHtml(question.theme)}</span>` : ''}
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

function levelOptionsView(state) {
  const { quiz, selectedLevel } = state;
  const levelNames = {
    essentiel: 'Essentiel',
    approfondi: 'Approfondi',
    'ultra-exhaustif': 'Ultra-exhaustif',
  };
  const mistakes = state.quizMistakes[quiz.id]?.[selectedLevel] || [];
  const questionIds = new Set(
    quiz.questions
      .filter((question) => {
        if (selectedLevel === 'essentiel') return question.level === 'essentiel';
        if (selectedLevel === 'approfondi') {
          return ['essentiel', 'approfondi'].includes(question.level);
        }
        return true;
      })
      .map((question) => question.id),
  );
  const mistakeCount = mistakes.filter((entry) =>
    questionIds.has(entry.questionId),
  ).length;
  const choiceDescription =
    mistakeCount > 0
      ? `Vous aviez ${mistakeCount} question${mistakeCount === 1 ? '' : 's'} à revoir. Choisissez de relire vos erreurs ou de retenter le quiz.`
      : 'Aucune erreur n’a encore été enregistrée pour ce niveau. Terminez une tentative pour créer vos fiches de révision.';

  return `
    <section class="page-heading">
      <p class="eyebrow">${escapeHtml(levelNames[selectedLevel])}</p>
      <h1>Comment souhaitez-vous réviser ?</h1>
      <p class="lead">${escapeHtml(choiceDescription)}</p>
    </section>
    <section class="panel review-options-panel" aria-label="Choix de révision">
      <div class="review-choice-list">
        <button class="button" type="button" data-action="review-mistakes" data-focus-key="review-mistakes" ${mistakeCount === 0 ? 'disabled' : ''}>
          Revoir mes erreurs (${mistakeCount})
        </button>
        <button class="button button-secondary" type="button" data-action="start-quiz" data-focus-key="start-quiz">
          ${mistakeCount > 0 ? 'Retenter ma chance' : 'Commencer le quiz'}
        </button>
      </div>
      <button class="button button-secondary review-back-button" type="button" data-action="back-to-levels">
        Retour aux niveaux
      </button>
    </section>
  `;
}

function mistakeReviewView(state) {
  const { quiz, selectedLevel } = state;
  const storedMistakes = state.quizMistakes[quiz.id]?.[selectedLevel] || [];
  const questions = new Map(
    quiz.questions.map((question) => [question.id, question]),
  );
  const results = storedMistakes
    .map((mistake) => ({
      question: questions.get(mistake.questionId),
      selectedIds: mistake.selectedIds,
      correct: false,
    }))
    .filter((result) => result.question);

  return `
    <section class="page-heading">
      <p class="eyebrow">Révision ciblée</p>
      <h1>Vos erreurs à revoir</h1>
      <p class="lead">${results.length} question${results.length === 1 ? '' : 's'} à revoir pour le niveau ${escapeHtml(selectedLevel)}.</p>
    </section>
    <section class="results-list" aria-label="Questions à réviser">
      ${results.map(resultCard).join('')}
    </section>
    <div class="results-actions review-actions">
      <button class="button" type="button" data-action="start-quiz" data-focus-key="start-quiz">
        Retenter ma chance
      </button>
      <button class="button button-secondary" type="button" data-action="back-to-levels">
        Retour aux niveaux
      </button>
    </div>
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
      <button class="button" type="button" data-action="show-quizzes" data-focus-key="show-quizzes">
        Retour aux quiz
      </button>
    </div>
  `;
}

export function renderApp(state) {
  if (state.page === 'level-selection' && state.quiz) {
    return levelSelectionView(state);
  }
  if (state.page === 'level-options' && state.quiz) {
    return levelOptionsView(state);
  }
  if (state.page === 'mistake-review' && state.quiz) {
    return mistakeReviewView(state);
  }
  if (state.page === 'quiz' && state.quiz) return quizView(state);
  if (state.page === 'results' && state.score) return resultsView(state);
  return libraryView(state);
}
