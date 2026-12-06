function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function shuffleQuiz(quiz, settings) {
  let questions = quiz.questions;

  if (settings.shuffleAnswers) {
    questions = questions.map((question) => ({
      ...question,
      options: shuffled(question.options),
    }));
  }

  if (settings.shuffleQuestions) {
    questions = shuffled(questions);
  }

  return questions === quiz.questions ? quiz : { ...quiz, questions };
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
