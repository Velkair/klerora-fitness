// Module course à pied : plan, séances, préparation semi, calculateur d'allure, saisie et import
import { useMemo, useState } from 'react';
import { useStore } from '../../data/store';
import type { Phase, PlannedRun, RaceDistance, RunGoal, RunType, Session, SessionType } from '../../data/types';
import { RACE_LABEL, RACE_METERS, RUN_TYPE_LABEL, SESSION_TYPE_LABEL } from '../../data/types';
import { currentVdot } from '../../engine/coach';
import { DAYS, addDays, fmtDate, mondayOf, relDay, today, uid } from '../../engine/dates';
import { buildIcs, downloadIcs } from '../../engine/ics';
import { importFile, toSessions, type ImportedActivity } from '../../engine/importers';
import { distanceFromPace, fmtDuration, fmtKm, fmtPace, paceFromSpeed, predictTime, riegel, speedFromPace, splits, timeFromPace, trainingPaces, vdot } from '../../engine/pace';
import { applyEdits, buildWeeks, createPlan, feasibility, isRace, linkSessions, planName, realisticGain, type FullPlan } from '../../engine/running';
import { weekSchedule } from '../../engine/schedule';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { FEELINGS } from './Workout';
import { SessionIcon } from './Home';
import { Bars, DurationInput, Empty, Header, Progress, Section, Seg, Sheet, Stepper, Toggle } from '../ui';

const PHASE_LABEL: Record<Phase, string> = { base: 'Base', developpement: 'Développement', specifique: 'Spécifique', allegement: 'Allègement', affutage: 'Affûtage', course: 'Semaine de course' };
const PHASE_TAG: Record<Phase, string> = { base: '', developpement: 'gold', specifique: 'gold', allegement: 'ok', affutage: 'ok', course: 'warn' };

