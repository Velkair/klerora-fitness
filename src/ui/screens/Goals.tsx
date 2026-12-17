// Mes objectifs : tous les chiffres modifiables (objectif principal, course, cibles de la semaine, nutrition, poids)
import { useState } from 'react';
import { useStore } from '../../data/store';
import type { Goal, RaceDistance, RunGoal } from '../../data/types';
import { GOAL_LABEL, RACE_LABEL, RACE_METERS } from '../../data/types';
import { addDays, today } from '../../engine/dates';
import { dailyTargets } from '../../engine/nutrition';
import { fmtDuration, fmtPace, predictTime, vdot } from '../../engine/pace';
import { feasibility, isRace, replan } from '../../engine/running';
import { currentVdot } from '../../engine/coach';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { DateInput, DurationInput, Header, Section, Seg, Stepper, Toggle } from '../ui';

export function GoalsView() {
  const st = useStore();
  const { profile, settings, setSettings, saveProfile, activePlan: plan, sessions, upsert, toast } = st;
  const nav = useNav();
  const p = profile!;
  const cur = currentVdot({ profile: p, sessions, plan });

  // Course
  const [goal, setGoal] = useState<RunGoal>(plan?.goal ?? '10k');
  const [target, setTarget] = useState<number | null>(plan?.targetSec ?? null);
  const [date, setDate] = useState(plan?.raceDate && plan.raceDate >= today() ? plan.raceDate : '');
  const [spw, setSpw] = useState(plan?.sessionsPerWeek ?? p.runSessionsPerWeek);
  // Semaine
  const wt = settings.weeklyTargets;
  const planKm = plan?.weeks.find((w) => today() >= w.start && today() < addDays(w.start, 7))?.km;
  // Nutrition
  const auto = dailyTargets(p, 0);
  const m = settings.manualTargets;
  const setM = (patch: Partial<typeof m>) => setSettings({ manualTargets: { ...m, ...patch } });
  const kcalFromMacros = m.protein * 4 + m.carbs * 4 + m.fat * 9;

  const applyRace = async () => {
    if (!plan) return;
    if (date && date < addDays(today(), 21)) { toast('La date de course doit être au moins 3 semaines plus tard (ou laisse-la vide).', 'warn'); return; }
    const next = replan(plan, { goal, targetSec: isRace(goal) ? target ?? undefined : undefined, raceDate: isRace(goal) && date ? date : undefined, sessionsPerWeek: spw }, sessions);
    await upsert('plans', next);
    toast('Plan recalculé avec tes nouveaux objectifs');
  };
  const f = plan && isRace(goal) && target ? feasibility(cur.v, vdot(RACE_METERS[goal], target), plan.weeks.length, p.level) : null;

  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Tout est modifiable" title="Mes objectifs" />

      <Section title="Objectif principal" />
      <div className="wrap">
        {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
          <button key={g} className={`chip ${p.goals[0] === g ? 'gold' : p.goals.includes(g) ? 'on' : ''}`} onClick={() => saveProfile({ ...p, goals: [g, ...p.goals.filter((x) => x !== g)] })}>{GOAL_LABEL[g]}</button>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>L’objectif principal pilote les repas proposés et les nouveaux programmes.</p>

      <Section title="Objectif de course" />
      {plan ? (
        <div className="card pad">
          <div className="chips" style={{ marginBottom: 12 }}>
            {(['5k', '10k', 'semi', 'marathon', 'endurance', 'vitesse'] as RunGoal[]).map((x) => <button key={x} className={`chip ${goal === x ? 'on' : ''}`} onClick={() => setGoal(x)}>{isRace(x) ? RACE_LABEL[x] : x === 'endurance' ? 'Endurance' : 'Vitesse'}</button>)}
          </div>
          {isRace(goal) && (
            <div className="grid2">
              <div className="field"><label>Temps visé</label><DurationInput value={target} onChange={setTarget} placeholder="1:44:59" /></div>
              <div className="field"><label>Date de course</label><DateInput value={date} min={addDays(today(), 21)} onChange={setDate} empty="Facultative" /></div>
            </div>
          )}
          {isRace(goal) && target ? <p className="small" style={{ marginTop: -6, color: 'var(--gold)' }}>Allure : {fmtPace(target / (RACE_METERS[goal] / 1000))} · estimation actuelle {fmtDuration(predictTime(cur.v, RACE_METERS[goal]))}</p> : null}
          {f && <p className="small muted">{f.message}</p>}
          <div className="row" style={{ justifyContent: 'space-between', margin: '8px 0 14px' }}><span className="label">Sorties / semaine</span><Stepper value={spw} onChange={setSpw} min={2} max={6} /></div>
          <button className="btn block" onClick={applyRace}>Mettre à jour mon plan</button>
          <p className="tiny muted" style={{ marginTop: 8, marginBottom: 0 }}>Les semaines déjà passées et tes séances réalisées sont conservées.</p>
        </div>
      ) : (
        <button className="card pad row" style={{ width: '100%', textAlign: 'left' }} onClick={() => nav.go('running', { k: 'newPlan' })}><span className="medallion"><Icon name="target" size={19} /></span><div className="grow"><b>Aucun plan de course</b><div className="small muted">Créer un plan 5 km → marathon</div></div><Icon name="right" size={18} className="chev" /></button>
      )}

      <Section title="Course de référence" />
      <div className="card pad">
        <div className="seg" style={{ marginBottom: 10 }}>{(['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => <button key={d} className={p.referenceRace?.distance === d ? 'on' : ''} onClick={() => saveProfile({ ...p, referenceRace: { distance: d, timeSec: p.referenceRace?.timeSec ?? 0 } })}>{RACE_LABEL[d].replace('Semi-marathon', 'Semi')}</button>)}</div>
        <DurationInput value={p.referenceRace?.timeSec || null} onChange={(v) => saveProfile({ ...p, referenceRace: v ? { distance: p.referenceRace?.distance ?? '10k', timeSec: v } : undefined })} placeholder="ex. 50:00" />
        <p className="tiny muted" style={{ marginTop: 8, marginBottom: 0 }}>Sert à calculer tes allures tant qu’aucune course récente n’est enregistrée (actuellement : {cur.source}).</p>
      </div>

      <Section title="Cibles de la semaine" />
      <div className="card list">
        <div className="item"><div className="grow"><b className="small">Séances</b><div className="tiny muted">Auto : {p.sessionsPerWeek}</div></div><Stepper value={wt.sessions ?? p.sessionsPerWeek} onChange={(v) => setSettings({ weeklyTargets: { ...wt, sessions: v } })} min={1} max={14} /></div>
        <div className="item"><div className="grow"><b className="small">Kilomètres courus</b><div className="tiny muted">Auto : {planKm ?? p.runKmPerWeek} km</div></div><Stepper value={wt.km ?? Math.round(planKm ?? p.runKmPerWeek)} onChange={(v) => setSettings({ weeklyTargets: { ...wt, km: v } })} min={0} max={200} step={1} /></div>
        <div className="item"><div className="grow"><b className="small">Minutes d’entraînement</b><div className="tiny muted">Auto : {p.sessionsPerWeek * p.sessionDuration} min</div></div><Stepper value={wt.minutes ?? p.sessionsPerWeek * p.sessionDuration} onChange={(v) => setSettings({ weeklyTargets: { ...wt, minutes: v } })} min={15} max={1500} step={15} /></div>
      </div>
      {(wt.sessions || wt.km || wt.minutes) ? <button className="btn sm ghost" style={{ marginTop: 10 }} onClick={() => setSettings({ weeklyTargets: {} })}>Revenir au calcul automatique</button> : null}

      <Section title="Nutrition" />
      <Seg value={settings.nutritionMode} onChange={(v) => { if (v === 'manuel' && settings.nutritionMode === 'auto') setSettings({ nutritionMode: v, manualTargets: { ...m, kcal: auto.kcal, protein: auto.protein, carbs: auto.carbs, fat: auto.fat } }); else setSettings({ nutritionMode: v }); }} options={[{ v: 'auto', l: 'Calcul automatique' }, { v: 'manuel', l: 'Mes propres chiffres' }]} />
      {settings.nutritionMode === 'manuel' ? (
        <div className="card list" style={{ marginTop: 12 }}>
          <div className="item"><div className="grow"><b className="small">Calories / jour</b><div className="tiny muted">Auto : {auto.kcal} kcal</div></div><Stepper value={m.kcal} onChange={(v) => setM({ kcal: v })} min={1000} max={6000} step={50} /></div>
          <div className="item"><div className="grow"><b className="small">Protéines (g)</b><div className="tiny muted">Auto : {auto.protein} g</div></div><Stepper value={m.protein} onChange={(v) => setM({ protein: v })} min={30} max={400} step={5} /></div>
          <div className="item"><div className="grow"><b className="small">Glucides (g)</b><div className="tiny muted">Auto : {auto.carbs} g</div></div><Stepper value={m.carbs} onChange={(v) => setM({ carbs: v })} min={20} max={900} step={5} /></div>
          <div className="item"><div className="grow"><b className="small">Lipides (g)</b><div className="tiny muted">Auto : {auto.fat} g</div></div><Stepper value={m.fat} onChange={(v) => setM({ fat: v })} min={20} max={300} step={5} /></div>
          <div className="item"><div className="grow"><b className="small">Ajouter la dépense des séances</b><div className="tiny muted">Les jours d’entraînement</div></div><Toggle on={m.addTraining} onChange={(v) => setM({ addTraining: v })} label="Ajouter la dépense des séances" /></div>
          <div className="item">
            <span className={`small ${Math.abs(kcalFromMacros - m.kcal) > 100 ? '' : 'muted'}`} style={Math.abs(kcalFromMacros - m.kcal) > 100 ? { color: 'var(--warn)' } : undefined}>Tes macros font {kcalFromMacros} kcal {Math.abs(kcalFromMacros - m.kcal) > 100 ? `(écart de ${kcalFromMacros - m.kcal > 0 ? '+' : ''}${kcalFromMacros - m.kcal} kcal avec ta cible)` : '✓'}</span>
            {Math.abs(kcalFromMacros - m.kcal) > 100 && <button className="btn sm soft" onClick={() => setM({ kcal: kcalFromMacros })}>Ajuster</button>}
          </div>
        </div>
      ) : (
        <p className="small muted" style={{ marginTop: 10 }}>Actuellement {auto.kcal} kcal, {auto.protein} g de protéines, {auto.carbs} g de glucides, {auto.fat} g de lipides les jours de repos, ajustés chaque jour selon l’entraînement.</p>
      )}
      {settings.nutritionMode === 'manuel' && m.kcal < (p.sex === 'h' ? 1500 : 1200) && <p className="small" style={{ color: 'var(--warn)', marginTop: 8 }}>Attention : un apport aussi bas n’est pas recommandé sans suivi médical.</p>}

      <Section title="Poids" />
      <div className="card list">
        <div className="item"><span className="grow small"><b>Poids actuel</b></span><Stepper value={p.weightKg} onChange={(v) => saveProfile({ ...p, weightKg: v })} step={0.1} min={30} max={250} unit="kg" format={(v) => v.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} /></div>
        <div className="item"><span className="grow small"><b>Poids visé</b></span><Stepper value={p.targetWeightKg ?? p.weightKg} onChange={(v) => saveProfile({ ...p, targetWeightKg: v })} step={0.5} min={30} max={250} unit="kg" /></div>
      </div>
      <button className="btn block ghost" style={{ marginTop: 22 }} onClick={() => nav.push({ k: 'profile' })}>Modifier tout le profil sportif</button>
    </div>
  );
}
