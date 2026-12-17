// Moi : statistiques, historique, records, badges, profil, intégrations, réglages
import { useMemo, useState } from 'react';
import { EX_BY_ID, exById } from '../../data/exercises';
import { useStore } from '../../data/store';
import type { Discipline, Duration, Equipment, Goal, Level, Location, Profile, RaceDistance, Session } from '../../data/types';
import { DISCIPLINE_LABEL, EQUIPMENT_LABEL, GOAL_LABEL, GOAL_SHORT, LEVEL_LABEL, LOCATION_LABEL, RACE_LABEL, SESSION_TYPE_LABEL, RUN_TYPE_LABEL } from '../../data/types';
import { DAYS_1, DAYS_S, addDays, fmtDate, fmtTime, mondayOf, monthName, today, weekday } from '../../engine/dates';
import { fmtDuration, fmtKm, fmtPace } from '../../engine/pace';
import { weekSchedule } from '../../engine/schedule';
import { badges, bodyweightRecords, liftRecords, longestRun, monthly, periodTotals, runRecords, volumeKg, weekStreak, weekly } from '../../engine/stats';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { Bars, DurationInput, Empty, Header, Line, Progress, Section, Seg, Stepper, Toggle } from '../ui';
import { FEELINGS } from './Workout';
import { SessionIcon } from './Home';
import { SyncPanel } from '../../sync/SyncPanel';

export function MeScreen() {
  const { profile, sessions, settings } = useStore();
  const nav = useNav();
  const p = profile!;
  const total = periodTotals(sessions, '2000-01-01', '2100-01-01');
  const menu: [string, string, string, () => void][] = [
    ['target', 'Mes objectifs', 'Chrono, cibles, calories, poids', () => nav.push({ k: 'goals' })],
    ['chart', 'Statistiques', 'Graphiques et comparaisons', () => nav.push({ k: 'stats' })],
    ['history', 'Historique', 'Calendrier et séances', () => nav.push({ k: 'history' })],
    ['trophy', 'Records personnels', 'Course et musculation', () => nav.push({ k: 'records' })],
    ...(settings.badges ? [['medal', 'Badges', 'Objectifs atteints', () => nav.push({ k: 'badges' })] as [string, string, string, () => void]] : []),
    ['sparkle', 'Coach IA', 'Analyse, conseils, séances', () => nav.open({ kind: 'coach' })],
    ['user', 'Profil sportif', 'Objectifs, niveau, matériel', () => nav.push({ k: 'profile' })],
    ['watch', 'Garmin et Apple Santé', 'Montre, import, calendrier', () => nav.push({ k: 'integrations' })],
    ['settings', 'Réglages', 'Thème, sauvegarde, synchronisation', () => nav.push({ k: 'settings' })],
  ];
  return (
    <div className="screen">
      <Header eyebrow="Espace personnel" title={p.name} right={<button className="icon-btn gold" onClick={() => nav.open({ kind: 'coach' })} aria-label="Coach IA"><Icon name="sparkle" size={19} /></button>} />
      <div className="card hero">
        <div className="row">
          <span className="medallion solid round" style={{ width: 58, height: 58, fontFamily: 'var(--serif)', fontSize: 24, fontWeight: 600 }}>{p.name.slice(0, 1).toUpperCase()}</span>
          <div className="grow" style={{ color: '#f4efe6' }}>
            <div className="eyebrow">{GOAL_LABEL[p.goals[0] ?? 'forme']}</div>
            <div className="small" style={{ color: '#a59e91', marginTop: 4 }}>{LEVEL_LABEL[p.level]} · {p.age} ans · {p.weightKg.toLocaleString('fr-FR')} kg</div>
          </div>
        </div>
        <div className="grid3" style={{ marginTop: 18, color: '#f4efe6' }}>
          <div><div className="num" style={{ fontSize: 22 }}>{total.sessions}</div><div className="tiny" style={{ color: '#a59e91' }}>séances</div></div>
          <div><div className="num" style={{ fontSize: 22 }}>{Math.round(total.distanceM / 1000).toLocaleString('fr-FR')}</div><div className="tiny" style={{ color: '#a59e91' }}>km courus</div></div>
          <div><div className="num" style={{ fontSize: 22 }}>{Math.round(total.durationSec / 3600)}</div><div className="tiny" style={{ color: '#a59e91' }}>heures</div></div>
        </div>
      </div>
      <div className="card list" style={{ marginTop: 16 }}>
        {menu.map(([icon, t, s, fn]) => (
          <button key={t} className="item" onClick={fn}>
            <span className="medallion"><Icon name={icon} size={19} /></span>
            <div className="grow"><b style={{ display: 'block' }}>{t}</b><span className="small muted">{s}</span></div>
            <Icon name="right" size={18} className="chev" />
          </button>
        ))}
      </div>
      <p className="brand center" style={{ marginTop: 30, opacity: 0.7 }}>Klerora · Fitness</p>
    </div>
  );
}

