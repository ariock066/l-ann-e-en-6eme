import type { CompetencyId, DomainId } from '../data/curriculum';
import { EXERCISES, type ExerciseQuestion } from '../data/exercises';

export const QUESTIONS_PER_PART = 15;
export const PART_VALIDATION_THRESHOLD = 12; // 12/15 = 80%
export const QUESTIONS_PER_DOMAIN = 45; // Default 3-part domain (3 parts x 15 questions)
export const TOTAL_QUESTIONS = EXERCISES.length; // 225 (45 in D1 + 60 in D2 + 45 in D3 + 45 in D4 + 30 in D5)

export const ALL_COMPETENCY_IDS: CompetencyId[] = [
  '1.1',
  '1.2',
  '1.3',
  '2.1',
  '2.2',
  '2.3',
  '2.4',
  '3.1',
  '3.2',
  '3.3',
  '4.1',
  '4.2',
  '4.3',
  '5.1',
  '5.2',
];

export const DOMAIN_COMPETENCIES: Record<DomainId, CompetencyId[]> = {
  '1': ['1.1', '1.2', '1.3'],
  '2': ['2.1', '2.2', '2.3', '2.4'],
  '3': ['3.1', '3.2', '3.3'],
  '4': ['4.1', '4.2', '4.3'],
  '5': ['5.1', '5.2'],
};

export interface ProgressState {
  completedChapters: CompetencyId[];
  bestScoreByCompetency: Record<CompetencyId, number>;
  bestScore: number; // Total across all domains (out of 225)
  bestTotal: number;
  answeredCorrectIds: string[];
  attemptsCount: number;
  lastUpdated: string | null;
}

export const STORAGE_KEY = 'atelier-numerique-6e-crcn-v3';
export const LEGACY_STORAGE_KEY_V2 = 'atelier-numerique-6e-crcn-d3-v2';
export const THEME_STORAGE_KEY = 'atelier-numerique-6e-theme-v1';

export type ThemeMode = 'light' | 'dark';

export function createEmptyScoreMap(): Record<CompetencyId, number> {
  return {
    '1.1': 0,
    '1.2': 0,
    '1.3': 0,
    '2.1': 0,
    '2.2': 0,
    '2.3': 0,
    '2.4': 0,
    '3.1': 0,
    '3.2': 0,
    '3.3': 0,
    '4.1': 0,
    '4.2': 0,
    '4.3': 0,
    '5.1': 0,
    '5.2': 0,
  };
}

export const DEFAULT_PROGRESS: ProgressState = {
  completedChapters: [],
  bestScoreByCompetency: createEmptyScoreMap(),
  bestScore: 0,
  bestTotal: TOTAL_QUESTIONS,
  answeredCorrectIds: [],
  attemptsCount: 0,
  lastUpdated: null,
};

export function isChoiceCorrect(question: ExerciseQuestion, answer: number | number[]): boolean {
  if (question.type === 'order') {
    if (!Array.isArray(answer) || answer.length !== question.correctOrder.length) {
      return false;
    }
    return question.correctOrder.every((expectedIdx, pos) => answer[pos] === expectedIdx);
  }
  return typeof answer === 'number' && answer === question.correctIndex;
}

export function filterExercises(
  questions: ExerciseQuestion[],
  filter: 'all' | CompetencyId,
  domainId: DomainId = '3'
): ExerciseQuestion[] {
  if (filter === 'all') {
    const allowed = DOMAIN_COMPETENCIES[domainId];
    return questions.filter((q) => allowed.includes(q.competency));
  }
  return questions.filter((q) => q.competency === filter);
}

/**
 * Pure Fisher-Yates shuffle returning a new array without mutating input.
 */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export interface RandomizedSession {
  partOrder: CompetencyId[];
  questions: ExerciseQuestion[];
}

/**
 * Shuffles options for 'qcm' and 'scenario' questions and updates `correctIndex`
 * to match the new position of the correct answer.
 * Keeps 'boolean' ('Vrai' / 'Faux') in natural order.
 */
export function randomizeQuestionOptions(
  question: ExerciseQuestion,
  rng: () => number = Math.random
): ExerciseQuestion {
  if (question.type === 'qcm' || question.type === 'scenario') {
    const tagged = question.options.map((text, idx) => ({
      text,
      isCorrect: idx === question.correctIndex,
    }));
    const shuffled = shuffleArray(tagged, rng);
    return {
      ...question,
      options: shuffled.map((item) => item.text),
      correctIndex: shuffled.findIndex((item) => item.isCorrect),
    };
  }
  return question;
}

/**
 * Returns an initial shuffled index array for 'order' questions that is
 * guaranteed not to match `correctOrder` already.
 */
