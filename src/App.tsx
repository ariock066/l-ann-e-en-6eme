import { useEffect, useState } from 'react';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { CourseView } from './components/CourseView';
import { GithubGuideView } from './components/GithubGuideView';
import { HomeView } from './components/HomeView';
import { LandingView } from './components/LandingView';
import { TopNav, type AppRoute } from './components/TopNav';
import { TrainingView } from './components/TrainingView';
import { getDomainIdForCompetency, type CompetencyId, type DomainId } from './data/curriculum';
import type { ExerciseQuestion } from './data/exercises';
import {
  DEFAULT_PROGRESS,
  LEGACY_STORAGE_KEY_V2,
  STORAGE_KEY,
  THEME_STORAGE_KEY,
  computeOverallCompletionPercent,
  computeValidationSummary,
  createEmptyScoreMap,
  deserializeProgress,
  recordQuizResult,
  serializeProgress,
  toggleChapterCompletion,
  type ProgressState,
  type ThemeMode,
} from './utils/learningEngine';

function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (
    cleaned === 'landing' ||
    cleaned === 'domaine-1' ||
    cleaned === 'domaine-2' ||
    cleaned === 'domaine-3' ||
    cleaned === 'domaine-4' ||
    cleaned === 'domaine-5' ||
    cleaned === '1.1' ||
    cleaned === '1.2' ||
    cleaned === '1.3' ||
    cleaned === '2.1' ||
    cleaned === '2.2' ||
    cleaned === '2.3' ||
    cleaned === '2.4' ||
    cleaned === '3.1' ||
    cleaned === '3.2' ||
    cleaned === '3.3' ||
    cleaned === '4.1' ||
    cleaned === '4.2' ||
    cleaned === '4.3' ||
    cleaned === '5.1' ||
    cleaned === '5.2' ||
    cleaned === 'entrainement-1' ||
    cleaned === 'entrainement-2' ||
    cleaned === 'entrainement-3' ||
    cleaned === 'entrainement-4' ||
    cleaned === 'entrainement-5' ||
    cleaned === 'guide-github'
  ) {
    return cleaned;
  }
  if (cleaned === 'entrainement') return 'entrainement-3';
  if (cleaned === 'accueil' || cleaned === 'domaines' || cleaned === '') return 'landing';
  return 'landing';
}

function getActiveDomainForRoute(route: AppRoute): DomainId | null {
  if (
    route === 'domaine-1' ||
    route === '1.1' ||
    route === '1.2' ||
    route === '1.3' ||
    route === 'entrainement-1'
  ) {
    return '1';
  }
  if (
    route === 'domaine-2' ||
    route === '2.1' ||
    route === '2.2' ||
    route === '2.3' ||
    route === '2.4' ||
    route === 'entrainement-2'
  ) {
    return '2';
  }
  if (
    route === 'domaine-3' ||
    route === '3.1' ||
    route === '3.2' ||
    route === '3.3' ||
    route === 'entrainement-3'
  ) {
    return '3';
  }
  if (
    route === 'domaine-4' ||
    route === '4.1' ||
    route === '4.2' ||
    route === '4.3' ||
    route === 'entrainement-4'
  ) {
    return '4';
  }
  if (
    route === 'domaine-5' ||
    route === '5.1' ||
    route === '5.2' ||
    route === 'entrainement-5'
  ) {
    return '5';
  }
  return null;
}

function isCompetencyRoute(route: AppRoute): route is CompetencyId {
  return (
    route === '1.1' ||
    route === '1.2' ||
    route === '1.3' ||
    route === '2.1' ||
    route === '2.2' ||
    route === '2.3' ||
    route === '2.4' ||
    route === '3.1' ||
    route === '3.2' ||
    route === '3.3' ||
    route === '4.1' ||
    route === '4.2' ||
    route === '4.3' ||
    route === '5.1' ||
    route === '5.2'
  );
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return 'light';
}

