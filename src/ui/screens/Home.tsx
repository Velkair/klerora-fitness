// Tableau de bord
import { useMemo } from 'react';
import { useStore } from '../../data/store';
import { GOAL_LABEL, RACE_LABEL, RACE_METERS, SESSION_TYPE_LABEL } from '../../data/types';
import { DAYS_1, addDays, daysBetween, fmtDate, greeting, mondayOf, relDay, today, weekday } from '../../engine/dates';
import { planMacros, sumMacros, targetsFor, trainingOfDay } from '../../engine/nutrition';
import { fmtDuration, fmtKm, fmtPace, predictTime } from '../../engine/pace';
import { isRace } from '../../engine/running';
import { nextPlanned, weekSchedule } from '../../engine/schedule';
import { recovery, runRecords, weekStreak } from '../../engine/stats';
import { currentVdot } from '../../engine/coach';
import { Icon } from '../Icon';
import { startDay, useNav } from '../nav';
import { Header, Progress, Ring, Section } from '../ui';

export function SessionIcon({ type }: { type: string }) {
  const icon = type === 'course' ? 'run' : type === 'muscu' ? 'dumbbell' : type === 'mobilite' ? 'mobility' : type === 'yoga' ? 'lotus' : type === 'pilates' ? 'shield' : type === 'velo' ? 'route' : type === 'marche' ? 'route' : type === 'natation' ? 'drop' : 'bolt';
  return <span className="medallion"><Icon name={icon} size={20} /></span>;
}

