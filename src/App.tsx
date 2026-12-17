// Coquille : thème, onglets, piles d'écrans, écrans plein écran
import { useEffect, useState } from 'react';
import { useStore } from './data/store';
import { Icon } from './ui/Icon';
import { NavCtx, type Nav, type Overlay, type Route, type Tab } from './ui/nav';
import { Toasts } from './ui/ui';
import { Onboarding } from './ui/screens/Onboarding';
import { HomeScreen } from './ui/screens/Home';
import { TrainScreen, ProgramDetail, ProgramDayView, NewProgram, ExerciseDetail, RoutineDetail } from './ui/screens/Train';
import { RunningScreen, RunWeekView, RunSessionView, NewPlan, PaceCalculator, LogRun, ImportActivities } from './ui/screens/Running';
import { NutritionScreen, RecipeDetail, RecipeLibrary, WeightView, RepasLink } from './ui/screens/Nutrition';
import { MeScreen, StatsView, HistoryView, SessionDetail, RecordsView, BadgesView, ProfileEdit, Integrations, SettingsView } from './ui/screens/Me';
import { WorkoutPlayer } from './ui/screens/Workout';
import { RoutinePlayer } from './ui/screens/RoutinePlayer';
import { CoachChat } from './ui/screens/Coach';
import { CloudBridge } from './sync/SyncPanel';
import { GoalsView } from './ui/screens/Goals';

const TABS: { k: Tab; label: string; icon: string }[] = [
  { k: 'accueil', label: 'Accueil', icon: 'home' },
  { k: 'entrainer', label: 'Entraîner', icon: 'dumbbell' },
  { k: 'running', label: 'Running', icon: 'run' },
  { k: 'nutrition', label: 'Nutrition', icon: 'leaf' },
  { k: 'moi', label: 'Moi', icon: 'user' },
];

function useTheme(theme: 'auto' | 'clair' | 'sombre') {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'sombre' || (theme === 'auto' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'sombre' : 'clair';
      document.documentElement.style.background = dark ? '#09090a' : '#f6f2ea';
      try { localStorage.setItem('kf-theme', theme); } catch { /* stockage indisponible */ }
      document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', dark ? 'black-translucent' : 'default');
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#09090a' : '#f6f2ea'));
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

function renderRoute(r: Route) {
  switch (r.k) {
    case 'program': return <ProgramDetail id={r.id} />;
    case 'programDay': return <ProgramDayView programId={r.programId} dayId={r.dayId} />;
    case 'newProgram': return <NewProgram />;
    case 'exercise': return <ExerciseDetail id={r.id} />;
    case 'routine': return <RoutineDetail id={r.id} />;
    case 'runWeek': return <RunWeekView index={r.index} />;
    case 'runSession': return <RunSessionView runId={r.runId} />;
    case 'newPlan': return <NewPlan goal={r.goal} targetSec={r.targetSec} weeks={r.weeks} />;
    case 'calc': return <PaceCalculator />;
    case 'logRun': return <LogRun planRunId={r.planRunId} sessionId={r.sessionId} />;
    case 'import': return <ImportActivities />;
    case 'recipe': return <RecipeDetail id={r.id} portions={r.portions} />;
    case 'recipes': return <RecipeLibrary />;
    case 'weight': return <WeightView />;
    case 'repas': return <RepasLink />;
    case 'stats': return <StatsView />;
    case 'history': return <HistoryView />;
    case 'session': return <SessionDetail id={r.id} />;
    case 'records': return <RecordsView />;
    case 'badges': return <BadgesView />;
    case 'profile': return <ProfileEdit />;
    case 'integrations': return <Integrations />;
    case 'settings': return <SettingsView />;
    case 'goals': return <GoalsView />;
  }
}

export default function App() {
  const { ready, profile, settings } = useStore();
  const [tab, setTab] = useState<Tab>('accueil');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({ accueil: [], entrainer: [], running: [], nutrition: [], moi: [] });
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  useTheme(settings.theme);

  const stack = stacks[tab];
  useEffect(() => { window.scrollTo(0, 0); }, [tab, stack.length]);

  if (!ready) return <div className="loader"><div className="mark" /></div>;
  if (!profile || !settings.onboarded) return (<><Onboarding /><Toasts /></>);

  const nav: Nav = {
    tab,
    go: (t, route) => { setTab(t); setStacks((s) => ({ ...s, [t]: route ? [route] : [] })); },
    push: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })),
    back: () => setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, -1) })),
    open: (o) => setOverlay(o),
    close: () => setOverlay(null),
  };
  const top = stack[stack.length - 1];

  return (
    <NavCtx.Provider value={nav}>
      <CloudBridge />
      <div className="app">
        {top ? (
          <div key={JSON.stringify(top)}>{renderRoute(top)}</div>
        ) : (
          <>
            {tab === 'accueil' && <HomeScreen />}
            {tab === 'entrainer' && <TrainScreen />}
            {tab === 'running' && <RunningScreen />}
            {tab === 'nutrition' && <NutritionScreen />}
            {tab === 'moi' && <MeScreen />}
          </>
        )}
        {!overlay && (
          <nav className="tabbar" aria-label="Navigation principale">
            {TABS.map((t) => (
              <button
                key={t.k}
                className={`tab ${tab === t.k ? 'on' : ''}`}
                aria-current={tab === t.k ? 'page' : undefined}
                onClick={() => { if (tab === t.k) setStacks((s) => ({ ...s, [t.k]: [] })); setTab(t.k); }}
              >
                <Icon name={t.icon} size={23} stroke={tab === t.k ? 2 : 1.6} />
                {t.label}
              </button>
            ))}
          </nav>
        )}
        {overlay?.kind === 'workout' && overlay.program && <WorkoutPlayer program={overlay.program} dayId={overlay.dayId!} />}
        {overlay?.kind === 'routine' && (overlay.routine || overlay.routineId) && <RoutinePlayer id={overlay.routineId} routine={overlay.routine} />}
        {overlay?.kind === 'coach' && <CoachChat />}
        <Toasts />
      </div>
    </NavCtx.Provider>
  );
}
