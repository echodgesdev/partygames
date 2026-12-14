export const MIN_CHOICES = 2;
export const MAX_CHOICES = 6;
export const DEFAULT_POINTS = 10;

function questions(def) {
  return Array.isArray(def?.q) ? def.q : [];
}

export function validAnswers(def, state) {
  const q = questions(def);
  const a = state?.a;
  if (!Array.isArray(a) || a.length > q.length) return [];
  const fits = a.every((c, i) => Number.isInteger(c) && c >= 0 && c < (q[i]?.[1]?.length ?? 0));
  return fits ? a : [];
}

export function currentIndex(def, state) {
  return validAnswers(def, state).length;
}

export function isFinished(def, state) {
  const n = questions(def).length;
  return n > 0 && currentIndex(def, state) >= n;
}

export function score(def, state) {
  const q = questions(def);
  return validAnswers(def, state).reduce((sum, c, i) => sum + (c === q[i][2] ? q[i][3] : 0), 0);
}

export function showsAnswers(def) {
  return Boolean(def?.r);
}

export function isCorrect(def, index, choice) {
  const item = questions(def)[index];
  return Boolean(item) && Number.isInteger(choice) && choice === item[2];
}

export function correctCount(def, state) {
  return validAnswers(def, state).filter((c, i) => isCorrect(def, i, c)).length;
}

export function choiceLabel(letter, text, status) {
  const note = { ok: ', correct', bad: ', your answer, not correct', reveal: ', the right answer', picked: ', your answer' }[status] ?? '';
  return `${letter}: ${text}${note}`;
}

export function maxScore(def) {
  return questions(def).reduce((sum, item) => sum + item[3], 0);
}

export function validatePoints(points) {
  return Number.isInteger(points) && points > 0;
}

export const STARTERS = [
  ['How many days are in a leap year?', ['364', '365', '366', '367'], 2, 10],
  ['Which planet is closest to the Sun?', ['Venus', 'Mercury', 'Mars', 'Earth'], 1, 10],
  ['What is the capital of France?', ['Paris', 'Lyon', 'Nice', 'Rome'], 0, 10],
  ['How many sides does a hexagon have?', ['5', '6', '7', '8'], 1, 10],
  ['Which animal is the largest on Earth?', ['Elephant', 'Giraffe', 'Blue whale', 'Shark'], 2, 10],
  ['What color do you get when you mix blue and yellow?', ['Green', 'Purple', 'Orange', 'Brown'], 0, 10],
  ['How many continents are there?', ['5', '6', '7', '8'], 2, 10],
  ['What gas do plants use to make their food?', ['Oxygen', 'Nitrogen', 'Helium', 'Carbon dioxide'], 3, 15],
  ['Which is the longest river in Africa?', ['Nile', 'Congo', 'Niger', 'Thames'], 0, 15],
  ['Who painted the Mona Lisa?', ['Van Gogh', 'Picasso', 'Da Vinci', 'Monet'], 2, 15],
  ['What is the chemical symbol for gold?', ['Go', 'Au', 'Gd', 'Ag'], 1, 15],
  ['How many strings does a standard guitar have?', ['4', '5', '6', '8'], 2, 15],
  ['Which ocean is the largest?', ['Atlantic', 'Indian', 'Arctic', 'Pacific'], 3, 15],
  ['In which country are the pyramids of Giza?', ['Egypt', 'Mexico', 'Peru', 'India'], 0, 15],
  ['Who wrote Romeo and Juliet?', ['Dickens', 'Shakespeare', 'Austen', 'Tolkien'], 1, 15],
  ['What is the hardest natural substance?', ['Gold', 'Iron', 'Diamond', 'Quartz'], 2, 20],
  ['How many bones are in an adult human body?', ['106', '206', '306', '406'], 1, 20],
  ['Which planet has the most famous rings?', ['Jupiter', 'Mars', 'Saturn', 'Neptune'], 2, 20],
  ['What is the smallest prime number?', ['0', '1', '2', '3'], 2, 20],
  ['What is the capital of Australia?', ['Sydney', 'Canberra', 'Melbourne', 'Perth'], 1, 20],
];

export function mergeStarters(current, starters) {
  const norm = (q) => String(q?.[0] ?? '').trim().toLowerCase();
  const have = new Set(current.map(norm));
  const added = [];
  for (const q of starters) {
    if (have.has(norm(q))) continue;
    have.add(norm(q));
    added.push([q[0], [...q[1]], q[2], q[3]]);
  }
  return { items: [...current, ...added], added: added.length };
}

export function shareText(partyName, points, max) {
  const where = String(partyName ?? '').trim();
  return `I scored ${points} out of ${max} in trivia${where ? ` at ${where}` : ''} 🎉`;
}

// Questions answered out of all questions; 1 exactly when finished.
export function progress(def, state) {
  const n = questions(def).length;
  return n > 0 ? Math.min(currentIndex(def, state), n) / n : 0;
}
