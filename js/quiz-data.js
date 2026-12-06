const CATALOG_URL = new URL('../data/catalogue.json', import.meta.url);
const MAX_OPTIONS_PER_QUESTION = 10;
const QUESTION_LEVELS = new Set([
  'essentiel',
  'approfondi',
  'ultra-exhaustif',
]);
const QUIZ_KEYS = new Set(['metadata', 'title', 'description', 'questions']);
const QUESTION_KEYS = new Set([
  'question',
  'theme',
  'level',
  'type',
  'options',
  'answer',
  'explanation',
]);
const METADATA_KEYS = new Set(['id', 'module', 'subjectId', 'chapterId']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStableId(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
}

function isNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function unknownKeys(value, allowed, location, errors) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      errors.push(`${location} : propriété inattendue « ${key} ».`);
    }
  }
}

function toIndices(answer) {
  return Array.isArray(answer) ? answer : [answer];
}

export function validateQuiz(raw, expectedMetadata = null) {
  if (!isRecord(raw)) {
    return { ok: false, errors: ['Le questionnaire doit être un objet JSON.'] };
  }

  const errors = [];
  unknownKeys(raw, QUIZ_KEYS, 'Questionnaire', errors);

  let metadata = null;
  if (raw.metadata !== undefined) {
    if (!isRecord(raw.metadata)) {
      errors.push('« metadata » doit être un objet.');
    } else {
      metadata = raw.metadata;
      unknownKeys(metadata, METADATA_KEYS, 'Métadonnées', errors);
      if (!isStableId(metadata.id)) {
        errors.push('Les métadonnées doivent contenir un identifiant de quiz valide.');
      }
      for (const field of ['module', 'subjectId', 'chapterId']) {
        if (!isNonEmptyText(metadata[field])) {
          errors.push(`Les métadonnées doivent contenir « ${field} » avec une valeur non vide.`);
        }
      }
      if (expectedMetadata) {
        for (const field of ['id', 'module', 'subjectId', 'chapterId']) {
          const value =
            field === 'module' && typeof metadata[field] === 'string'
              ? metadata[field].trim()
              : metadata[field];
          if (value !== expectedMetadata[field]) {
            errors.push(`La métadonnée « ${field} » ne correspond pas au catalogue.`);
          }
        }
      }
    }
  } else if (expectedMetadata) {
    errors.push('Le fichier intégré ne contient pas les métadonnées requises.');
  }

  for (const field of ['title', 'description']) {
    if (raw[field] !== undefined && typeof raw[field] !== 'string') {
      errors.push(`« ${field} » doit être du texte.`);
    }
  }

  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    errors.push('« questions » doit être un tableau non vide.');
    return { ok: false, errors };
  }

  const questions = [];

  raw.questions.forEach((rawQuestion, questionIndex) => {
    const location = `Question ${questionIndex + 1}`;
    if (!isRecord(rawQuestion)) {
      errors.push(`${location} doit être un objet.`);
      return;
    }

    const errorCountBefore = errors.length;
    unknownKeys(rawQuestion, QUESTION_KEYS, location, errors);

    if (
      typeof rawQuestion.question !== 'string' ||
      rawQuestion.question.trim().length === 0
    ) {
      errors.push(`${location} : « question » doit contenir du texte.`);
    }
    if (
      rawQuestion.theme !== undefined &&
      !isNonEmptyText(rawQuestion.theme)
    ) {
      errors.push(`${location} : « theme » doit contenir du texte non vide.`);
    }
    if (!QUESTION_LEVELS.has(rawQuestion.level)) {
      errors.push(
        `${location} : « level » doit être « essentiel », « approfondi » ou « ultra-exhaustif ».`,
      );
    }
    if (
      rawQuestion.type !== undefined &&
      !['single', 'multi'].includes(rawQuestion.type)
    ) {
      errors.push(`${location} : « type » doit être « single » ou « multi ».`);
    }
    if (!Array.isArray(rawQuestion.options)) {
      errors.push(`${location} : « options » doit être un tableau de chaînes.`);
    } else if (rawQuestion.options.length < 2) {
      errors.push(`${location} : fournissez au moins deux options textuelles non vides.`);
    } else if (rawQuestion.options.length > MAX_OPTIONS_PER_QUESTION) {
      errors.push(
        `${location} : le maximum est de ${MAX_OPTIONS_PER_QUESTION} options.`,
      );
    } else if (
      rawQuestion.options.some(
        (option) => typeof option !== 'string' || option.length === 0,
      )
    ) {
      errors.push(`${location} : fournissez au moins deux options textuelles non vides.`);
    }
    if (
      rawQuestion.explanation !== undefined &&
      typeof rawQuestion.explanation !== 'string'
    ) {
      errors.push(`${location} : « explanation » doit être du texte.`);
    }

    const answerValues = toIndices(rawQuestion.answer);
    if (
      answerValues.length === 0 ||
      answerValues.some(
        (answer) => !Number.isInteger(answer) || answer < 0,
      )
    ) {
      errors.push(`${location} : « answer » doit être un index ou un tableau d’index non vide.`);
    } else if (
      Array.isArray(rawQuestion.options) &&
      answerValues.some((answer) => answer >= rawQuestion.options.length)
    ) {
      errors.push(`${location} : un index de réponse ne correspond à aucune option.`);
    }

    const uniqueIndices = [...new Set(answerValues)];
    const type =
      rawQuestion.type ||
      (uniqueIndices.length > 1 ? 'multi' : 'single');
    if (
      type === 'single' &&
      answerValues.every(Number.isInteger) &&
      uniqueIndices.length !== 1
    ) {
      errors.push(`${location} : une question « single » doit avoir une seule bonne réponse.`);
    }

    if (errors.length !== errorCountBefore) return;

    const id = `q${questionIndex}`;
    const options = rawQuestion.options.map((text, optionIndex) => ({
      id: `${id}-o${optionIndex}`,
      text,
    }));

    questions.push({
      id,
      type,
      question: rawQuestion.question.trim(),
      theme: rawQuestion.theme?.trim() || undefined,
      level: rawQuestion.level,
      options,
      correctIds: uniqueIndices.map((index) => options[index].id),
      explanation: rawQuestion.explanation?.trim() || undefined,
    });
  });

  if (
    errors.length === 0 &&
    !questions.some((question) => question.level === 'essentiel')
  ) {
    errors.push('Un questionnaire doit contenir au moins une question « essentiel ».');
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    quiz: {
      id: metadata?.id,
      title: metadata?.module?.trim() || raw.title?.trim() || undefined,
      description: raw.description?.trim() || undefined,
      questions,
    },
  };
}