export function HomeScreen() {
  const st = useStore();
  const { profile, sessions, activePlan, activeProgram, settings, foodlog, dayplans, recipeById } = st;
  const nav = useNav();
  const p = profile!;
  const now = today();
  const monday = mondayOf(now);
  const week = useMemo(() => weekSchedule(monday, p, activePlan, activeProgram, sessions), [monday, p, activePlan, activeProgram, sessions]);
  const next = useMemo(() => nextPlanned(now, p, activePlan, activeProgram, sessions), [now, p, activePlan, activeProgram, sessions]);
  const weekSessions = sessions.filter((s) => s.date.slice(0, 10) >= monday && s.date.slice(0, 10) < addDays(monday, 7));
  const weekKm = weekSessions.filter((s) => s.type === 'course').reduce((t, s) => t + (s.distanceM ?? 0), 0) / 1000;
  const plannedKm = settings.weeklyTargets.km ?? activePlan?.weeks.find((w) => w.start === monday)?.km ?? p.runKmPerWeek;
  const weekTime = weekSessions.reduce((t, s) => t + s.durationSec, 0);
  const wt = settings.weeklyTargets;
  const target = wt.sessions ?? Math.max(p.sessionsPerWeek, week.length);
  const rec = recovery(sessions);
  const streak = weekStreak(sessions);
  const cur = currentVdot({ profile: p, sessions, plan: activePlan });
  const records = runRecords(sessions).filter((r) => r.distance !== '1k');

  // Nutrition du jour
  const tr = trainingOfDay(now, sessions, week.filter((w) => w.date === now && !w.doneSessionId).map((w) => ({ type: w.kind === 'run' ? 'course' : w.style && w.style !== 'renfo' ? w.style : 'muscu', durationMin: w.durationMin, distanceKm: w.distanceKm })), p.weightKg);
  const targets = targetsFor(p, st.settings, tr.kcal);
  const eaten = sumMacros(foodlog.filter((f) => f.date === now).map((f) => f.macros));
  const dp = dayplans.find((d) => d.date === now);
  const plannedKcal = dp ? planMacros(dp, recipeById).kcal : 0;

  const race = activePlan && isRace(activePlan.goal) ? activePlan : undefined;
  const raceEstimate = race ? predictTime(cur.v, RACE_METERS[race.goal as keyof typeof RACE_METERS]) : 0;
  const planWeek = activePlan ? activePlan.weeks.findIndex((w) => now >= w.start && now < addDays(w.start, 7)) : -1;

  const startNext = () => {
    if (!next) return;
    if (next.kind === 'muscu' && next.programId && next.day) startDay(nav, st.programs.find((x) => x.id === next.programId)!, next.day.id);
    else if (next.run) nav.go('running', { k: 'runSession', runId: next.run.id });
  };

  return (
    <div className="screen">
      <Header right={<><button className="icon-btn" onClick={() => nav.go('moi', { k: 'history' })} aria-label="Historique"><Icon name="calendar" size={19} /></button><button className="icon-btn gold" onClick={() => nav.open({ kind: 'coach' })} aria-label="Coach IA"><Icon name="sparkle" size={19} /></button></>} />
      <div className="eyebrow">{fmtDate(now, { weekday: true })}</div>
      <h1 className="h1" style={{ marginBottom: 20 }}>{greeting()}, <span className="gold-text">{p.name}</span></h1>

      {/* Objectif principal */}
      <button className="card hero" style={{ marginBottom: 14, width: '100%', textAlign: 'left', display: 'block' }} onClick={() => nav.go('moi', { k: 'goals' })}>
        <span style={{ position: 'absolute', top: 18, right: 18, color: '#d4b26a', zIndex: 1 }}><Icon name="edit" size={17} /></span>
        <div className="eyebrow">Objectif principal</div>
        {race ? (
          <>
            <div className="h2" style={{ marginTop: 8, color: '#f4efe6' }}>{RACE_LABEL[race.goal as keyof typeof RACE_LABEL]} {race.targetSec ? <>en <span className="gold-text">{fmtDuration(race.targetSec)}</span></> : ''}</div>
            <div className="row" style={{ marginTop: 18, alignItems: 'flex-end' }}>
              <div className="grow">
                <div className="small muted">Estimation actuelle</div>
                <div className="big" style={{ fontSize: 38, color: '#f4efe6' }}>{fmtDuration(raceEstimate)}</div>
                <div className="small muted" style={{ marginTop: 4 }}>{fmtPace(raceEstimate / (RACE_METERS[race.goal as keyof typeof RACE_METERS] / 1000))} · d’après {cur.source}</div>
              </div>
              {race.targetSec && (
                <div style={{ textAlign: 'right' }}>
                  <div className="small muted">Écart</div>
                  <div className="num" style={{ fontSize: 22, color: raceEstimate <= race.targetSec ? '#7cc79a' : '#e9d3a0' }}>{raceEstimate <= race.targetSec ? '−' : '+'}{fmtDuration(Math.abs(raceEstimate - race.targetSec))}</div>
                </div>
              )}
            </div>
            {planWeek >= 0 && (
              <div style={{ marginTop: 16 }}>
                <div className="row small muted" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Semaine {planWeek + 1} sur {race.weeks.length}</span>
                  <span>{race.raceDate ? `J−${daysBetween(now, race.raceDate)}` : `${race.weeks.length - planWeek - 1} sem. restantes`}</span>
                </div>
                <Progress value={(planWeek + 1) / race.weeks.length} />
              </div>
            )}
          </>
        ) : (
          <>
            <div className="h2" style={{ marginTop: 8, color: '#f4efe6' }}>{GOAL_LABEL[p.goals[0] ?? 'forme']}</div>
            <p className="small muted" style={{ marginTop: 8 }}>{activeProgram ? `Programme « ${activeProgram.name} »` : 'Crée ton programme dans l’onglet Entraîner.'}</p>
          </>
        )}
      </button>

      {/* Prochaine séance */}
      <Section title="Prochaine séance" action="Agenda" onAction={() => nav.go('moi', { k: 'history' })} />
      {next ? (
        <div className="card lux pad">
          <div className="row">
            <SessionIcon type={next.kind === 'run' ? 'course' : next.style && next.style !== 'renfo' ? next.style : 'muscu'} />
            <div className="grow">
              <div className="small" style={{ color: 'var(--gold)', fontWeight: 600 }}>{relDay(next.date)} · {next.durationMin} min</div>
              <div className="h3 ellipsis">{next.title}</div>
              <div className="small muted ellipsis">{next.sub}{next.run ? ` · ${fmtPace(next.run.pace.min, false)}–${fmtPace(next.run.pace.max)}` : ''}</div>
            </div>
          </div>
          <button className="btn block" style={{ marginTop: 16 }} onClick={startNext}><Icon name="play" size={18} fill />{next.kind === 'run' ? 'Voir la séance' : next.style && next.style !== 'renfo' ? 'Lancer la séance guidée' : 'Commencer'}</button>
        </div>
      ) : (
        <div className="card pad row">
          <span className="medallion"><Icon name="plus" /></span>
          <div className="grow"><b>Aucune séance prévue</b><div className="small muted">Crée un programme ou un plan de course.</div></div>
          <button className="btn sm" onClick={() => nav.go('entrainer', { k: 'newProgram' })}>Créer</button>
        </div>
      )}

      {/* Programme de la semaine */}
      <Section title="Programme de la semaine" action="Plan" onAction={() => nav.go('running')} />
      <div className="card pad">
        <div className="weekstrip">
          {DAYS_1.map((d, i) => {
            const date = addDays(monday, i);
            const items = week.filter((w) => w.date === date);
            const done = sessions.some((s) => s.date.slice(0, 10) === date);
            return (
              <div key={i} className={`wd ${date === now ? 'today' : ''}`}>
                {d}
                <span className={`b ${done ? 'done' : items.length ? 'plan' : ''}`}>{done ? <Icon name="check" size={14} stroke={2.4} /> : items.length ? <Icon name={items[0].kind === 'run' ? 'run' : items[0].style === 'yoga' ? 'lotus' : items[0].style === 'pilates' ? 'shield' : items[0].style === 'mobilite' ? 'mobility' : 'dumbbell'} size={13} /> : null}</span>
              </div>
            );
          })}
        </div>
        <div className="list" style={{ marginTop: 10 }}>
          {week.filter((w) => w.date >= now).slice(0, 3).map((w) => (
            <div key={w.date + w.title} className="row" style={{ padding: '10px 2px' }}>
              <span className="small faint" style={{ width: 54 }}>{relDay(w.date).slice(0, 9)}</span>
              <span className="grow small ellipsis"><b>{w.title}</b></span>
              <span className="small muted">{w.durationMin} min</span>
            </div>
          ))}
        </div>
      </div>

      {/* Anneaux */}
      <Section title="Cette semaine" action="Modifier les cibles" onAction={() => nav.go('moi', { k: 'goals' })} />
      <div className="card pad">
        <div className="row" style={{ justifyContent: 'space-around' }}>
          <div className="center">
            <Ring value={weekSessions.length / Math.max(1, target)}><span className="num" style={{ fontSize: 22 }}>{weekSessions.length}<span className="unit">/{target}</span></span></Ring>
            <div className="small muted" style={{ marginTop: 6 }}>Séances</div>
          </div>
          {(activePlan || p.disciplines.includes('course') || weekKm > 0) && <div className="center">
            <Ring value={weekKm / Math.max(1, plannedKm)}><span className="num" style={{ fontSize: 20 }}>{weekKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</span><span className="tiny faint">/{Math.round(plannedKm)} km</span></Ring>
            <div className="small muted" style={{ marginTop: 6 }}>Distance</div>
          </div>}
          <div className="center">
            <Ring value={weekTime / Math.max(1, (wt.minutes ?? target * p.sessionDuration) * 60)}><span className="num" style={{ fontSize: 18 }}>{fmtDuration(weekTime, 'short').replace(' min', '′')}</span></Ring>
            <div className="small muted" style={{ marginTop: 6 }}>Temps</div>
          </div>
        </div>
        {streak > 0 && <p className="small center" style={{ marginTop: 14, marginBottom: 0 }}><span className="gold-text" style={{ fontWeight: 700 }}>{streak} semaine{streak > 1 ? 's' : ''}</span> <span className="muted">de régularité d’affilée</span></p>}
      </div>

      {/* Récupération */}
      <Section title="Récupération et repos" />
      <div className="card pad row top-align">
        <span className={`medallion round ${rec.status === 'optimal' || rec.status === 'frais' ? 'solid' : ''}`}><Icon name={rec.status === 'surcharge' ? 'moon' : rec.status === 'charge' ? 'gauge' : 'heart'} size={20} /></span>
        <div className="grow">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>{rec.status === 'frais' ? 'Frais' : rec.status === 'optimal' ? 'Charge idéale' : rec.status === 'charge' ? 'Semaine chargée' : 'Récupération conseillée'}</b>
            {rec.chronic >= 30 && <span className="tag gold">Charge ×{rec.ratio.toLocaleString('fr-FR')}</span>}
          </div>
          <p className="small muted" style={{ margin: '4px 0 0' }}>{rec.message}</p>
        </div>
      </div>

      {/* Nutrition */}
      <Section title="Nutrition du jour" action="Repas" onAction={() => nav.go('nutrition')} />
      <button className="card pad row" style={{ width: '100%', textAlign: 'left' }} onClick={() => nav.go('nutrition')}>
        <Ring value={(eaten.kcal || plannedKcal) / targets.kcal} size={70} stroke={6}><Icon name="leaf" size={20} className="gold-text" /></Ring>
        <div className="grow">
          <div className="num" style={{ fontSize: 24 }}>{targets.kcal.toLocaleString('fr-FR')}<span className="unit">kcal visées</span></div>
          <div className="small muted">{targets.protein} g protéines · {targets.carbs} g glucides · {targets.fat} g lipides</div>
          <div className="small" style={{ color: 'var(--gold)', marginTop: 2 }}>{eaten.kcal ? `${eaten.kcal} kcal consommées` : tr.kcal ? `+${tr.kcal} kcal pour l’entraînement du jour` : 'Jour de repos'}</div>
        </div>
      </button>

      {/* Dernières performances */}
      <Section title="Dernières performances" action="Historique" onAction={() => nav.go('moi', { k: 'history' })} />
      {sessions.length ? (
        <div className="card list">
          {sessions.slice(0, 4).map((s) => (
            <button key={s.id} className="item" onClick={() => nav.go('moi', { k: 'session', id: s.id })}>
              <SessionIcon type={s.type} />
              <div className="grow">
                <b className="ellipsis" style={{ display: 'block' }}>{s.title}</b>
                <span className="small muted">{relDay(s.date)} · {SESSION_TYPE_LABEL[s.type]} · {fmtDuration(s.durationSec, 'short')}</span>
              </div>
              {s.distanceM ? <div style={{ textAlign: 'right' }}><div className="num">{fmtKm(s.distanceM, 1)}</div><div className="tiny muted">{fmtPace(s.durationSec / (s.distanceM / 1000))}</div></div> : <Icon name="right" size={18} className="chev" />}
            </button>
          ))}
        </div>
      ) : (
        <div className="card pad small muted">Tes séances apparaîtront ici. Lance ta première séance ou importe tes activités Garmin depuis l’onglet Running.</div>
      )}

      {/* Records */}
      {records.length > 0 && (
        <>
          <Section title="Records personnels" action="Tous" onAction={() => nav.go('moi', { k: 'records' })} />
          <div className="grid2">
            {records.slice(0, 4).map((r) => (
              <div key={r.distance} className="card kpi">
                <div className="eyebrow" style={{ fontSize: 10 }}>{RACE_LABEL[r.distance as keyof typeof RACE_LABEL]}</div>
                <div className="num" style={{ marginTop: 6 }}>{fmtDuration(r.timeSec)}</div>
                <div className="tiny muted">{fmtDate(r.date.slice(0, 10), { short: true, year: true })}{r.estimated ? ' · estimé' : ''}</div>
              </div>
            ))}
          </div>
        </>
      )}
      {weekday(now) === 6 && settings.badges && <p className="small center muted" style={{ marginTop: 26 }}>Bon dimanche. Chaque semaine compte, même les plus légères.</p>}
    </div>
  );
}