export function getInitialOrderIndices(
  question: ExerciseQuestion,
  rng: () => number = Math.random
): number[] {
  if (question.type !== 'order') {
    return [0, 1, 2, 3];
  }
  const base = question.items.map((_, idx) => idx);
  if (base.length <= 1) return base;

  let candidate = shuffleArray(base, rng);
  let guard = 0;
  while (
    candidate.every((val, pos) => val === question.correctOrder[pos]) &&
    guard < 10
  ) {
    candidate = shuffleArray(base, rng);
    guard += 1;
  }
  // Deterministic swap fallback if rng produced solved order repeatedly
  if (candidate.every((val, pos) => val === question.correctOrder[pos])) {
    const tmp = candidate[0];
    candidate[0] = candidate[1];
    candidate[1] = tmp;
  }
  return candidate;
}

/**
 * Builds a randomized quiz session for a specific domain (or single competency):
 * - When filter === 'all', shuffles the order of the parts of `domainId` (3 parts in D1/D3/D4, 4 parts in D2, 2 parts in D5)
 *   AND shuffles all 15 questions inside each part.
 * - When filter is a specific part, shuffles the 15 questions of that part.
 * - Randomizes the answer choices of every QCM / scenario question.
 */
export function buildRandomizedSession(
  questions: ExerciseQuestion[],
  filter: 'all' | CompetencyId,
  rng: () => number = Math.random,
  domainId: DomainId = '3'
): RandomizedSession {
  if (filter !== 'all') {
    const partQuestions = shuffleArray(
      questions.filter((q) => q.competency === filter),
      rng
    ).map((q) => randomizeQuestionOptions(q, rng));
    return {
      partOrder: [filter],
      questions: partQuestions,
    };
  }

  const partOrder = shuffleArray<CompetencyId>(DOMAIN_COMPETENCIES[domainId], rng);
  const orderedQuestions: ExerciseQuestion[] = [];

  for (const partId of partOrder) {
    const partQuestions = shuffleArray(
      questions.filter((q) => q.competency === partId),
      rng
    ).map((q) => randomizeQuestionOptions(q, rng));
    orderedQuestions.push(...partQuestions);
  }

  return {
    partOrder,
    questions: orderedQuestions,
  };
}

export interface PartValidationStatus {
  competency: CompetencyId;
  bestScore: number;
  total: number;
  percentage: number;
  validated: boolean;
}

export interface TotalValidationSummary {
  domainId: DomainId;
  byPart: Record<CompetencyId, PartValidationStatus>;
  validatedPartsCount: number;
  totalScore: number;
  totalPossible: number;
  totalPercentage: number;
  allValidated: boolean;
}

export function computeValidationSummary(
  state: ProgressState,
  domainId: DomainId = '3'
): TotalValidationSummary {
  const byPart = {} as Record<CompetencyId, PartValidationStatus>;

  for (const part of ALL_COMPETENCY_IDS) {
    const total = EXERCISES.filter((q) => q.competency === part).length || QUESTIONS_PER_PART;
    const score = Math.min(total, Math.max(0, state.bestScoreByCompetency[part] ?? 0));
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const validated = score >= PART_VALIDATION_THRESHOLD;
    byPart[part] = {
      competency: part,
      bestScore: score,
      total,
      percentage,
      validated,
    };
  }

  const domainParts = DOMAIN_COMPETENCIES[domainId];
  let validatedPartsCount = 0;
  let totalScore = 0;
  let totalPossible = 0;

  for (const part of domainParts) {
    const status = byPart[part];
    if (status.validated) {
      validatedPartsCount += 1;
    }
    totalScore += status.bestScore;
    totalPossible += status.total;
  }

  const totalPercentage = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;

  return {
    domainId,
    byPart,
    validatedPartsCount,
    totalScore,
    totalPossible,
    totalPercentage,
    allValidated: validatedPartsCount === domainParts.length,
  };
}

export interface ScoreBreakdown {
  totalCorrect: number;
  totalQuestions: number;
  percentage: number;
  byCompetency: Record<
    CompetencyId,
    { correct: number; total: number; percentage: number; validated: boolean }
  >;
}

export function computeScoreSummary(
  questions: ExerciseQuestion[],
  resultsById: Record<string, boolean>
): ScoreBreakdown {
  const counts = {} as Record<CompetencyId, { correct: number; total: number }>;
  for (const id of ALL_COMPETENCY_IDS) {
    counts[id] = { correct: 0, total: 0 };
  }

  let totalCorrect = 0;

  for (const q of questions) {
    counts[q.competency].total += 1;
    if (resultsById[q.id] === true) {
      totalCorrect += 1;
      counts[q.competency].correct += 1;
    }
  }

  const byCompetency = {} as ScoreBreakdown['byCompetency'];
  for (const part of ALL_COMPETENCY_IDS) {
    const { correct, total } = counts[part];
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
    byCompetency[part] = {
      correct,
      total,
      percentage,
      validated: total >= QUESTIONS_PER_PART && correct >= PART_VALIDATION_THRESHOLD,
    };
  }

  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  return {
    totalCorrect,
    totalQuestions,
    percentage,
    byCompetency,
  };
}