export function RunningScreen() {
  const st = useStore();
  const { activePlan: plan, sessions, profile, settings, programs } = st;
  const nav = useNav();
  const now = today();
  const cur = currentVdot({ profile: profile!, sessions, plan });
  const zones = trainingPaces(cur.v);
  const runs = sessions.filter((s) => s.type === 'course');
  const wi = plan ? plan.weeks.findIndex((w) => now >= w.start && now < addDays(w.start, 7)) : -1;
  const week = plan ? plan.weeks[Math.max(0, wi)] : undefined;

  const exportCal = () => {
    if (!plan) return;
    const prog = programs.find((p) => p.active && !p.custom);
    const events = [];
    for (const w of plan.weeks) {
      if (w.start < mondayOf(now)) continue;
      for (const it of weekSchedule(w.start, profile!, plan, prog, sessions)) {
        if (it.doneSessionId) continue;
        events.push({
          uid: `${plan.id}-${it.run?.id ?? it.date + it.title}`,
          date: it.date,
          time: settings.workoutTime,
          durationMin: it.durationMin,
          title: it.kind === 'run' ? `🏃 ${it.title}` : `💪 ${it.title}`,
          description: it.run ? `${RUN_TYPE_LABEL[it.run.type]} · ${it.run.distanceKm} km\nAllure : ${fmtPace(it.run.pace.min, false)}–${fmtPace(it.run.pace.max)}\n\nÉchauffement : ${it.run.warmup}\nCorps de séance : ${it.run.main}\nRécupération : ${it.run.recovery}\nRetour au calme : ${it.run.cooldown}` : `${it.sub}\nOuvre Klerora - Fitness pour lancer la séance.`,
          alarmMin: 60,
        });
      }
    }
    downloadIcs(buildIcs(events), 'klerora-fitness-plan.ics');
    st.toast(`${events.length} séances exportées vers le Calendrier`);
  };

  return (
    <div className="screen">
      <Header eyebrow="Course à pied" title="Running" right={<button className="icon-btn gold" onClick={() => nav.open({ kind: 'coach' })} aria-label="Coach IA"><Icon name="sparkle" size={19} /></button>} />

      {plan ? (
        <>
          <div className="card hero">
            <div className="eyebrow">Plan actif</div>
            <div className="h2" style={{ color: '#f4efe6', marginTop: 6 }}>{plan.name}</div>
            <div className="small muted" style={{ marginTop: 4 }}>{plan.weeks.length} semaines · {plan.sessionsPerWeek} sorties / semaine{plan.raceDate ? ` · course le ${fmtDate(plan.raceDate, { short: true })}` : ''}</div>
            {wi >= 0 && (
              <div style={{ marginTop: 16 }}>
                <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 6, color: '#a59e91' }}><span>Semaine {wi + 1} · {PHASE_LABEL[plan.weeks[wi].phase]}</span><span className="num" style={{ color: '#e9d3a0' }}>{plan.weeks[wi].km.toLocaleString('fr-FR')} km</span></div>
                <Progress value={(wi + 1) / plan.weeks.length} />
              </div>
            )}
            {wi < 0 && plan.weeks[0].start > now && <p className="small" style={{ color: '#a59e91', marginTop: 12 }}>Début le {fmtDate(plan.weeks[0].start, { weekday: true })}.</p>}
          </div>

          {plan.goal === 'semi' && plan.targetSec && <SemiCard plan={plan} curV={cur.v} source={cur.source} />}

          <Section title={wi >= 0 ? 'Cette semaine' : 'Première semaine'} action="Toutes les semaines" onAction={() => nav.push({ k: 'runWeek', index: -1 })} />
          <div className="card list">
            {(week?.runs ?? []).map((r) => (
              <button key={r.id} className="item" onClick={() => nav.push({ k: 'runSession', runId: r.id })}>
                <span className={`medallion ${r.doneSessionId ? 'solid' : ''}`}>{r.doneSessionId ? <Icon name="check" size={18} stroke={2.4} /> : <Icon name={r.type === 'course' ? 'trophy' : 'run'} size={19} />}</span>
                <div className="grow">
                  <div className="tiny" style={{ color: 'var(--gold)', fontWeight: 600 }}>{relDay(r.date)}</div>
                  <b className="ellipsis" style={{ display: 'block' }}>{r.title}</b>
                  <span className="small muted">{RUN_TYPE_LABEL[r.type]} · {fmtPace(r.pace.min, false)}–{fmtPace(r.pace.max)}</span>
                </div>
                <div style={{ textAlign: 'right' }}><div className="num">{r.distanceKm.toLocaleString('fr-FR')} km</div><div className="tiny muted">≈ {r.durationMin} min</div></div>
              </button>
            ))}
          </div>

          <Section title="Progression du volume" />
          <div className="card pad">
            <Bars data={plan.weeks.map((w) => ({ label: `S${w.index + 1}`, value: w.km }))} highlightLast={false} />
            <p className="tiny muted" style={{ marginTop: 6 }}>Hausse ≤ 10 % par semaine, allègement toutes les 4 semaines{isRace(plan.goal) ? ', affûtage avant la course' : ''}.</p>
          </div>
          {plan.adjustments.length > 0 && (
            <>
              <Section title="Ajustements automatiques" />
              <div className="card pad">{plan.adjustments.slice(-3).reverse().map((a) => <p key={a.date + a.text} className="small"><span className="tag gold" style={{ marginRight: 8 }}>{fmtDate(a.date, { short: true })}</span>{a.text}</p>)}</div>
            </>
          )}
        </>
      ) : (
        <div className="card lux pad">
          <div className="row top-align">
            <span className="medallion solid round"><Icon name="target" size={20} /></span>
            <div className="grow">
              <div className="h3">Crée ton plan de course</div>
              <p className="small muted" style={{ marginTop: 6 }}>5 km, 10 km, semi-marathon, marathon, endurance ou vitesse : un plan personnalisé, calé sur tes jours disponibles, qui s’adapte à tes performances réelles.</p>
            </div>
          </div>
          <button className="btn block" style={{ marginTop: 14 }} onClick={() => nav.push({ k: 'newPlan' })}>Créer un plan</button>
        </div>
      )}

      <Section title="Outils" />
      <div className="grid2">
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'calc' })}><span className="medallion"><Icon name="gauge" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Calculateur d’allure</div><div className="small muted">Allure, vitesse, passages</div></button>
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'logRun' })}><span className="medallion"><Icon name="plus" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Enregistrer une sortie</div><div className="small muted">Saisie manuelle</div></button>
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'import' })}><span className="medallion"><Icon name="watch" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Importer Garmin</div><div className="small muted">.FIT, .GPX, .TCX, .CSV</div></button>
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => (plan ? exportCal() : nav.push({ k: 'newPlan' }))}><span className="medallion"><Icon name="calendar" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Calendrier iPhone</div><div className="small muted">Séances + rappels</div></button>
      </div>

      <Section title="Tes allures d’entraînement" />
      <div className="card pad">
        <p className="small muted" style={{ marginTop: 0 }}>Calculées d’après {cur.source} (VDOT {cur.v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}).</p>
        {([['Récupération', zones.recuperation], ['Endurance fondamentale', zones.ef], ['Allure marathon', zones.marathon], ['Allure semi', zones.semi], ['Seuil', zones.seuil], ['Fractionné long (VMA)', zones.intervalle], ['Fractionné court', zones.repetition]] as const).map(([l, z]) => (
          <div key={l} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--hair)' }}><span className="grow small">{l}</span><span className="num">{fmtPace(z.min, false)}–{fmtPace(z.max)}</span></div>
        ))}
      </div>

      <Section title="Prédictions de course" />
      <div className="grid2">
        {(['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => { const t = predictTime(cur.v, RACE_METERS[d]); return <div key={d} className="card kpi"><div className="eyebrow" style={{ fontSize: 10 }}>{RACE_LABEL[d]}</div><div className="num" style={{ marginTop: 6 }}>{fmtDuration(t)}</div><div className="tiny muted">{fmtPace(t / (RACE_METERS[d] / 1000))}</div></div>; })}
      </div>

      <Section title="Dernières sorties" action="Historique" onAction={() => nav.go('moi', { k: 'history' })} />
      {runs.length ? (
        <div className="card list">
          {runs.slice(0, 5).map((s) => (
            <button key={s.id} className="item" onClick={() => nav.go('moi', { k: 'session', id: s.id })}>
              <SessionIcon type="course" />
              <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{s.title}</b><span className="small muted">{relDay(s.date)}{s.avgHr ? ` · ${s.avgHr} bpm` : ''}</span></div>
              <div style={{ textAlign: 'right' }}><div className="num">{s.distanceM ? fmtKm(s.distanceM, 1) : '—'}</div><div className="tiny muted">{s.distanceM ? fmtPace(s.durationSec / (s.distanceM / 1000)) : fmtDuration(s.durationSec)}</div></div>
            </button>
          ))}
        </div>
      ) : (
        <div className="card pad small muted">Aucune sortie pour l’instant. Enregistre-la à la main ou importe tes fichiers Garmin.</div>
      )}
      {plan && <button className="btn block ghost" style={{ marginTop: 22 }} onClick={() => nav.push({ k: 'newPlan' })}>Créer un autre plan</button>}
    </div>
  );
}

/** Module dédié à la préparation du semi-marathon */
function SemiCard({ plan, curV, source }: { plan: FullPlan; curV: number; source: string }) {
  const target = plan.targetSec!;
  const startT = predictTime(plan.startVdot, RACE_METERS.semi);
  const nowT = predictTime(curV, RACE_METERS.semi);
  const progress = Math.max(0, Math.min(1, (startT - nowT) / Math.max(1, startT - target)));
  const z = trainingPaces(plan.goalVdot);
  const longest = Math.max(...plan.weeks.flatMap((w) => w.runs.filter((r) => r.type === 'sortie_longue').map((r) => r.distanceKm)));
  const deload = plan.weeks.filter((w) => w.phase === 'allegement').map((w) => w.index + 1);
  const taper = plan.weeks.filter((w) => w.phase === 'affutage' || w.phase === 'course').map((w) => w.index + 1);
  return (
    <>
      <Section title="Préparation semi-marathon" />
      <div className="card lux pad">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div><div className="tiny muted">Départ</div><div className="num" style={{ fontSize: 20 }}>{fmtDuration(startT)}</div></div>
          <Icon name="right" size={18} className="chev" />
          <div className="center"><div className="tiny muted">Aujourd’hui</div><div className="num" style={{ fontSize: 20, color: 'var(--gold)' }}>{fmtDuration(nowT)}</div></div>
          <Icon name="right" size={18} className="chev" />
          <div style={{ textAlign: 'right' }}><div className="tiny muted">Objectif</div><div className="num gold-text" style={{ fontSize: 20 }}>{fmtDuration(target)}</div></div>
        </div>
        <div style={{ margin: '14px 0 6px' }}><Progress value={progress} /></div>
        <p className="tiny muted">Estimation d’après {source}. Elle s’actualise à chaque séance de référence ou course.</p>
        <hr className="rule" />
        <div className="grid2" style={{ gap: 10 }}>
          <div><div className="tiny muted">Allure objectif</div><div className="num">{fmtPace(target / 21.0975)}</div></div>
          <div><div className="tiny muted">Seuil</div><div className="num">{fmtPace(z.seuil.min)}</div></div>
          <div><div className="tiny muted">Endurance</div><div className="num">{fmtPace(z.ef.min, false)}–{fmtPace(z.ef.max)}</div></div>
          <div><div className="tiny muted">Sortie la plus longue</div><div className="num">{longest.toLocaleString('fr-FR')} km</div></div>
        </div>
        <hr className="rule" />
        <p className="small" style={{ margin: 0 }}><b>Allègement</b> semaines {deload.join(', ') || '—'} · <b>Affûtage</b> semaines {taper.join(', ')}</p>
        <p className="tiny muted" style={{ marginTop: 6, marginBottom: 0 }}>Gain visé : {(plan.goalVdot - plan.startVdot).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} pt de VDOT (réaliste sur {plan.weeks.length} semaines : ≈ {realisticGain(plan.weeks.length, plan.params.level).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}).</p>
      </div>
    </>
  );
}

export function RunWeekView({ index }: { index: number }) {
  const { activePlan: plan } = useStore();
  const nav = useNav();
  if (!plan) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="run" title="Aucun plan actif" /></div>;
  const now = today();
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={plan.name} title="Toutes les semaines" />
      <div className="stack">
        {plan.weeks.map((w) => {
          const done = w.runs.filter((r) => r.doneSessionId).length;
          const current = now >= w.start && now < addDays(w.start, 7);
          return (
            <details key={w.index} className={`card ${current ? 'lux' : ''}`} open={index === w.index || current}>
              <summary className="item" style={{ listStyle: 'none', cursor: 'pointer' }}>
                <span className={`medallion ${done === w.runs.length && done ? 'solid' : ''}`}><span className="num">{w.index + 1}</span></span>
                <div className="grow"><b>Semaine {w.index + 1}</b> <span className={`tag ${PHASE_TAG[w.phase]}`} style={{ marginLeft: 6 }}>{PHASE_LABEL[w.phase]}</span><div className="small muted">À partir du {fmtDate(w.start, { short: true })} · {done}/{w.runs.length} faites</div></div>
                <span className="num">{w.km.toLocaleString('fr-FR')} km</span>
              </summary>
              <div className="list" style={{ borderTop: '1px solid var(--hair)' }}>
                {w.runs.map((r) => (
                  <button key={r.id} className="item" onClick={() => nav.push({ k: 'runSession', runId: r.id })}>
                    <span className="small faint" style={{ width: 34 }}>{DAYS[r.day].slice(0, 3)}.</span>
                    <div className="grow"><b className="small">{r.title}</b><div className="tiny muted">{fmtPace(r.pace.min, false)}–{fmtPace(r.pace.max)}</div></div>
                    {r.doneSessionId ? <span className="tag ok">Fait</span> : <span className="num small">{r.distanceKm.toLocaleString('fr-FR')} km</span>}
                  </button>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

export function RunSessionView({ runId }: { runId: string }) {
  const { activePlan: plan, upsert, sessions } = useStore();
  const nav = useNav();
  const [editing, setEditing] = useState(false);
  const run = plan?.weeks.flatMap((w) => w.runs).find((r) => r.id === runId);
  if (!plan || !run) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="run" title="Séance introuvable" /></div>;
  const done = run.doneSessionId ? sessions.find((s) => s.id === run.doneSessionId) : undefined;
  const edited = !!plan.edits?.[run.id];
  const setSkipped = (v: boolean) => upsert('plans', { ...plan, weeks: plan.weeks.map((w) => ({ ...w, runs: w.runs.map((r) => (r.id === runId ? { ...r, skipped: v } : r)) })) });
  const block = (icon: string, title: string, text: string) => (
    <div className="row top-align" style={{ padding: '12px 0', borderTop: '1px solid var(--hair)' }}>
      <span className="medallion" style={{ width: 34, height: 34 }}><Icon name={icon} size={16} /></span>
      <div className="grow"><div className="label" style={{ marginBottom: 4 }}>{title}</div><div className="small">{text}</div></div>
    </div>
  );
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={`${RUN_TYPE_LABEL[run.type]} · ${relDay(run.date)}${edited ? ' · modifiée' : ''}`} title={run.title} right={<button className="icon-btn" onClick={() => setEditing(true)} aria-label="Modifier la séance"><Icon name="edit" size={17} /></button>} />
      <div className="grid3">
        <div className="card kpi center"><div className="num">{run.distanceKm.toLocaleString('fr-FR')}</div><div className="tiny muted">km</div></div>
        <div className="card kpi center"><div className="num">≈ {run.durationMin}</div><div className="tiny muted">minutes</div></div>
        <div className="card kpi center"><div className="num" style={{ fontSize: 17 }}>{fmtPace(run.pace.min, false)}{run.pace.max - run.pace.min > 3 ? `–${fmtPace(run.pace.max, false)}` : ''}</div><div className="tiny muted">allure /km</div></div>
      </div>
      <div className="card pad" style={{ marginTop: 14, paddingTop: 6 }}>
        {block('sun', 'Échauffement', run.warmup)}
        {block('bolt', 'Corps de séance', run.main)}
        {run.recovery !== '—' && block('refresh', 'Récupération', run.recovery)}
        {block('moon', 'Retour au calme', run.cooldown)}
      </div>
      {['fractionne_court', 'fractionne_long', 'seuil', 'allure_specifique', 'course'].includes(run.type) && (
        <button className="card pad row" style={{ width: '100%', textAlign: 'left', marginTop: 12 }} onClick={() => nav.open({ kind: 'routine', routineId: 'echauffement_running' })}>
          <span className="medallion"><Icon name="play" size={18} /></span>
          <div className="grow"><b>Échauffement running guidé</b><div className="small muted">Gammes et mobilité avant la séance</div></div>
        </button>
      )}
      {done ? (
        <div className="card lux pad" style={{ marginTop: 14 }}>
          <div className="eyebrow">Réalisée</div>
          <div className="row" style={{ marginTop: 8 }}>
            <div className="grow"><b>{done.title}</b><div className="small muted">{done.distanceM ? `${fmtKm(done.distanceM)} · ${fmtPace(done.durationSec / (done.distanceM / 1000))}` : fmtDuration(done.durationSec)}</div></div>
            <button className="btn sm" onClick={() => nav.go('moi', { k: 'session', id: done.id })}>Voir</button>
          </div>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 18 }}>
          <button className="btn block" onClick={() => nav.push({ k: 'logRun', planRunId: run.id })}><Icon name="check" size={18} />J’ai fait cette séance</button>
          <button className="btn block ghost" onClick={() => nav.push({ k: 'import' })}><Icon name="watch" size={18} />Importer depuis ma montre</button>
          <button className="btn block soft" onClick={() => setSkipped(!run.skipped)}>{run.skipped ? 'Remettre au programme' : 'Je ne peux pas la faire'}</button>
          {run.skipped && <p className="small muted center">Pas de souci : le plan tient compte des séances manquées et allège la semaine suivante si besoin.</p>}
        </div>
      )}
      {editing && <EditRunSheet plan={plan} run={run} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** Modifier une séance du plan (date, distance, allure, contenu) — conservé lors des ajustements automatiques */
function EditRunSheet({ plan, run, onClose }: { plan: FullPlan; run: PlannedRun; onClose: () => void }) {
  const { upsert, sessions, toast } = useStore();
  const [v, setV] = useState({ ...run });
  const set = (patch: Partial<PlannedRun>) => setV((x) => ({ ...x, ...patch }));
  const week = plan.weeks.find((w) => w.runs.some((r) => r.id === run.id))!;
  const save = async (reset = false) => {
    const edits = { ...(plan.edits ?? {}) };
    if (reset) delete edits[run.id];
    else edits[run.id] = { date: v.date, title: v.title, type: v.type, distanceKm: v.distanceKm, durationMin: v.durationMin, pace: v.pace, warmup: v.warmup, main: v.main, recovery: v.recovery, cooldown: v.cooldown };
    let weeks = applyEdits(plan.weeks, edits);
    if (reset) {
      // on ne régénère que la semaine de cette séance
      const rebuilt = applyEdits(buildWeeks(plan.params, plan.mods), edits);
      weeks = plan.weeks.map((w, i) => (w.runs.some((r) => r.id === run.id) && rebuilt[i] ? rebuilt[i] : w));
    }
    await upsert('plans', linkSessions({ ...plan, edits, weeks }, sessions));
    toast(reset ? 'Séance d’origine rétablie' : 'Séance modifiée');
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Modifier la séance">
      <div className="field"><label>Titre</label><input className="input" value={v.title} onChange={(e) => set({ title: e.target.value })} /></div>
      <div className="grid2">
        <div className="field"><label>Date</label><input className="input" type="date" min={week.start} max={addDays(week.start, 6)} value={v.date} onChange={(e) => e.target.value && set({ date: e.target.value })} /></div>
        <div className="field"><label>Type</label><select className="input" value={v.type} onChange={(e) => set({ type: e.target.value as RunType })}>{(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((t) => <option key={t} value={t}>{RUN_TYPE_LABEL[t]}</option>)}</select></div>
      </div>
      <div className="grid2">
        <div className="field"><label>Distance (km)</label><input className="input num" inputMode="decimal" value={String(v.distanceKm).replace('.', ',')} onChange={(e) => { const d = parseFloat(e.target.value.replace(',', '.')); if (!isNaN(d)) set({ distanceKm: d, durationMin: Math.round((d * (v.pace.min + v.pace.max)) / 2 / 60) }); }} /></div>
        <div className="field"><label>Durée (min)</label><input className="input num" inputMode="numeric" value={v.durationMin} onChange={(e) => set({ durationMin: +e.target.value || 0 })} /></div>
      </div>
      <div className="grid2">
        <div className="field"><label>Allure rapide</label><DurationInput value={v.pace.min} onChange={(x) => x && set({ pace: { ...v.pace, min: x } })} /></div>
        <div className="field"><label>Allure lente</label><DurationInput value={v.pace.max} onChange={(x) => x && set({ pace: { ...v.pace, max: x } })} /></div>
      </div>
      <div className="field"><label>Échauffement</label><textarea className="input" value={v.warmup} onChange={(e) => set({ warmup: e.target.value })} /></div>
      <div className="field"><label>Corps de séance</label><textarea className="input" value={v.main} onChange={(e) => set({ main: e.target.value })} /></div>
      <div className="field"><label>Récupération</label><input className="input" value={v.recovery} onChange={(e) => set({ recovery: e.target.value })} /></div>
      <div className="field"><label>Retour au calme</label><input className="input" value={v.cooldown} onChange={(e) => set({ cooldown: e.target.value })} /></div>
      <button className="btn block" onClick={() => save()}>Enregistrer</button>
      {plan.edits?.[run.id] && <button className="btn block ghost" style={{ marginTop: 10 }} onClick={() => save(true)}>Revenir à la séance d’origine</button>}
    </Sheet>
  );
}

export function NewPlan({ goal: g0, targetSec: t0, weeks: w0 }: { goal?: string; targetSec?: number; weeks?: number }) {
  const { profile, sessions, plans, upsert, upsertMany, toast } = useStore();
  const nav = useNav();
  const p = profile!;
  const cur = currentVdot({ profile: p, sessions });
  const [goal, setGoal] = useState<RunGoal>((g0 as RunGoal) ?? 'semi');
  const [target, setTarget] = useState<number | null>(t0 ?? (goal === 'semi' ? 6299 : null));
  const [date, setDate] = useState('');
  const [weeks, setWeeks] = useState(w0 ?? (goal === 'marathon' ? 16 : goal === 'semi' ? 12 : goal === '10k' ? 10 : 8));
  const [spw, setSpw] = useState(p.runSessionsPerWeek);
  const [km, setKm] = useState(p.runKmPerWeek);
  const [startDate, setStartDate] = useState(today());
  const params = { goal, targetSec: isRace(goal) ? target ?? undefined : undefined, raceDate: isRace(goal) && date ? date : undefined, startDate, sessionsPerWeek: spw, currentKm: km, currentVdot: cur.v, level: p.level, days: p.trainingDays, weeks };
  const preview = useMemo(() => createPlan(params), [JSON.stringify(params)]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = isRace(goal) && target ? feasibility(cur.v, vdot(RACE_METERS[goal], target), preview.weeks.length, p.level) : null;
  const save = async () => {
    await upsertMany('plans', plans.map((x) => ({ ...x, active: false })));
    await upsert('plans', preview);
    toast('Plan créé');
    nav.go('running');
  };
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Plan personnalisé" title="Nouveau plan de course" />
      <div className="label" style={{ marginBottom: 10 }}>Objectif</div>
      <div className="wrap">
        {(['5k', '10k', 'semi', 'marathon', 'endurance', 'vitesse'] as RunGoal[]).map((x) => <button key={x} className={`chip ${goal === x ? 'on' : ''}`} onClick={() => { setGoal(x); setWeeks(x === 'marathon' ? 16 : x === 'semi' ? 12 : x === '10k' ? 10 : 8); }}>{isRace(x) ? RACE_LABEL[x] : x === 'endurance' ? 'Endurance générale' : 'Vitesse'}</button>)}
      </div>
      {isRace(goal) && (
        <div className="grid2" style={{ marginTop: 18 }}>
          <div className="field"><label>Temps visé</label><DurationInput value={target} onChange={setTarget} placeholder="1:44:59" /></div>
          <div className="field"><label>Date de course</label><input className="input" type="date" value={date} min={addDays(today(), 28)} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
      )}
      {!date && <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: isRace(goal) ? 0 : 18 }}><span className="label">Durée</span><Stepper value={weeks} onChange={setWeeks} min={4} max={24} unit="sem." /></div>}
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 10 }}><span className="label">Sorties / semaine</span><Stepper value={spw} onChange={setSpw} min={2} max={6} /></div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 10 }}><span className="label">Km actuels / sem.</span><Stepper value={km} onChange={setKm} min={0} max={160} step={5} /></div>
      <div className="field" style={{ marginTop: 10 }}><label>Début du plan</label><input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value || today())} /></div>

      <div className="card lux pad" style={{ marginTop: 8 }}>
        <div className="eyebrow">Analyse</div>
        <p className="small" style={{ marginTop: 8 }}>Niveau actuel estimé d’après {cur.source} : {isRace(goal) ? `${RACE_LABEL[goal]} en ${fmtDuration(predictTime(cur.v, RACE_METERS[goal]))}` : `VDOT ${cur.v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}`}.</p>
        {f && <p className="small" style={{ margin: 0 }}><span className={`tag ${f.status === 'facile' || f.status === 'realiste' ? 'ok' : 'warn'}`} style={{ marginRight: 8 }}>{f.status === 'facile' ? 'Accessible' : f.status === 'realiste' ? 'Réaliste' : f.status === 'ambitieux' ? 'Ambitieux' : 'Très ambitieux'}</span>{f.message}</p>}
        {isRace(goal) && target && <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>Allure objectif : {fmtPace(target / (RACE_METERS[goal] / 1000))}</p>}
      </div>

      <Section title={`Aperçu · ${preview.weeks.length} semaines`} />
      <div className="card pad"><Bars data={preview.weeks.map((w) => ({ label: `S${w.index + 1}`, value: w.km }))} highlightLast={false} /></div>
      <div className="card list" style={{ marginTop: 12 }}>
        {preview.weeks[Math.min(4, preview.weeks.length - 1)].runs.map((r) => <div key={r.id} className="item"><span className="small faint" style={{ width: 34 }}>{DAYS[r.day].slice(0, 3)}.</span><div className="grow small"><b>{r.title}</b></div><span className="num small">{r.distanceKm.toLocaleString('fr-FR')} km</span></div>)}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Exemple : semaine {Math.min(5, preview.weeks.length)}.</p>
      <button className="btn block" style={{ marginTop: 16 }} onClick={save} disabled={isRace(goal) && !target}>Créer « {planName(goal, params.targetSec)} »</button>
    </div>
  );
}

export function PaceCalculator() {
  const nav = useNav();
  const [mode, setMode] = useState<'allure' | 'temps' | 'passages' | 'comparer'>('allure');
  const [pace, setPace] = useState<number | null>(298);
  const [speed, setSpeed] = useState('12,08');
  const [dist, setDist] = useState('21.0975');
  const [time, setTime] = useState<number | null>(6299);
  const [step, setStep] = useState(1000);
  const [neg, setNeg] = useState(false);
  const [compare, setCompare] = useState<(number | null)[]>([6623, 6299, 6000]);
  const dM = (parseFloat(dist.replace(',', '.')) || 0) * 1000;
  const presets: [string, string][] = [['5 km', '5'], ['10 km', '10'], ['Semi', '21.0975'], ['Marathon', '42.195']];
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Outils" title="Calculateur d’allure" />
      <Seg value={mode} onChange={setMode} options={[{ v: 'allure', l: 'Allure' }, { v: 'temps', l: 'Temps' }, { v: 'passages', l: 'Passages' }, { v: 'comparer', l: 'Comparer' }]} />
      <div style={{ marginTop: 18 }}>
        {mode === 'allure' && (
          <>
            <div className="grid2">
              <div className="field"><label>Allure (min/km)</label><DurationInput value={pace} onChange={(v) => { setPace(v); if (v) setSpeed(speedFromPace(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })); }} placeholder="4:58" /></div>
              <div className="field"><label>Vitesse (km/h)</label><input className="input num" inputMode="decimal" value={speed} onChange={(e) => { setSpeed(e.target.value); const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0) setPace(Math.round(paceFromSpeed(v))); }} /></div>
            </div>
            {pace ? (
              <div className="card pad">
                <div className="label" style={{ marginBottom: 8 }}>À cette allure</div>
                {presets.map(([l, d]) => <div key={l} className="row" style={{ padding: '7px 0', borderTop: '1px solid var(--hair)' }}><span className="grow small">{l}</span><span className="num">{fmtDuration(timeFromPace(parseFloat(d) * 1000, pace))}</span></div>)}
                <div className="row" style={{ padding: '7px 0', borderTop: '1px solid var(--hair)' }}><span className="grow small">Distance en 1 heure</span><span className="num">{fmtKm(distanceFromPace(3600, pace))}</span></div>
              </div>
            ) : null}
          </>
        )}
        {(mode === 'temps' || mode === 'passages') && (
          <>
            <div className="chips" style={{ marginBottom: 10 }}>{presets.map(([l, d]) => <button key={l} className={`chip ${dist === d ? 'on' : ''}`} onClick={() => setDist(d)}>{l}</button>)}</div>
            <div className="grid2">
              <div className="field"><label>Distance (km)</label><input className="input num" inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} /></div>
              <div className="field"><label>Temps</label><DurationInput value={time} onChange={setTime} placeholder="1:45:00" /></div>
            </div>
            {mode === 'temps' && (
              <>
                <div className="field"><label>… ou allure (min/km)</label><DurationInput value={pace} onChange={(v) => { setPace(v); if (v && dM) setTime(Math.round(timeFromPace(dM, v))); }} placeholder="4:58" /></div>
                {time && dM > 0 && (
                  <div className="card hero center">
                    <div className="eyebrow">Allure moyenne</div>
                    <div className="big" style={{ color: '#f4efe6', marginTop: 8 }}>{fmtPace(time / (dM / 1000), false)}<span className="unit">/km</span></div>
                    <div className="small muted" style={{ marginTop: 6 }}>{speedFromPace(time / (dM / 1000)).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km/h · {fmtDuration(time, 'long')} pour {fmtKm(dM, 3)}</div>
                    <hr className="rule" />
                    <div className="small muted">Prédictions (formule de Riegel)</div>
                    <div className="grid2" style={{ marginTop: 8, textAlign: 'left' }}>
                      {presets.filter(([, d]) => Math.abs(parseFloat(d) * 1000 - dM) > 50).map(([l, d]) => <div key={l} className="small" style={{ color: '#d8d0c2' }}>{l} : <b className="num">{fmtDuration(riegel(dM, time, parseFloat(d) * 1000))}</b></div>)}
                    </div>
                  </div>
                )}
              </>
            )}
            {mode === 'passages' && time && dM > 0 && (
              <>
                <Seg value={String(step) as '1000'} onChange={(v) => setStep(+v)} options={[{ v: '1000', l: 'Tous les km' }, { v: '5000', l: 'Tous les 5 km' }]} />
                <div className="card pad row" style={{ margin: '12px 0' }}><div className="grow"><b className="small">Negative split</b><div className="tiny muted">Partir un peu plus prudemment</div></div><Toggle on={neg} onChange={setNeg} label="Negative split" /></div>
                <div className="card list">
                  {splits(dM, time, step, neg ? 2 : 0).map((s) => (
                    <div key={s.distM} className="row" style={{ padding: '10px 16px' }}>
                      <span className="grow small">{fmtKm(s.distM, 3)}</span>
                      <span className="small muted" style={{ marginRight: 14 }}>{fmtPace(s.paceSec)}</span>
                      <span className="num">{fmtDuration(s.timeSec)}</span>
                    </div>
                  ))}
                </div>
                {neg && <p className="tiny muted" style={{ marginTop: 8 }}>Départ 2 % plus lent, arrivée 2 % plus rapide, même temps final.</p>}
              </>
            )}
          </>
        )}
        {mode === 'comparer' && (
          <>
            <div className="chips" style={{ marginBottom: 10 }}>{presets.map(([l, d]) => <button key={l} className={`chip ${dist === d ? 'on' : ''}`} onClick={() => setDist(d)}>{l}</button>)}</div>
            {compare.map((c, i) => (
              <div key={i} className="field"><label>Objectif {i + 1}</label><DurationInput value={c} onChange={(v) => setCompare(compare.map((x, j) => (j === i ? v : x)))} /></div>
            ))}
            <div className="card pad" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead><tr className="tiny faint"><th style={{ textAlign: 'left', padding: 6 }}>Objectif</th><th>Allure</th><th>km/h</th><th>Passage 5 km</th><th>Passage 10 km</th></tr></thead>
                <tbody>
                  {compare.filter((c): c is number => !!c).map((c) => { const pc = c / (dM / 1000); return (
                    <tr key={c} style={{ borderTop: '1px solid var(--hair)' }}>
                      <td className="num" style={{ padding: 6 }}>{fmtDuration(c)}</td>
                      <td className="num center">{fmtPace(pc, false)}</td>
                      <td className="num center">{speedFromPace(pc).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</td>
                      <td className="num center">{dM >= 5000 ? fmtDuration(pc * 5) : '—'}</td>
                      <td className="num center">{dM >= 10000 ? fmtDuration(pc * 10) : '—'}</td>
                    </tr>
                  ); })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <p className="tiny muted" style={{ marginTop: 16 }}>Saisie libre : « 4:58 », « 4'58 », « 1:45:00 », « 1h45 ». Semi-marathon = 21,0975 km ; marathon = 42,195 km.</p>
    </div>
  );
}

export function LogRun({ planRunId, sessionId }: { planRunId?: string; sessionId?: string }) {
  const { activePlan, sessions, upsert, toast, profile } = useStore();
  const nav = useNav();
  const planned = activePlan?.weeks.flatMap((w) => w.runs).find((r) => r.id === planRunId);
  const existing = sessions.find((s) => s.id === sessionId);
  const [type, setType] = useState<SessionType>(existing?.type ?? 'course');
  const [date, setDate] = useState(existing ? existing.date.slice(0, 16) : `${planned && planned.date <= today() ? planned.date : today()}T${new Date().toTimeString().slice(0, 5)}`);
  const [km, setKm] = useState(existing?.distanceM ? String(existing.distanceM / 1000).replace('.', ',') : planned ? String(planned.distanceKm).replace('.', ',') : '');
  const [dur, setDur] = useState<number | null>(existing?.durationSec ?? (planned ? planned.durationMin * 60 : null));
  const [runType, setRunType] = useState<RunType>(existing?.runType ?? planned?.type ?? 'ef');
  const [hr, setHr] = useState(existing?.avgHr ? String(existing.avgHr) : '');
  const [hrMax, setHrMax] = useState(existing?.maxHr ? String(existing.maxHr) : '');
  const [feeling, setFeeling] = useState(existing?.feeling ?? 4);
  const [rpe, setRpe] = useState(existing?.rpe ?? (planned && ['ef', 'recuperation', 'sortie_longue'].includes(planned.type) ? 4 : 7));
  const [test, setTest] = useState(existing?.isTest ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const distM = (parseFloat(km.replace(',', '.')) || 0) * 1000;
  const save = async () => {
    if (!dur) return;
    const s: Session = {
      ...(existing ?? {}),
      id: existing?.id ?? uid(),
      date: new Date(date).toISOString(),
      type,
      title: existing?.title ?? (planned ? planned.title : type === 'course' ? `${RUN_TYPE_LABEL[runType]}${distM ? ` ${(distM / 1000).toLocaleString('fr-FR')} km` : ''}` : SESSION_TYPE_LABEL[type]),
      durationSec: dur,
      distanceM: distM || undefined,
      avgHr: +hr || undefined,
      maxHr: +hrMax || undefined,
      feeling,
      rpe,
      runType: type === 'course' ? (test ? 'course' : runType) : undefined,
      isTest: type === 'course' ? test : undefined,
      notes: notes.trim() || undefined,
      source: existing?.source ?? 'manuel',
      planSessionId: planRunId ?? existing?.planSessionId,
      calories: existing?.calories ?? (distM && type === 'course' ? Math.round(profile!.weightKg * distM / 1000) : undefined),
      updatedAt: new Date().toISOString(),
    };
    await upsert('sessions', s);
    toast(existing ? 'Séance modifiée' : 'Sortie enregistrée');
    nav.back();
  };
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={planned ? planned.title : 'Saisie manuelle'} title={existing ? 'Modifier la séance' : 'Enregistrer une activité'} />
      <div className="chips" style={{ marginBottom: 14 }}>{(['course', 'marche', 'velo', 'natation', 'yoga', 'pilates', 'mobilite', 'muscu', 'autre'] as SessionType[]).map((t) => <button key={t} className={`chip ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>{SESSION_TYPE_LABEL[t]}</button>)}</div>
      <div className="field"><label>Date et heure</label><input className="input" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="grid2">
        <div className="field"><label>Distance (km)</label><input className="input num" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="10,0" /></div>
        <div className="field"><label>Durée</label><DurationInput value={dur} onChange={setDur} placeholder="50:00" /></div>
      </div>
      {dur && distM > 0 && <p className="small" style={{ marginTop: -6, marginBottom: 14, color: 'var(--gold)' }}>Allure : {fmtPace(dur / (distM / 1000))} · {speedFromPace(dur / (distM / 1000)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km/h{planned ? ` (cible ${fmtPace(planned.pace.min, false)}–${fmtPace(planned.pace.max)})` : ''}</p>}
      {type === 'course' && (
        <div className="field"><label>Type de séance</label><select className="input" value={runType} onChange={(e) => setRunType(e.target.value as RunType)}>{(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((t) => <option key={t} value={t}>{RUN_TYPE_LABEL[t]}</option>)}</select></div>
      )}
      <div className="grid2">
        <div className="field"><label>FC moyenne</label><input className="input num" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} placeholder="bpm" /></div>
        <div className="field"><label>FC max</label><input className="input num" inputMode="numeric" value={hrMax} onChange={(e) => setHrMax(e.target.value)} placeholder="bpm" /></div>
      </div>
      <div className="label" style={{ margin: '4px 0 10px' }}>Ressenti</div>
      <div className="grid3" style={{ gridTemplateColumns: 'repeat(5,1fr)', gap: 6 }}>{FEELINGS.map((f, i) => <button key={f} className={`chip ${feeling === i + 1 ? 'gold' : ''}`} style={{ padding: '0 4px', justifyContent: 'center', fontSize: 12 }} onClick={() => setFeeling(i + 1)}>{f}</button>)}</div>
      <div className="label" style={{ margin: '18px 0 6px' }}>Effort perçu : <span className="num" style={{ color: 'var(--gold)' }}>{rpe}/10</span></div>
      <input type="range" min={1} max={10} value={rpe} onChange={(e) => setRpe(+e.target.value)} style={{ width: '100%', accentColor: '#c9a467' }} />
      {type === 'course' && <div className="card pad row" style={{ marginTop: 14 }}><div className="grow"><b>Course ou test chronométré</b><div className="small muted">Sert à recalculer ton niveau et tes allures.</div></div><Toggle on={test} onChange={setTest} label="Course de référence" /></div>}
      <textarea className="input" style={{ marginTop: 14 }} placeholder="Notes (facultatif)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <button className="btn block" style={{ marginTop: 18 }} disabled={!dur} onClick={save}>Enregistrer</button>
    </div>
  );
}

export function ImportActivities() {
  const { sessions, upsertMany, toast } = useStore();
  const nav = useNav();
  const [items, setItems] = useState<{ file: string; acts: ImportedActivity[] }[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    if (!files) return;
    setErr('');
    setBusy(true);
    const out: { file: string; acts: ImportedActivity[] }[] = [];
    for (const f of Array.from(files)) {
      try { out.push({ file: f.name, acts: await importFile(f) }); } catch (e) { setErr(`${f.name} : ${(e as Error).message}`); }
    }
    setItems(out);
    setBusy(false);
  };
  const all = items.flatMap((i) => i.acts.map((a) => ({ ...a, file: i.file })));
  const doImport = async () => {
    let added = 0, dup = 0;
    for (const it of items) {
      const r = toSessions(it.acts, sessions, it.file);
      added += r.added.length; dup += r.duplicates;
      await upsertMany('sessions', r.added);
    }
    toast(`${added} activité${added > 1 ? 's' : ''} importée${added > 1 ? 's' : ''}${dup ? ` · ${dup} déjà présente${dup > 1 ? 's' : ''}` : ''}`);
    nav.back();
  };
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Garmin · Apple · Strava" title="Importer des activités" />
      <label className="card lux pad" style={{ display: 'block', textAlign: 'center', cursor: 'pointer' }}>
        <span className="medallion solid round" style={{ margin: '0 auto 10px', width: 52, height: 52 }}><Icon name="upload" size={22} /></span>
        <div className="h3">Choisir des fichiers</div>
        <div className="small muted">.FIT, .GPX, .TCX ou export .CSV — plusieurs à la fois</div>
        <input type="file" multiple accept=".fit,.gpx,.tcx,.csv,application/octet-stream,application/gpx+xml,text/csv,text/xml" style={{ display: 'none' }} onChange={(e) => pick(e.target.files)} />
      </label>
      {busy && <p className="small muted center" style={{ marginTop: 10 }}>Lecture…</p>}
      {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</p>}
      {all.length > 0 && (
        <>
          <Section title={`${all.length} activité${all.length > 1 ? 's' : ''} trouvée${all.length > 1 ? 's' : ''}`} />
          <div className="card list">
            {all.slice(0, 50).map((a, i) => (
              <div key={i} className="item">
                <SessionIcon type={a.type} />
                <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{a.title}</b><span className="small muted">{fmtDate(a.date.slice(0, 10), { short: true, year: true })} · {fmtDuration(a.durationSec, 'short')}{a.avgHr ? ` · ${a.avgHr} bpm` : ''}</span></div>
                {a.distanceM ? <span className="num small">{fmtKm(a.distanceM, 1)}</span> : null}
              </div>
            ))}
          </div>
          <button className="btn block" style={{ marginTop: 16 }} onClick={doImport}>Importer</button>
        </>
      )}
      <Section title="Depuis ta Fenix 7 Pro" />
      <div className="card pad small">
        <p><b>Une activité :</b> Garmin Connect (site web) → ouvre l’activité → ⚙︎ → « Exporter le fichier d’origine » (.FIT dans un .zip, à décompresser) ou « Exporter au format GPX / TCX ».</p>
        <p><b>Tout l’historique :</b> Garmin Connect → Activités → « Exporter CSV » en haut de la liste.</p>
        <p style={{ margin: 0 }}><b>Sur iPhone :</b> enregistre le fichier dans « Fichiers », puis choisis-le ici. Les doublons sont détectés automatiquement.</p>
      </div>
      <p className="tiny muted" style={{ marginTop: 10 }}>Les fichiers sont lus sur ton téléphone ; rien n’est envoyé sur internet.</p>
    </div>
  );
}