function loadInitialProgress(): ProgressState {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_PROGRESS,
      bestScoreByCompetency: createEmptyScoreMap(),
    };
  }
  const current = window.localStorage.getItem(STORAGE_KEY);
  if (current) {
    return deserializeProgress(current);
  }
  const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY_V2);
  if (legacy) {
    return deserializeProgress(legacy);
  }
  return deserializeProgress(null);
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : 'landing'
  );

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [progress, setProgress] = useState<ProgressState>(loadInitialProgress);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeProgress(progress));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [progress]);

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      window.location.hash = `#${nextRoute}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleChapter = (id: CompetencyId) => {
    setProgress((prev) => toggleChapterCompletion(prev, id));
  };

  const handleRecordQuizResult = (
    sessionQuestions: ExerciseQuestion[],
    resultsById: Record<string, boolean>
  ) => {
    setProgress((prev) => recordQuizResult(prev, sessionQuestions, resultsById));
  };

  const handleResetProgress = () => {
    setProgress({
      ...DEFAULT_PROGRESS,
      bestScoreByCompetency: createEmptyScoreMap(),
    });
    setConfirmReset(false);
  };

  const activeDomain = getActiveDomainForRoute(route);
  const val1 = computeValidationSummary(progress, '1');
  const val2 = computeValidationSummary(progress, '2');
  const val3 = computeValidationSummary(progress, '3');
  const val4 = computeValidationSummary(progress, '4');
  const val5 = computeValidationSummary(progress, '5');

  const topNavTotalScore =
    activeDomain === '1'
      ? val1.totalScore
      : activeDomain === '2'
        ? val2.totalScore
        : activeDomain === '3'
          ? val3.totalScore
          : activeDomain === '4'
            ? val4.totalScore
            : activeDomain === '5'
              ? val5.totalScore
              : val1.totalScore +
                val2.totalScore +
                val3.totalScore +
                val4.totalScore +
                val5.totalScore;
  const topNavTotalPossible =
    activeDomain === '1'
      ? val1.totalPossible
      : activeDomain === '2'
        ? val2.totalPossible
        : activeDomain === '3'
          ? val3.totalPossible
          : activeDomain === '4'
            ? val4.totalPossible
            : activeDomain === '5'
              ? val5.totalPossible
              : val1.totalPossible +
                val2.totalPossible +
                val3.totalPossible +
                val4.totalPossible +
                val5.totalPossible;
  const topNavValidatedCount =
    activeDomain === '1'
      ? val1.validatedPartsCount
      : activeDomain === '2'
        ? val2.validatedPartsCount
        : activeDomain === '3'
          ? val3.validatedPartsCount
          : activeDomain === '4'
            ? val4.validatedPartsCount
            : activeDomain === '5'
              ? val5.validatedPartsCount
              : val1.validatedPartsCount +
                val2.validatedPartsCount +
                val3.validatedPartsCount +
                val4.validatedPartsCount +
                val5.validatedPartsCount;
  const topNavValidatedTotal =
    activeDomain === '2' ? 4 : activeDomain === '5' ? 2 : activeDomain !== null ? 3 : 15;
  const topNavCtaRoute: AppRoute =
    activeDomain === '1'
      ? 'entrainement-1'
      : activeDomain === '2'
        ? 'entrainement-2'
        : activeDomain === '5'
          ? 'entrainement-5'
          : activeDomain === '4'
            ? 'entrainement-4'
            : activeDomain === '3'
              ? 'entrainement-3'
              : 'domaine-1';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <TopNav
        activeRoute={route}
        activeDomain={activeDomain}
        onNavigate={navigate}
        totalScore={topNavTotalScore}
        totalPossible={topNavTotalPossible}
        validatedPartsCount={topNavValidatedCount}
        validatedPartsTotal={topNavValidatedTotal}
        ctaRoute={topNavCtaRoute}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Workspace Toolbar: Domain Switcher + Light/Dark Switch */}
        <div
          className={`mb-6 flex flex-wrap items-center gap-3 ${
            activeDomain !== null ? 'justify-between' : 'justify-end'
          }`}
        >
          {activeDomain !== null && (
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:border-blue-300 dark:hover:border-blue-700 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Changer de domaine (1–5)</span>
            </button>
          )}

          <div
            role="group"
            aria-label="Choix du thème d’affichage"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Clair</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Sombre</span>
            </button>
          </div>
        </div>

        {route === 'landing' && <LandingView progress={progress} onNavigate={navigate} />}

        {route === 'domaine-1' && (
          <HomeView
            domainId="1"
            progress={progress}
            completionPercent={computeOverallCompletionPercent(progress, '1')}
            onNavigate={navigate}
          />
        )}

        {route === 'domaine-2' && (
          <HomeView
            domainId="2"
            progress={progress}
            completionPercent={computeOverallCompletionPercent(progress, '2')}
            onNavigate={navigate}
          />
        )}

        {route === 'domaine-3' && (
          <HomeView
            domainId="3"
            progress={progress}
            completionPercent={computeOverallCompletionPercent(progress, '3')}
            onNavigate={navigate}
          />
        )}

        {route === 'domaine-4' && (
          <HomeView
            domainId="4"
            progress={progress}
            completionPercent={computeOverallCompletionPercent(progress, '4')}
            onNavigate={navigate}
          />
        )}

        {route === 'domaine-5' && (
          <HomeView
            domainId="5"
            progress={progress}
            completionPercent={computeOverallCompletionPercent(progress, '5')}
            onNavigate={navigate}
          />
        )}

        {isCompetencyRoute(route) && (
          <CourseView
            competencyId={route}
            isCompleted={progress.completedChapters.includes(route)}
            partBestScore={progress.bestScoreByCompetency[route]}
            onToggleComplete={handleToggleChapter}
            onNavigate={navigate}
          />
        )}

        {route === 'entrainement-1' && (
          <TrainingView
            key="training-1"
            domainId="1"
            progress={progress}
            onRecordQuizResult={handleRecordQuizResult}
          />
        )}

        {route === 'entrainement-2' && (
          <TrainingView
            key="training-2"
            domainId="2"
            progress={progress}
            onRecordQuizResult={handleRecordQuizResult}
          />
        )}

        {route === 'entrainement-3' && (
          <TrainingView
            key="training-3"
            domainId="3"
            progress={progress}
            onRecordQuizResult={handleRecordQuizResult}
          />
        )}

        {route === 'entrainement-4' && (
          <TrainingView
            key="training-4"
            domainId="4"
            progress={progress}
            onRecordQuizResult={handleRecordQuizResult}
          />
        )}

        {route === 'entrainement-5' && (
          <TrainingView
            key="training-5"
            domainId="5"
            progress={progress}
            onRecordQuizResult={handleRecordQuizResult}
          />
        )}

        {route === 'guide-github' && <GithubGuideView onNavigate={navigate} />}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Atelier Numérique 6e · Référentiel CRCN / Pix —{' '}
            {activeDomain === '1' || (isCompetencyRoute(route) && getDomainIdForCompetency(route) === '1')
              ? 'Domaine 1 : Information et données'
              : activeDomain === '2' || (isCompetencyRoute(route) && getDomainIdForCompetency(route) === '2')
                ? 'Domaine 2 : Communication et collaboration'
                : activeDomain === '5' ||
                    (isCompetencyRoute(route) && getDomainIdForCompetency(route) === '5')
                  ? 'Domaine 5 : Environnement numérique'
                  : activeDomain === '4' ||
                      (isCompetencyRoute(route) && getDomainIdForCompetency(route) === '4')
                    ? 'Domaine 4 : Protection et sécurité'
                    : activeDomain === '3'
                      ? 'Domaine 3 : Création de contenus'
                      : 'Tous les domaines 1 à 5 disponibles'}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href="#guide-github"
              onClick={(e) => {
                e.preventDefault();
                navigate('guide-github');
              }}
              className="font-medium text-slate-700 dark:text-slate-300 underline-offset-4 hover:text-blue-700 dark:hover:text-blue-400 hover:underline"
            >
              Guide GitHub Pages
            </a>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="font-medium text-slate-600 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
              >
                Réinitialiser mes progrès
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-slate-700 dark:text-slate-300">Effacer la progression ?</span>
                <button
                  type="button"
                  onClick={handleResetProgress}
                  className="font-semibold text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                >
                  Oui, effacer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="font-medium text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