export function toggleChapterCompletion(
  state: ProgressState,
  chapterId: CompetencyId
): ProgressState {
  const exists = state.completedChapters.includes(chapterId);
  const completedChapters = exists
    ? state.completedChapters.filter((id) => id !== chapterId)
    : [...state.completedChapters, chapterId];

  return {
    ...state,
    completedChapters,
    lastUpdated: new Date().toISOString(),
  };
}

export function recordQuizResult(
  state: ProgressState,
  sessionQuestions: ExerciseQuestion[],
  resultsById: Record<string, boolean>
): ProgressState {
  const summary = computeScoreSummary(sessionQuestions, resultsById);
  const correctIds = Object.entries(resultsById)
    .filter(([, ok]) => ok)
    .map(([id]) => id);
  const uniqueCorrect = Array.from(new Set([...state.answeredCorrectIds, ...correctIds]));

  const nextByCompetency = { ...state.bestScoreByCompetency };
  for (const part of ALL_COMPETENCY_IDS) {
    const partStat = summary.byCompetency[part];
    if (partStat.total > 0) {
      nextByCompetency[part] = Math.max(nextByCompetency[part] ?? 0, partStat.correct);
    }
  }

  const nextTotalBest = ALL_COMPETENCY_IDS.reduce(
    (sum, part) => sum + (nextByCompetency[part] ?? 0),
    0
  );

  return {
    ...state,
    bestScoreByCompetency: nextByCompetency,
    bestScore: Math.max(state.bestScore, nextTotalBest),
    bestTotal: EXERCISES.length,
    answeredCorrectIds: uniqueCorrect,
    attemptsCount: state.attemptsCount + 1,
    lastUpdated: new Date().toISOString(),
  };
}

export function serializeProgress(state: ProgressState): string {
  return JSON.stringify(state);
}

export function deserializeProgress(raw: string | null): ProgressState {
  if (!raw) {
    return {
      ...DEFAULT_PROGRESS,
      bestScoreByCompetency: createEmptyScoreMap(),
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const completedChapters = Array.isArray(parsed.completedChapters)
      ? parsed.completedChapters.filter((id): id is CompetencyId =>
          ALL_COMPETENCY_IDS.includes(id as CompetencyId)
        )
      : [];
    const answeredCorrectIds = Array.isArray(parsed.answeredCorrectIds)
      ? parsed.answeredCorrectIds.filter((id): id is string => typeof id === 'string')
      : [];

    const rawByComp = parsed.bestScoreByCompetency;
    const bestScoreByCompetency = createEmptyScoreMap();
    for (const id of ALL_COMPETENCY_IDS) {
      const val = rawByComp?.[id];
      if (typeof val === 'number' && val >= 0) {
        bestScoreByCompetency[id] = Math.min(QUESTIONS_PER_PART, val);
      }
    }

    const summedScore = ALL_COMPETENCY_IDS.reduce(
      (sum, part) => sum + bestScoreByCompetency[part],
      0
    );

    return {
      completedChapters,
      bestScoreByCompetency,
      bestScore:
        typeof parsed.bestScore === 'number' && parsed.bestScore >= 0
          ? Math.max(parsed.bestScore, summedScore)
          : summedScore,
      bestTotal: EXERCISES.length,
      answeredCorrectIds,
      attemptsCount:
        typeof parsed.attemptsCount === 'number' && parsed.attemptsCount >= 0
          ? parsed.attemptsCount
          : 0,
      lastUpdated: typeof parsed.lastUpdated === 'string' ? parsed.lastUpdated : null,
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      bestScoreByCompetency: createEmptyScoreMap(),
    };
  }
}

export function computeOverallCompletionPercent(
  state: ProgressState,
  domainId: DomainId = '3'
): number {
  const domainParts = DOMAIN_COMPETENCIES[domainId];
  const completedInDomain = domainParts.filter((id) =>
    state.completedChapters.includes(id)
  ).length;
  const chapterRatio = completedInDomain / domainParts.length;
  const validation = computeValidationSummary(state, domainId);
  const quizRatio =
    validation.totalPossible > 0 ? validation.totalScore / validation.totalPossible : 0;
  return Math.round((chapterRatio * 0.4 + quizRatio * 0.6) * 100);
}