function validateCatalog(raw) {
  if (!isRecord(raw)) {
    throw new Error('Le catalogue doit être un objet JSON.');
  }

  const errors = [];
  unknownKeys(raw, new Set(['subjects']), 'Catalogue', errors);
  if (!Array.isArray(raw.subjects)) {
    throw new Error('« subjects » doit être un tableau.');
  }

  const subjectIds = new Set();
  const chapterIds = new Set();
  const quizIds = new Set();
  const subjects = [];

  raw.subjects.forEach((subject, subjectIndex) => {
    const subjectLabel = `Matière ${subjectIndex + 1}`;
    if (!isRecord(subject)) {
      errors.push(`${subjectLabel} ignorée : l’entrée doit être un objet.`);
      return;
    }

    const subjectErrors = [];
    unknownKeys(subject, new Set(['id', 'name', 'chapters']), subjectLabel, subjectErrors);
    if (!isStableId(subject.id) || subjectIds.has(subject.id)) {
      subjectErrors.push('identifiant invalide ou dupliqué');
    }
    if (!isNonEmptyText(subject.name)) {
      subjectErrors.push('nom manquant');
    }
    if (!Array.isArray(subject.chapters)) {
      subjectErrors.push('« chapters » doit être un tableau');
    }
    if (subjectErrors.length > 0) {
      errors.push(`${subjectLabel} ignorée : ${subjectErrors.join('; ')}.`);
      return;
    }

    subjectIds.add(subject.id);
    const chapters = [];
    subject.chapters.forEach((chapter, chapterIndex) => {
      const chapterLabel = `${subjectLabel}, chapitre ${chapterIndex + 1}`;
      if (!isRecord(chapter)) {
        errors.push(`${chapterLabel} ignoré : l’entrée doit être un objet.`);
        return;
      }

      const chapterErrors = [];
      unknownKeys(
        chapter,
        new Set(['id', 'name', 'quizzes']),
        chapterLabel,
        chapterErrors,
      );
      if (!isStableId(chapter.id) || chapterIds.has(chapter.id)) {
        chapterErrors.push('identifiant invalide ou dupliqué');
      }
      if (!isNonEmptyText(chapter.name)) {
        chapterErrors.push('nom manquant');
      }
      if (!Array.isArray(chapter.quizzes)) {
        chapterErrors.push('« quizzes » doit être un tableau');
      }
      if (chapterErrors.length > 0) {
        errors.push(`${chapterLabel} ignoré : ${chapterErrors.join('; ')}.`);
        return;
      }

      chapterIds.add(chapter.id);
      const quizzes = [];
      chapter.quizzes.forEach((quiz, quizIndex) => {
        const quizLabel = `${chapterLabel}, quiz ${quizIndex + 1}`;
        if (!isRecord(quiz)) {
          errors.push(`${quizLabel} ignoré : l’entrée doit être un objet.`);
          return;
        }

        const quizErrors = [];
        unknownKeys(quiz, new Set(['id', 'module', 'file']), quizLabel, quizErrors);
        if (!isStableId(quiz.id) || quizIds.has(quiz.id)) {
          quizErrors.push('identifiant invalide ou dupliqué');
        }
        if (!isNonEmptyText(quiz.module)) {
          quizErrors.push('nom de module manquant');
        }
        const expectedFile = `./quizzes/${subject.id}/${chapter.id}/${quiz.id}.json`;
        if (quiz.file !== expectedFile) {
          quizErrors.push(
            'le chemin du fichier doit suivre les identifiants de matière, chapitre et quiz',
          );
        }
        if (quizErrors.length > 0) {
          errors.push(`${quizLabel} ignoré : ${quizErrors.join('; ')}.`);
          return;
        }

        quizIds.add(quiz.id);
        quizzes.push({
          id: quiz.id,
          module: quiz.module.trim(),
          file: quiz.file,
        });
      });

      chapters.push({
        id: chapter.id,
        name: chapter.name.trim(),
        quizzes,
      });
    });

    subjects.push({
      id: subject.id,
      name: subject.name.trim(),
      chapters,
    });
  });

  return { subjects, errors };
}

async function fetchJson(url, label) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`${label} inaccessible (HTTP ${response.status}).`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${label} n’est pas un JSON valide.`);
  }
}

export async function loadQuizCatalog() {
  return validateCatalog(await fetchJson(CATALOG_URL, 'Le catalogue'));
}

export async function loadBundledQuiz(entry, expectedMetadata) {
  const url = new URL(entry.file, CATALOG_URL);
  const result = validateQuiz(
    await fetchJson(url, `Le quiz « ${entry.module} »`),
    expectedMetadata,
  );
  if (!result.ok) {
    throw new Error(result.errors.join(' '));
  }
  return result.quiz;
}
