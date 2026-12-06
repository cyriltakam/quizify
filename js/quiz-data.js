const CATALOG_URL = new URL('../data/index.json', import.meta.url);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_QUESTIONS = 200;
const MAX_OPTIONS_PER_QUESTION = 10;
const QUIZ_KEYS = new Set(['title', 'description', 'questions']);
const QUESTION_KEYS = new Set([
  'question',
  'type',
  'options',
  'answer',
  'explanation',
]);
const CATALOG_KEYS = new Set(['id', 'title', 'description', 'file']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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

export function validateQuiz(raw) {
  if (!isRecord(raw)) {
    return { ok: false, errors: ['Le questionnaire doit être un objet JSON.'] };
  }

  const errors = [];
  unknownKeys(raw, QUIZ_KEYS, 'Questionnaire', errors);

  for (const field of ['title', 'description']) {
    if (raw[field] !== undefined && typeof raw[field] !== 'string') {
      errors.push(`« ${field} » doit être du texte.`);
    }
  }

  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    errors.push('« questions » doit être un tableau non vide.');
    return { ok: false, errors };
  }
  if (raw.questions.length > MAX_QUESTIONS) {
    return {
      ok: false,
      errors: [`Un questionnaire ne peut pas contenir plus de ${MAX_QUESTIONS} questions.`],
    };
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
      options,
      correctIds: uniqueIndices.map((index) => options[index].id),
      explanation: rawQuestion.explanation?.trim() || undefined,
    });
  });

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    quiz: {
      title: raw.title?.trim() || undefined,
      description: raw.description?.trim() || undefined,
      questions,
    },
  };
}

function validateCatalog(raw) {
  if (!Array.isArray(raw)) {
    throw new Error('Le catalogue des questionnaires doit être un tableau JSON.');
  }

  const ids = new Set();
  return raw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`L’entrée ${index + 1} du catalogue doit être un objet.`);
    }
    const errors = [];
    unknownKeys(entry, CATALOG_KEYS, `Entrée ${index + 1}`, errors);
    if (errors.length > 0) throw new Error(errors.join(' '));
    const validId =
      typeof entry.id === 'string' &&
      /^[a-z0-9][a-z0-9-]*$/.test(entry.id) &&
      !ids.has(entry.id);
    const validFile =
      typeof entry.file === 'string' &&
      /^\.[/][a-z0-9][a-z0-9-]*\.json$/i.test(entry.file);
    if (
      !validId ||
      typeof entry.title !== 'string' ||
      entry.title.trim().length === 0 ||
      (entry.description !== undefined &&
        typeof entry.description !== 'string') ||
      !validFile
    ) {
      throw new Error(`L’entrée ${index + 1} du catalogue contient des champs invalides.`);
    }
    ids.add(entry.id);
    return {
      id: entry.id,
      title: entry.title.trim(),
      description: entry.description?.trim() || '',
      file: entry.file,
    };
  });
}

async function fetchJson(url, label) {
  const response = await fetch(url);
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

export async function loadBundledQuiz(entry) {
  const url = new URL(entry.file, CATALOG_URL);
  const result = validateQuiz(await fetchJson(url, `Le questionnaire « ${entry.title} »`));
  if (!result.ok) {
    throw new Error(result.errors.join(' '));
  }
  return result.quiz;
}

export async function loadImportedQuiz(file) {
  if (!file || !file.name.toLowerCase().endsWith('.json')) {
    return { ok: false, errors: ['Choisissez un fichier .json.'] };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, errors: ['Le fichier dépasse la limite de 5 Mo.'] };
  }

  let raw;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return { ok: false, errors: ['Le fichier est illisible ou son contenu JSON est invalide.'] };
  }
  return validateQuiz(raw);
}