export function StatsView() {
  const { sessions } = useStore();
  const nav = useNav();
  const [metric, setMetric] = useState<'distance' | 'temps' | 'seances' | 'volume' | 'charge'>('distance');
  const [period, setPeriod] = useState<'semaine' | 'mois' | 'annee'>('mois');
  const w = weekly(sessions, 12);
  const year = new Date().getFullYear();
  const mo = monthly(sessions, year);
  const cmp = useMemo(() => {
    const now = today();
    const ranges = period === 'semaine' ? [mondayOf(now), addDays(mondayOf(now), 7), addDays(mondayOf(now), -7)] : period === 'mois' ? [now.slice(0, 8) + '01', addDays(now, 1), new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 1).toISOString().slice(0, 10)] : [`${year}-01-01`, addDays(now, 1), `${year - 1}-01-01`];
    const a = periodTotals(sessions, ranges[0], ranges[1]);
    const bEnd = period === 'annee' ? `${year - 1}-${now.slice(5)}` : period === 'mois' ? addDays(ranges[2], +now.slice(8) ) : addDays(ranges[2], weekday(now) + 1);
    const b = periodTotals(sessions, ranges[2], bEnd);
    return { a, b };
  }, [sessions, period, year]);
  const val = (x: { distanceM: number; durationSec: number; sessions: number; volumeKg: number; load?: number }) => metric === 'distance' ? x.distanceM / 1000 : metric === 'temps' ? x.durationSec / 3600 : metric === 'seances' ? x.sessions : metric === 'volume' ? x.volumeKg / 1000 : x.load ?? 0;
  const fmt = (v: number) => metric === 'distance' ? `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : metric === 'temps' ? `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h` : metric === 'volume' ? `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} t` : `${Math.round(v)}`;
  const diff = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
  const runs = sessions.filter((s) => s.type === 'course' && s.distanceM && s.durationSec).slice(0, 20).reverse();
  const lifts = liftRecords(sessions).slice(0, 3);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Performances" title="Statistiques" />
      <div className="chips">{([['distance', 'Distance'], ['temps', 'Temps'], ['seances', 'Séances'], ['volume', 'Volume soulevé'], ['charge', 'Charge']] as const).map(([k, l]) => <button key={k} className={`chip ${metric === k ? 'on' : ''}`} onClick={() => setMetric(k)}>{l}</button>)}</div>
      <Section title="12 dernières semaines" />
      <div className="card pad"><Bars data={w.map((x) => ({ label: `${+x.week.slice(8)}/${+x.week.slice(5, 7)}`, value: val(x) }))} format={fmt} /></div>
      <Section title={`Année ${year}`} />
      <div className="card pad"><Bars data={mo.map((x) => ({ label: monthName(x.month, true).slice(0, 3), value: val({ ...x, volumeKg: 0 }) }))} format={fmt} highlightLast={false} /></div>

      <Section title="Comparaison des périodes" />
      <Seg value={period} onChange={setPeriod} options={[{ v: 'semaine', l: 'Semaine' }, { v: 'mois', l: 'Mois' }, { v: 'annee', l: 'Année' }]} />
      <div className="grid2" style={{ marginTop: 12 }}>
        {([['Séances', cmp.a.sessions, cmp.b.sessions, (v: number) => `${v}`], ['Distance', cmp.a.distanceM / 1000, cmp.b.distanceM / 1000, (v: number) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`], ['Temps', cmp.a.durationSec, cmp.b.durationSec, (v: number) => fmtDuration(v, 'short')], ['Volume', cmp.a.volumeKg / 1000, cmp.b.volumeKg / 1000, (v: number) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} t`]] as const).map(([l, a, b, f]) => {
          const d = diff(a, b);
          return (
            <div key={l} className="card kpi">
              <div className="tiny muted">{l}</div>
              <div className="num" style={{ fontSize: 20, marginTop: 4 }}>{f(a)}</div>
              <div className="tiny" style={{ color: d === null ? 'var(--text-3)' : d >= 0 ? 'var(--ok)' : 'var(--text-2)' }}>{d === null ? 'à même date : —' : `${d >= 0 ? '+' : ''}${d} % vs ${period === 'semaine' ? 'sem. dernière' : period === 'mois' ? 'mois dernier' : year - 1}`}</div>
            </div>
          );
        })}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Comparaison à date équivalente : la période précédente est arrêtée au même jour.</p>

      {runs.length >= 2 && (
        <>
          <Section title="Évolution de l’allure (20 dernières sorties)" />
          <div className="card pad"><Line data={runs.map((s) => ({ label: fmtDate(s.date.slice(0, 10), { short: true }), value: Math.round(s.durationSec / (s.distanceM! / 1000)) }))} format={(v) => fmtPace(v)} invert /></div>
        </>
      )}
      {lifts.map((l) => {
        const pts = sessions.filter((s) => s.exercises?.some((e) => e.exerciseId === l.exerciseId)).map((s) => ({ date: s.date, best: Math.max(...s.exercises!.find((e) => e.exerciseId === l.exerciseId)!.sets.filter((x) => x.done && x.kg).map((x) => x.kg!), 0) })).filter((x) => x.best > 0).reverse();
        if (pts.length < 2) return null;
        return (
          <div key={l.exerciseId}>
            <Section title={`Charge · ${exById(l.exerciseId)?.name}`} />
            <div className="card pad"><Line data={pts.map((x) => ({ label: fmtDate(x.date.slice(0, 10), { short: true }), value: x.best }))} format={(v) => `${v.toLocaleString('fr-FR')} kg`} /></div>
          </div>
        );
      })}
      {!sessions.length && <Empty icon="chart" title="Pas encore de données" text="Tes graphiques se remplissent à chaque séance." />}
    </div>
  );
}

export function HistoryView() {
  const { sessions, profile, activePlan, activeProgram } = useStore();
  const nav = useNav();
  const [month, setMonth] = useState(today().slice(0, 7));
  const first = `${month}-01`;
  const start = mondayOf(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const planned = useMemo(() => {
    const out = new Set<string>();
    for (let w = 0; w < 6; w++) for (const it of weekSchedule(addDays(start, w * 7), profile!, activePlan, activeProgram, sessions)) if (!it.doneSessionId) out.add(it.date);
    return out;
  }, [start, profile, activePlan, activeProgram, sessions]);
  const shift = (n: number) => { const d = new Date(+month.slice(0, 4), +month.slice(5) - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };
  const ms = sessions.filter((s) => s.date.slice(0, 7) === month);
  const tot = periodTotals(sessions, first, addDays(first, 31).slice(0, 8) + '01');
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Historique" title="Calendrier" right={<button className="icon-btn" onClick={() => nav.push({ k: 'logRun' })} aria-label="Ajouter"><Icon name="plus" size={18} /></button>} />
      <div className="card pad">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mois précédent"><Icon name="left" size={18} /></button>
          <b className="h3" style={{ textTransform: 'capitalize' }}>{monthName(+month.slice(5) - 1)} {month.slice(0, 4)}</b>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Mois suivant"><Icon name="right" size={18} /></button>
        </div>
        <div className="cal">
          {DAYS_1.map((d, i) => <span key={i} className="dname">{d}</span>)}
          {days.map((d) => {
            const ss = sessions.filter((s) => s.date.slice(0, 10) === d);
            return (
              <div key={d} className={`d ${d.slice(0, 7) !== month ? 'out' : ''} ${d === today() ? 'today' : ''} ${ss.length ? 'has' : ''}`}>
                <span className="num">{+d.slice(8)}</span>
                <span className="pips">{ss.slice(0, 3).map((s) => <i key={s.id} className={`pip ${s.type === 'course' ? 'run' : ''}`} />)}{!ss.length && planned.has(d) && d >= today() && <i className="pip plan" />}</span>
              </div>
            );
          })}
        </div>
        <div className="row tiny muted" style={{ gap: 14, marginTop: 12, justifyContent: 'center' }}><span><i className="pip" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4, background: 'var(--ok)' }} /> Course</span><span><i style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4, background: 'var(--gold)' }} /> Autre</span><span><i style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4, border: '1px solid var(--gold)' }} /> Prévu</span></div>
      </div>
      <div className="grid3" style={{ marginTop: 12 }}>
        <div className="card kpi center"><div className="num">{tot.sessions}</div><div className="tiny muted">séances</div></div>
        <div className="card kpi center"><div className="num">{(tot.distanceM / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</div><div className="tiny muted">km</div></div>
        <div className="card kpi center"><div className="num">{fmtDuration(tot.durationSec, 'short')}</div><div className="tiny muted">au total</div></div>
      </div>
      <Section title="Séances du mois" />
      {ms.length ? (
        <div className="card list">
          {ms.map((s) => (
            <button key={s.id} className="item" onClick={() => nav.push({ k: 'session', id: s.id })}>
              <SessionIcon type={s.type} />
              <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{s.title}</b><span className="small muted">{fmtDate(s.date.slice(0, 10), { weekday: true })} · {fmtDuration(s.durationSec, 'short')}</span></div>
              {s.distanceM ? <span className="num small">{fmtKm(s.distanceM, 1)}</span> : <Icon name="right" size={18} className="chev" />}
            </button>
          ))}
        </div>
      ) : <div className="card pad small muted">Aucune séance ce mois-ci. Une semaine plus calme fait aussi partie de l’entraînement.</div>}
    </div>
  );
}

export function SessionDetail({ id }: { id: string }) {
  const { sessions, remove, toast, activePlan } = useStore();
  const nav = useNav();
  const s = sessions.find((x) => x.id === id);
  if (!s) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Séance introuvable" /></div>;
  const pace = s.distanceM ? s.durationSec / (s.distanceM / 1000) : 0;
  const planned = activePlan?.weeks.flatMap((w) => w.runs).find((r) => r.doneSessionId === s.id);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={`${SESSION_TYPE_LABEL[s.type]} · ${fmtDate(s.date.slice(0, 10), { weekday: true, year: true })} · ${fmtTime(s.date)}`} title={s.title} right={<button className="icon-btn" onClick={() => nav.push({ k: 'logRun', sessionId: s.id })} aria-label="Modifier"><Icon name="edit" size={17} /></button>} />
      <div className="grid2">
        <div className="card kpi"><div className="tiny muted">Durée</div><div className="num" style={{ fontSize: 22 }}>{fmtDuration(s.durationSec)}</div></div>
        {s.distanceM ? <div className="card kpi"><div className="tiny muted">Distance</div><div className="num" style={{ fontSize: 22 }}>{fmtKm(s.distanceM)}</div></div> : <div className="card kpi"><div className="tiny muted">Volume</div><div className="num" style={{ fontSize: 22 }}>{Math.round(volumeKg(s)).toLocaleString('fr-FR')} kg</div></div>}
        {pace > 0 && <div className="card kpi"><div className="tiny muted">Allure</div><div className="num" style={{ fontSize: 22 }}>{fmtPace(pace)}</div></div>}
        {s.avgHr && <div className="card kpi"><div className="tiny muted">FC moyenne / max</div><div className="num" style={{ fontSize: 22 }}>{s.avgHr}{s.maxHr ? ` / ${s.maxHr}` : ''}<span className="unit">bpm</span></div></div>}
        {s.calories && <div className="card kpi"><div className="tiny muted">Dépense estimée</div><div className="num" style={{ fontSize: 22 }}>{s.calories}<span className="unit">kcal</span></div></div>}
        {s.elevationM ? <div className="card kpi"><div className="tiny muted">Dénivelé +</div><div className="num" style={{ fontSize: 22 }}>{Math.round(s.elevationM)}<span className="unit">m</span></div></div> : null}
        {s.feeling && <div className="card kpi"><div className="tiny muted">Ressenti</div><div className="num" style={{ fontSize: 18 }}>{FEELINGS[s.feeling - 1]}</div></div>}
        {s.rpe && <div className="card kpi"><div className="tiny muted">Effort perçu</div><div className="num" style={{ fontSize: 22 }}>{s.rpe}<span className="unit">/10</span></div></div>}
      </div>
      {planned && <div className="card lux pad" style={{ marginTop: 12 }}><div className="eyebrow">Séance du plan</div><p className="small" style={{ margin: '6px 0 0' }}>{planned.title} · allure cible {fmtPace(planned.pace.min, false)}–{fmtPace(planned.pace.max)}{s.runType ? ` · ${RUN_TYPE_LABEL[s.runType]}` : ''}</p></div>}
      {s.laps && s.laps.length > 1 && (
        <>
          <Section title="Tours" />
          <div className="card list">
            {s.laps.map((l, i) => <div key={i} className="row" style={{ padding: '9px 16px' }}><span className="small faint" style={{ width: 28 }}>{i + 1}</span><span className="grow small">{fmtKm(l.distanceM)}</span><span className="small muted" style={{ marginRight: 12 }}>{l.avgHr ? `${l.avgHr} bpm` : ''}</span><span className="num">{l.distanceM ? fmtPace(l.durationSec / (l.distanceM / 1000)) : fmtDuration(l.durationSec)}</span></div>)}
          </div>
        </>
      )}
      {s.exercises && s.exercises.length > 0 && (
        <>
          <Section title="Exercices" />
          <div className="card list">
            {s.exercises.map((e) => (
              <div key={e.exerciseId} className="item" style={{ alignItems: 'flex-start' }}>
                <div className="grow"><b className="small">{EX_BY_ID[e.exerciseId]?.name}</b><div className="tiny muted">{e.sets.map((x) => (x.sec ? `${x.sec} s` : `${x.kg ? `${x.kg.toLocaleString('fr-FR')} kg × ` : ''}${x.reps ?? 0}`)).join('  ·  ')}</div></div>
              </div>
            ))}
          </div>
        </>
      )}
      {s.notes && <><Section title="Notes" /><div className="card pad small">{s.notes}</div></>}
      {s.source === 'import' && <p className="tiny muted" style={{ marginTop: 12 }}>Importée depuis {s.sourceFile}.</p>}
      <button className="btn block danger" style={{ marginTop: 22 }} onClick={async () => { await remove('sessions', s.id); toast('Séance supprimée'); nav.back(); }}>Supprimer la séance</button>
    </div>
  );
}

export function RecordsView() {
  const { sessions } = useStore();
  const nav = useNav();
  const run = runRecords(sessions);
  const lift = liftRecords(sessions);
  const bw = bodyweightRecords(sessions);
  const longest = longestRun(sessions);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Records" title="Records personnels" />
      <Section title="Course à pied" />
      {run.length || longest ? (
        <div className="card list">
          {run.map((r) => <div key={r.distance} className="item"><span className="medallion solid"><Icon name="trophy" size={18} /></span><div className="grow"><b>{r.distance === '1k' ? '1 km' : RACE_LABEL[r.distance as RaceDistance]}</b><div className="tiny muted">{fmtDate(r.date.slice(0, 10), { year: true })}{r.estimated ? ' · ramené à la distance exacte' : ''}</div></div><div style={{ textAlign: 'right' }}><div className="num">{fmtDuration(r.timeSec)}</div><div className="tiny muted">{fmtPace(r.timeSec / ({ '1k': 1000, '5k': 5000, '10k': 10000, semi: 21097.5, marathon: 42195 }[r.distance] / 1000))}</div></div></div>)}
          {longest && <div className="item"><span className="medallion"><Icon name="route" size={18} /></span><div className="grow"><b>Plus longue sortie</b><div className="tiny muted">{fmtDate(longest.date.slice(0, 10), { year: true })}</div></div><span className="num">{fmtKm(longest.distanceM!)}</span></div>}
        </div>
      ) : <div className="card pad small muted">Tes records se calculent automatiquement à partir de tes sorties.</div>}
      <Section title="Musculation (1RM estimé, formule d’Epley)" />
      {lift.length ? (
        <div className="card list">{lift.map((l) => <div key={l.exerciseId} className="item"><div className="grow"><b className="small">{exById(l.exerciseId)?.name}</b><div className="tiny muted">{l.kg.toLocaleString('fr-FR')} kg × {l.reps} · {fmtDate(l.date.slice(0, 10), { short: true, year: true })}</div></div><span className="num">{l.e1rm.toLocaleString('fr-FR')} kg</span></div>)}</div>
      ) : <div className="card pad small muted">Note tes charges pendant les séances pour suivre tes records.</div>}
      {bw.length > 0 && (
        <>
          <Section title="Poids du corps" />
          <div className="card list">{bw.map((b) => <div key={b.exerciseId} className="item"><span className="grow small"><b>{exById(b.exerciseId)?.name}</b></span><span className="num">{b.sec ? `${b.sec} s` : `${b.reps} rép.`}</span></div>)}</div>
        </>
      )}
    </div>
  );
}

export function BadgesView() {
  const { sessions } = useStore();
  const nav = useNav();
  const list = badges(sessions);
  const streak = weekStreak(sessions);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Motivation" title="Badges" />
      <div className="card hero center"><div className="eyebrow">Régularité</div><div className="big" style={{ color: '#f4efe6', marginTop: 6 }}>{streak}<span className="unit">semaine{streak > 1 ? 's' : ''}</span></div><p className="small" style={{ color: '#a59e91', marginTop: 8, marginBottom: 0 }}>Une semaine compte dès qu’il y a au moins une séance. Les pauses font partie de l’entraînement.</p></div>
      <div className="grid2" style={{ marginTop: 14 }}>
        {list.map((b) => (
          <div key={b.id} className="card pad center" style={{ opacity: b.earned ? 1 : 0.75 }}>
            <span className={`medallion round ${b.earned ? 'solid' : ''}`} style={{ margin: '0 auto 10px', width: 52, height: 52 }}><Icon name={b.icon} size={22} /></span>
            <b>{b.label}</b>
            <div className="tiny muted" style={{ margin: '4px 0 10px' }}>{b.desc}</div>
            {!b.earned && <Progress value={b.progress} />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileEdit() {
  const { profile, saveProfile, toast } = useStore();
  const nav = useNav();
  const [p, setP] = useState<Profile>(profile!);
  const set = (x: Partial<Profile>) => setP({ ...p, ...x });
  const tog = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Profil" title="Profil sportif" />
      <div className="field"><label>Prénom</label><input className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} /></div>
      <div className="stack">
        <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Âge</span><Stepper value={p.age} onChange={(v) => set({ age: v, ageSetOn: today() })} min={12} max={95} /></div>
        <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Taille</span><Stepper value={p.heightCm} onChange={(v) => set({ heightCm: v })} min={120} max={230} unit="cm" /></div>
        <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Poids</span><Stepper value={p.weightKg} onChange={(v) => set({ weightKg: v })} step={0.5} min={30} max={250} unit="kg" /></div>
      </div>
      <div className="label" style={{ margin: '20px 0 10px' }}>Niveau</div>
      <Seg value={p.level} onChange={(v: Level) => set({ level: v })} options={[{ v: 'debutant', l: 'Débutant' }, { v: 'intermediaire', l: 'Intermédiaire' }, { v: 'avance', l: 'Avancé' }]} />
      <div className="label" style={{ margin: '20px 0 10px' }}>Objectifs (le premier est principal)</div>
      <div className="wrap">{(Object.keys(GOAL_LABEL) as Goal[]).map((g) => <button key={g} className={`chip ${p.goals[0] === g ? 'gold' : p.goals.includes(g) ? 'on' : ''}`} onClick={() => set({ goals: tog(p.goals, g) })}>{GOAL_SHORT[g]}</button>)}</div>
      {p.goals.length > 1 && <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}><span className="small muted">Principal :</span>{p.goals.map((g) => <button key={g} className={`tag ${p.goals[0] === g ? 'gold' : ''}`} onClick={() => set({ goals: [g, ...p.goals.filter((x) => x !== g)] })}>{GOAL_SHORT[g]}</button>)}</div>}
      <div className="label" style={{ margin: '20px 0 10px' }}>Disciplines</div>
      <div className="wrap">{(Object.keys(DISCIPLINE_LABEL) as Discipline[]).map((d) => <button key={d} className={`chip ${p.disciplines.includes(d) ? 'on' : ''}`} onClick={() => set({ disciplines: tog(p.disciplines, d) })}>{DISCIPLINE_LABEL[d]}</button>)}</div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 20 }}><span className="label">Séances / semaine</span><Stepper value={p.sessionsPerWeek} onChange={(v) => set({ sessionsPerWeek: v })} min={1} max={10} /></div>
      <div className="label" style={{ margin: '20px 0 10px' }}>Jours disponibles</div>
      <div className="grid3" style={{ gridTemplateColumns: 'repeat(7,1fr)', gap: 6 }}>{DAYS_S.map((d, i) => <button key={d} className={`chip ${p.trainingDays.includes(i) ? 'gold' : ''}`} style={{ padding: 0, justifyContent: 'center' }} onClick={() => set({ trainingDays: tog(p.trainingDays, i).sort() })}>{d}</button>)}</div>
      <div className="label" style={{ margin: '20px 0 10px' }}>Durée de séance</div>
      <Seg value={String(p.sessionDuration) as '15'} onChange={(v) => set({ sessionDuration: +v as Duration })} options={[15, 30, 45, 60].map((d) => ({ v: String(d) as '15', l: `${d} min` }))} />
      <div className="label" style={{ margin: '20px 0 10px' }}>Lieu</div>
      <Seg value={p.location} onChange={(v: Location) => set({ location: v })} options={(['domicile', 'salle', 'exterieur'] as Location[]).map((l) => ({ v: l, l: LOCATION_LABEL[l].replace('Salle de sport', 'Salle') }))} />
      <div className="label" style={{ margin: '20px 0 10px' }}>Matériel</div>
      <div className="wrap">{(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((e) => <button key={e} className={`chip ${p.equipment.includes(e) ? 'on' : ''}`} onClick={() => set({ equipment: tog(p.equipment, e) })}>{EQUIPMENT_LABEL[e]}</button>)}</div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 20 }}><span className="label">Sorties running / sem.</span><Stepper value={p.runSessionsPerWeek} onChange={(v) => set({ runSessionsPerWeek: v })} min={2} max={6} /></div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 10 }}><span className="label">Km / semaine</span><Stepper value={p.runKmPerWeek} onChange={(v) => set({ runKmPerWeek: v })} min={0} max={200} step={5} /></div>
      <div className="card pad" style={{ marginTop: 10 }}>
        <div className="label" style={{ marginBottom: 10 }}>Course de référence</div>
        <div className="seg" style={{ marginBottom: 10 }}>{(['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => <button key={d} className={p.referenceRace?.distance === d ? 'on' : ''} onClick={() => set({ referenceRace: { distance: d, timeSec: p.referenceRace?.timeSec ?? 0 } })}>{RACE_LABEL[d].replace('Semi-marathon', 'Semi')}</button>)}</div>
        <DurationInput value={p.referenceRace?.timeSec || null} onChange={(v) => set({ referenceRace: v ? { distance: p.referenceRace?.distance ?? 'semi', timeSec: v } : undefined })} />
      </div>
      <div className="field" style={{ marginTop: 16 }}><label>Contraintes</label><textarea className="input" value={p.constraints} onChange={(e) => set({ constraints: e.target.value })} /></div>
      <div className="field"><label>Aliments à éviter</label><input className="input" value={p.excludedFoods.join(', ')} onChange={(e) => set({ excludedFoods: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></div>
      <button className="btn block" onClick={async () => { await saveProfile(p); toast('Profil enregistré'); nav.back(); }}>Enregistrer</button>
    </div>
  );
}

export function Integrations() {
  const nav = useNav();
  const item = (icon: string, title: string, status: string, tag: string, children: React.ReactNode) => (
    <div className="card pad" style={{ marginBottom: 12 }}>
      <div className="row"><span className="medallion"><Icon name={icon} size={19} /></span><div className="grow"><b>{title}</b></div><span className={`tag ${tag}`}>{status}</span></div>
      <div className="small" style={{ marginTop: 12 }}>{children}</div>
    </div>
  );
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Connexions" title="Garmin et Apple Santé" />
      <p className="small muted">Toutes les connexions sont facultatives. Voici ce qui fonctionne réellement aujourd’hui, vérifié auprès de Garmin et d’Apple.</p>
      {item('watch', 'Garmin Fenix 7 Pro — import de fichiers', 'Disponible', 'ok', <>
        <p>Importe tes activités (.FIT d’origine, GPX, TCX ou l’export CSV de toute ta liste d’activités Garmin Connect) : distance, durée, allure, fréquence cardiaque, dénivelé, calories et tours.</p>
        <button className="btn sm" onClick={() => nav.go('running', { k: 'import' })}>Importer maintenant</button>
      </>)}
      {item('cloud', 'Garmin Connect — synchronisation automatique', 'Pas encore', 'warn', <>
        <p>La synchronisation directe passe par le <b>Garmin Connect Developer Program</b> (Activity, Health et Training API). L’accès est gratuit mais réservé aux <b>entreprises approuvées</b> par Garmin, nécessite un serveur (OAuth 2.0), et Garmin a mis en pause l’examen des nouvelles demandes en 2026.</p>
        <p>Garmin propose aussi un accès <b>« Personal »</b> (clé API personnelle depuis Garmin Connect, données d’activité et de santé en lecture seule). Il pourrait permettre l’import automatique de <i>tes propres</i> activités via un petit serveur Supabase — à tester quand ta clé sera générée. L’envoi d’entraînements vers la montre (Training API) n’est pas inclus dans cet accès personnel.</p>
        <p style={{ margin: 0 }}>Klerora (ton entreprise) peut déposer une demande Business : je pourrai alors brancher la synchro complète.</p>
      </>)}
      {item('heart', 'Apple Santé / Apple Watch', 'Via Raccourcis', 'gold', <>
        <p>Une web app ne peut pas lire Apple Santé directement : seule une app native (App Store, compte développeur 99 €/an) y a accès. Alternative gratuite : un <b>Raccourci iPhone</b> « Rechercher des échantillons de santé → Entraînements » qui exporte tes séances en fichier, puis import ici.</p>
        <p style={{ margin: 0 }}>Astuce : ta Fenix peut déjà envoyer ses activités vers Apple Santé (Garmin Connect → Paramètres → Apps de santé).</p>
      </>)}
      {item('calendar', 'Calendrier iPhone — rappels de séances', 'Disponible', 'ok', <>
        <p>Exporte ton plan dans le Calendrier : chaque séance arrive avec son détail et une alerte 1 h avant. C’est la méthode la plus fiable pour être prévenu, même appli fermée.</p>
        <button className="btn sm" onClick={() => nav.go('running')}>Ouvrir Running → Calendrier iPhone</button>
      </>)}
      {item('link', 'Klerora - Repas', 'Disponible', 'ok', <>
        <p>Les recettes de ton foyer Klerora - Repas sont proposées dans tes repas Fitness, avec les quantités adaptées à ton objectif.</p>
        <button className="btn sm" onClick={() => nav.go('nutrition', { k: 'repas' })}>Configurer</button>
      </>)}
    </div>
  );
}

export function SettingsView() {
  const st = useStore();
  const { settings, setSettings, toast } = st;
  const nav = useNav();
  const [key, setKey] = useState(settings.coachApiKey);
  const exportJson = () => {
    const data = { app: 'klerora-fitness', version: 1, date: new Date().toISOString(), profile: st.profile, settings: { ...settings, coachApiKey: '' }, sessions: st.sessions, programs: st.programs, plans: st.plans, recipes: st.recipes, foodlog: st.foodlog, dayplans: st.dayplans, weights: st.weights, chat: st.chat };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `klerora-fitness-sauvegarde-${today()}.json`;
    a.click();
    toast('Sauvegarde téléchargée');
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'klerora-fitness') throw new Error();
      if (!confirm('Restaurer cette sauvegarde ? Les données actuelles seront complétées par celles du fichier.')) return;
      await st.importAll(data);
    } catch { toast('Fichier de sauvegarde invalide', 'warn'); }
  };
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Préférences" title="Réglages" />
      <div className="label" style={{ marginBottom: 10 }}>Apparence</div>
      <Seg value={settings.theme} onChange={(v) => setSettings({ theme: v })} options={[{ v: 'auto', l: 'Automatique' }, { v: 'sombre', l: 'Obsidienne' }, { v: 'clair', l: 'Ivoire' }]} />
      <div className="card list" style={{ marginTop: 16 }}>
        <div className="item"><div className="grow"><b>Sons</b><div className="small muted">Fin des repos et des chronos</div></div><Toggle on={settings.sound} onChange={(v) => setSettings({ sound: v })} label="Sons" /></div>
        <div className="item"><div className="grow"><b>Vibrations</b></div><Toggle on={settings.vibration} onChange={(v) => setSettings({ vibration: v })} label="Vibrations" /></div>
        <div className="item"><div className="grow"><b>Badges</b><div className="small muted">Motivation facultative</div></div><Toggle on={settings.badges} onChange={(v) => setSettings({ badges: v })} label="Badges" /></div>
        <div className="item"><div className="grow"><b>Heure habituelle</b><div className="small muted">Pour l’export Calendrier</div></div><input className="input" type="time" style={{ width: 120, height: 42 }} value={settings.workoutTime} onChange={(e) => setSettings({ workoutTime: e.target.value })} /></div>
      </div>

      <Section title="Synchronisation iPhone ↔ Mac" />
      <SyncPanel />

      <Section title="Coach conversationnel avancé (facultatif)" />
      <div className="card pad">
        <p className="small" style={{ marginTop: 0 }}>Le coach fonctionne gratuitement et hors connexion. Tu peux, si tu le souhaites, brancher ta propre clé Claude (facturée par Anthropic à l’usage) pour des réponses libres sur n’importe quelle question. La clé reste uniquement sur ce téléphone.</p>
        <input className="input" type="password" placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => { setSettings({ coachApiKey: key.trim() }); toast(key.trim() ? 'Clé enregistrée sur ce téléphone' : 'Clé retirée'); }}>Enregistrer</button>
      </div>

      <Section title="Sauvegarde" />
      <div className="stack">
        <button className="btn block soft" onClick={exportJson}><Icon name="download" size={18} />Exporter mes données</button>
        <label className="btn block soft"><Icon name="upload" size={18} />Restaurer une sauvegarde<input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e) => importJson(e.target.files?.[0])} /></label>
        <button className="btn block danger" onClick={async () => { if (confirm('Effacer toutes les données de Klerora - Fitness sur ce téléphone ? Cette action est définitive.')) await st.resetAll(); }}>Tout effacer</button>
      </div>
      <p className="legal" style={{ marginTop: 22 }}>Klerora - Fitness · version 1.0 · une création Klerora. Tes données sont stockées sur ton téléphone. L’appli donne des repères d’entraînement et de nutrition ; elle ne pose pas de diagnostic et ne remplace pas un professionnel de santé.</p>
    </div>
  );
}

export type { Session };
