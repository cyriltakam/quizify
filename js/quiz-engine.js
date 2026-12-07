function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

const previousQuestionOrders = new Map();
const previousOptionOrders = new Map();

function hasSameOrder(questions, ids) {
  return (
    questions.length === ids.length &&
    questions.every((question, index) => question.id === ids[index])
  );
}

function shuffleQuestionOptions(quizId, question) {
  const options = shuffled(question.options);
  const previousOrders = quizId && previousOptionOrders.get(quizId);
  const previousOrder = previousOrders?.get(question.id) ||
    question.options.map((option) => option.id);

  if (
    options.length > 1 &&
    options.every((option, index) => option.id === previousOrder[index])
  ) {
    [options[0], options[1]] = [options[1], options[0]];
  }

  if (quizId) {
    const orders = previousOrders || new Map();
    orders.set(
      question.id,
      options.map((option) => option.id),
    );
    previousOptionOrders.set(quizId, orders);
  }

  return { ...question, options };
}

export function shuffleQuiz(quiz) {
  const questions = shuffled(quiz.questions).map((question) =>
    shuffleQuestionOptions(quiz.id, question),
  );
  const previousOrder =
    (quiz.id && previousQuestionOrders.get(quiz.id)) ||
    quiz.questions.map((question) => question.id);

  if (questions.length > 1 && hasSameOrder(questions, previousOrder)) {
    [questions[0], questions[1]] = [questions[1], questions[0]];
  }

  if (quiz.id) {
    previousQuestionOrders.set(
      quiz.id,
      questions.map((question) => question.id),
    );
  }

  return { ...quiz, questions };
}

function sameSet(selected, correct) {
  if (selected.length !== correct.length) return false;
  const selectedSet = new Set(selected);
  return (
    selectedSet.size === selected.length &&
    correct.every((id) => selectedSet.has(id))
  );
}

export function scoreQuiz(quiz, answers) {
  const results = quiz.questions.map((question) => {
    const selectedIds = answers[question.id] || [];
    return {
      question,
      selectedIds: [...selectedIds],
      correct: sameSet(selectedIds, question.correctIds),
    };
  });

  return {
    correctCount: results.filter((result) => result.correct).length,
    total: results.length,
    results,
  };
}
