// Entraîner : programmes, bibliothèque d'exercices, routines
import { useMemo, useState } from 'react';
import { CATEGORY_LABEL, EXERCISES, MUSCLE_LABEL, available, exById } from '../../data/exercises';
import { ROUTINES, ROUTINE_KIND_LABEL, routineById, routineDuration } from '../../data/routines';
import { useStore } from '../../data/store';
import type { Duration, Equipment, ExerciseCategory, Goal, Level, Location, Program } from '../../data/types';
import { EQUIPMENT_LABEL, GOAL_LABEL, GOAL_SHORT, LEVEL_LABEL, LOCATION_LABEL } from '../../data/types';
import { fmtDate } from '../../engine/dates';
import { fmtDuration } from '../../engine/pace';
import { epley, generateProgram, quickWorkout, suggestNext } from '../../engine/strength';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { Empty, Figure, Header, Line, Section, Seg, Stepper, Thumb } from '../ui';

export function TrainScreen() {
  const [tab, setTab] = useState<'programmes' | 'exercices' | 'routines'>('programmes');
  const nav = useNav();
  return (
    <div className="screen">
      <Header eyebrow="Entraînement" title="Entraîner" right={<button className="icon-btn gold" onClick={() => nav.open({ kind: 'coach' })} aria-label="Coach IA"><Icon name="sparkle" size={19} /></button>} />
      <Seg value={tab} onChange={setTab} options={[{ v: 'programmes', l: 'Programmes' }, { v: 'exercices', l: 'Exercices' }, { v: 'routines', l: 'Routines' }]} />
      <div style={{ marginTop: 18 }}>
        {tab === 'programmes' && <Programs />}
        {tab === 'exercices' && <Library />}
        {tab === 'routines' && <RoutineList />}
      </div>
    </div>
  );
}

function Programs() {
  const { programs, profile, upsert } = useStore();
  const nav = useNav();
  const main = programs.filter((p) => !p.custom);
  const active = main.find((p) => p.active);
  const quick: { f: Parameters<typeof quickWorkout>[0]; d: Duration; l: string; icon: string }[] = [
    { f: 'abdos', d: 15, l: 'Abdos & gainage', icon: 'shield' },
    { f: 'jambes', d: 30, l: 'Jambes', icon: 'run' },
    { f: 'haut', d: 30, l: 'Haut du corps', icon: 'dumbbell' },
    { f: 'cardio', d: 15, l: 'Cardio express', icon: 'flame' },
    { f: 'full', d: 45, l: 'Corps entier', icon: 'bolt' },
    { f: 'fessiers', d: 30, l: 'Fessiers', icon: 'target' },
  ];
  return (
    <>
      {active ? (
        <button className="card hero" style={{ width: '100%', textAlign: 'left' }} onClick={() => nav.push({ k: 'program', id: active.id })}>
          <div className="eyebrow">Programme actif</div>
          <div className="h2" style={{ color: '#f4efe6', marginTop: 8 }}>{active.name}</div>
          <div className="row small muted" style={{ marginTop: 10, gap: 14, flexWrap: 'wrap' }}>
            <span>{GOAL_SHORT[active.goal]}</span><span>{LEVEL_LABEL[active.level]}</span><span>{active.frequency}× / semaine</span><span>{active.durationMin} min</span>
          </div>
          <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
            {active.days.map((d) => <span key={d.id} className="tag" style={{ background: 'rgba(212,178,106,.12)', color: '#e9d3a0', borderColor: 'rgba(212,178,106,.25)' }}>{d.name}</span>)}
          </div>
        </button>
      ) : (
        <Empty icon="dumbbell" title="Aucun programme actif" text="Je construis ton programme selon ton objectif, ton niveau, ta durée et ton matériel." />
      )}
      <button className="btn block ghost" style={{ marginTop: 12 }} onClick={() => nav.push({ k: 'newProgram' })}><Icon name="plus" size={18} />Nouveau programme</button>

      <Section title="Séances express" />
      <div className="grid2">
        {quick.map((q) => (
          <button key={q.l} className="card pad" style={{ textAlign: 'left' }} onClick={() => { const pr = quickWorkout(q.f, q.d, profile!); upsert('programs', pr); nav.open({ kind: 'workout', program: pr, dayId: pr.days[0].id }); }}>
            <span className="medallion" style={{ width: 36, height: 36 }}><Icon name={q.icon} size={18} /></span>
            <div style={{ marginTop: 10, fontWeight: 600 }}>{q.l}</div>
            <div className="small muted">{q.d} min</div>
          </button>
        ))}
      </div>

      {main.filter((p) => !p.active).length > 0 && (
        <>
          <Section title="Autres programmes" />
          <div className="card list">
            {main.filter((p) => !p.active).map((p) => (
              <button key={p.id} className="item" onClick={() => nav.push({ k: 'program', id: p.id })}>
                <span className="medallion"><Icon name="book" size={19} /></span>
                <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{p.name}</b><span className="small muted">Créé le {fmtDate(p.createdAt.slice(0, 10), { short: true })}</span></div>
                <Icon name="right" size={18} className="chev" />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function ProgramDetail({ id }: { id: string }) {
  const { programs, upsertMany, remove, toast } = useStore();
  const nav = useNav();
  const p = programs.find((x) => x.id === id);
  if (!p) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Programme introuvable" /></div>;
  const activate = async () => {
    await upsertMany('programs', programs.filter((x) => !x.custom).map((x) => ({ ...x, active: x.id === p.id })));
    toast('Programme activé');
  };
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={`${GOAL_LABEL[p.goal]} · ${LEVEL_LABEL[p.level]}`} title={p.name} />
      <div className="grid3">
        <div className="card kpi center"><div className="num">{p.frequency}×</div><div className="tiny muted">par semaine</div></div>
        <div className="card kpi center"><div className="num">{p.durationMin}′</div><div className="tiny muted">par séance</div></div>
        <div className="card kpi center"><div className="num">{p.weeks}</div><div className="tiny muted">semaines</div></div>
      </div>
      <div className="row small muted" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
        <span className="tag gold">{LOCATION_LABEL[p.location]}</span>
        {p.location !== 'salle' && p.equipment.filter((e) => e !== 'aucun').slice(0, 4).map((e) => <span key={e} className="tag">{EQUIPMENT_LABEL[e]}</span>)}
      </div>
      <Section title="Séances" />
      <div className="stack">
        {p.days.map((d, i) => (
          <button key={d.id} className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'programDay', programId: p.id, dayId: d.id })}>
            <div className="row">
              <span className="medallion solid">{i + 1}</span>
              <div className="grow"><div className="h3">{d.name}</div><div className="small muted">{d.focus} · {d.items.length} exercices</div></div>
              <Icon name="right" size={18} className="chev" />
            </div>
            <div className="row" style={{ marginTop: 12, gap: 6 }}>
              {d.items.slice(0, 6).map((it) => <Thumb key={it.exerciseId} pose={exById(it.exerciseId)?.pose ?? 'squat'} size={40} />)}
            </div>
          </button>
        ))}
      </div>
      <Section title="Conseils techniques" />
      <div className="card pad">{p.tips.map((t) => <p key={t} className="small row top-align"><Icon name="check" size={16} className="gold-text" /><span className="grow">{t}</span></p>)}</div>
      <Section title="Progression" />
      <div className="card pad">{p.progression.map((t, i) => <p key={t} className="small row top-align"><span className="num" style={{ color: 'var(--gold)', width: 18 }}>{i + 1}</span><span className="grow">{t}</span></p>)}</div>
      <div className="stack" style={{ marginTop: 22 }}>
        {!p.active && <button className="btn block" onClick={activate}>Activer ce programme</button>}
        <button className="btn block danger" onClick={async () => { await remove('programs', p.id); toast('Programme supprimé'); nav.back(); }}>Supprimer</button>
      </div>
      {p.custom && <p className="small muted center" style={{ marginTop: 12 }}>Séance ponctuelle créée par le coach ou en express.</p>}
    </div>
  );
}

export function ProgramDayView({ programId, dayId }: { programId: string; dayId: string }) {
  const { programs, sessions } = useStore();
  const nav = useNav();
  const p = programs.find((x) => x.id === programId);
  const d = p?.days.find((x) => x.id === dayId);
  if (!p || !d) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Séance introuvable" /></div>;
  const warm = d.warmupRoutineId ? routineById(d.warmupRoutineId) : undefined;
  const cool = d.cooldownRoutineId ? routineById(d.cooldownRoutineId) : undefined;
  return (
    <div className="screen sub">
      <Header onBack={nav.back} backLabel={p.name.length > 22 ? 'Programme' : p.name} eyebrow={d.focus} title={d.name} />
      {warm && (
        <button className="card pad row" style={{ width: '100%', textAlign: 'left', marginBottom: 12 }} onClick={() => nav.open({ kind: 'routine', routineId: warm.id })}>
          <span className="medallion"><Icon name="sun" size={19} /></span>
          <div className="grow"><b>{warm.name}</b><div className="small muted">{fmtDuration(routineDuration(warm), 'short')} · guidé et chronométré</div></div>
          <Icon name="play" size={18} className="chev" />
        </button>
      )}
      <div className="card list">
        {d.items.map((it, i) => {
          const ex = exById(it.exerciseId);
          const sug = suggestNext(it.exerciseId, it.reps, sessions);
          return (
            <button key={i} className="item" onClick={() => nav.push({ k: 'exercise', id: it.exerciseId })}>
              <Thumb pose={ex?.pose ?? 'squat'} />
              <div className="grow">
                <b className="ellipsis" style={{ display: 'block' }}>{ex?.name}</b>
                <span className="small muted">{it.sets} × {it.reps} · repos {it.restSec} s</span>
                {sug && <div className="tiny" style={{ color: 'var(--gold)' }}>{sug.text}</div>}
              </div>
              <Icon name="right" size={18} className="chev" />
            </button>
          );
        })}
      </div>
      {d.items[0]?.note && <p className="small muted" style={{ marginTop: 10 }}>{d.items[0].note}</p>}
      {cool && (
        <button className="card pad row" style={{ width: '100%', textAlign: 'left', marginTop: 12 }} onClick={() => nav.open({ kind: 'routine', routineId: cool.id })}>
          <span className="medallion"><Icon name="moon" size={19} /></span>
          <div className="grow"><b>{cool.name}</b><div className="small muted">{fmtDuration(routineDuration(cool), 'short')}</div></div>
          <Icon name="play" size={18} className="chev" />
        </button>
      )}
      <button className="btn block" style={{ marginTop: 20 }} onClick={() => nav.open({ kind: 'workout', program: p, dayId: d.id })}><Icon name="play" size={18} fill />Commencer la séance</button>
    </div>
  );
}

export function NewProgram() {
  const { profile, programs, upsert, upsertMany, toast } = useStore();
  const nav = useNav();
  const pr = profile!;
  const [goal, setGoal] = useState<Goal>(pr.goals.find((g) => !['competition', 'endurance', 'vitesse'].includes(g)) ?? pr.goals[0] ?? 'forme');
  const [level, setLevel] = useState<Level>(pr.level);
  const [duration, setDuration] = useState<Duration>(pr.sessionDuration);
  const [location, setLocation] = useState<Location>(pr.location);
  const [equipment, setEquipment] = useState<Equipment[]>(pr.equipment);
  const [freq, setFreq] = useState(Math.min(4, pr.sessionsPerWeek));
  const preview = useMemo(() => generateProgram({ goal, level, duration, location, equipment, frequency: freq }), [goal, level, duration, location, equipment, freq]);
  const save = async () => {
    await upsertMany('programs', programs.filter((x) => !x.custom).map((x) => ({ ...x, active: false })));
    await upsert('programs', preview);
    toast('Programme créé et activé');
    nav.back();
    nav.push({ k: 'program', id: preview.id });
  };
  const goals: Goal[] = ['forme', 'perte_poids', 'prise_muscle', 'force', 'endurance', 'competition', 'mobilite'];
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Programme personnalisé" title="Nouveau programme" />
      <div className="label" style={{ marginBottom: 10 }}>Objectif</div>
      <div className="wrap">{goals.map((g) => <button key={g} className={`chip ${goal === g ? 'on' : ''}`} onClick={() => setGoal(g)}>{g === 'competition' ? 'Renfo coureur' : GOAL_SHORT[g]}</button>)}</div>
      <div className="label" style={{ margin: '20px 0 10px' }}>Niveau</div>
      <Seg value={level} onChange={setLevel} options={[{ v: 'debutant', l: 'Débutant' }, { v: 'intermediaire', l: 'Intermédiaire' }, { v: 'avance', l: 'Avancé' }]} />
      <div className="label" style={{ margin: '20px 0 10px' }}>Durée</div>
      <Seg value={String(duration) as '15'} onChange={(v) => setDuration(+v as Duration)} options={[15, 30, 45, 60].map((d) => ({ v: String(d) as '15', l: `${d} min` }))} />
      <div className="label" style={{ margin: '20px 0 10px' }}>Lieu</div>
      <Seg value={location} onChange={setLocation} options={[{ v: 'domicile', l: 'Domicile' }, { v: 'salle', l: 'Salle' }, { v: 'exterieur', l: 'Extérieur' }]} />
      {location !== 'salle' && (
        <>
          <div className="label" style={{ margin: '20px 0 10px' }}>Matériel</div>
          <div className="row" style={{ marginBottom: 10, gap: 8 }}>
            <button className={`chip ${equipment.length <= 2 && equipment.every((e) => e === 'aucun' || e === 'tapis') ? 'gold' : ''}`} onClick={() => setEquipment(['aucun', 'tapis'])}>Sans matériel</button>
          </div>
          <div className="wrap">{(['halteres', 'kettlebell', 'elastiques', 'barre_traction', 'banc', 'barre', 'corde'] as Equipment[]).map((e) => <button key={e} className={`chip ${equipment.includes(e) ? 'on' : ''}`} onClick={() => setEquipment(equipment.includes(e) ? equipment.filter((x) => x !== e) : [...equipment, e])}>{EQUIPMENT_LABEL[e]}</button>)}</div>
        </>
      )}
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 20 }}><span className="label">Séances / semaine</span><Stepper value={freq} onChange={setFreq} min={1} max={6} /></div>

      <Section title="Aperçu" />
      <div className="stack">
        {preview.days.map((d) => (
          <div key={d.id} className="card pad">
            <div className="h3">{d.name}</div>
            <div className="small muted" style={{ marginBottom: 8 }}>{d.focus}</div>
            {d.items.map((it) => <div key={it.exerciseId} className="row small" style={{ padding: '5px 0' }}><span className="grow">{exById(it.exerciseId)?.name}</span><span className="muted num">{it.sets} × {it.reps}</span></div>)}
          </div>
        ))}
      </div>
      <button className="btn block" style={{ marginTop: 20 }} onClick={save}>Créer ce programme</button>
    </div>
  );
}

function Library() {
  const { profile } = useStore();
  const nav = useNav();
  const [cat, setCat] = useState<ExerciseCategory | 'tous'>('tous');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = EXERCISES.filter((e) => (cat === 'tous' || e.category === cat) && (!q || norm(e.name + ' ' + e.muscles.join(' ')).includes(norm(q))) && (!mine || available(e, profile!.location === 'salle' ? ['halteres', 'barre', 'kettlebell', 'banc', 'barre_traction', 'machines', 'poulie', 'elastiques', 'corde'] : profile!.equipment)));
  return (
    <>
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <input className="input" placeholder="Rechercher un exercice ou un muscle" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 44 }} />
        <span style={{ position: 'absolute', left: 15, top: 15, color: 'var(--text-3)' }}><Icon name="search" size={20} /></span>
      </div>
      <div className="chips">
        <button className={`chip ${mine ? 'gold' : ''}`} onClick={() => setMine(!mine)}><Icon name="check" size={14} />Mon matériel</button>
        {(['tous', ...Object.keys(CATEGORY_LABEL)] as (ExerciseCategory | 'tous')[]).map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c === 'tous' ? 'Tous' : CATEGORY_LABEL[c]}</button>)}
      </div>
      <p className="small muted" style={{ margin: '8px 2px' }}>{list.length} exercice{list.length > 1 ? 's' : ''}</p>
      <div className="card list">
        {list.map((e) => (
          <button key={e.id} className="item" onClick={() => nav.push({ k: 'exercise', id: e.id })}>
            <Thumb pose={e.pose} />
            <div className="grow">
              <b className="ellipsis" style={{ display: 'block' }}>{e.name}</b>
              <span className="small muted ellipsis" style={{ display: 'block' }}>{e.muscles.slice(0, 3).map((m) => MUSCLE_LABEL[m]).join(' · ')}</span>
            </div>
            <span className={`tag ${e.level === 'debutant' ? 'ok' : e.level === 'intermediaire' ? 'gold' : 'warn'}`}>{LEVEL_LABEL[e.level].slice(0, 5)}.</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function ExerciseDetail({ id }: { id: string }) {
  const { sessions } = useStore();
  const nav = useNav();
  const ex = exById(id);
  const [playing, setPlaying] = useState(true);
  if (!ex) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Exercice introuvable" /></div>;
  const history = sessions
    .filter((s) => s.exercises?.some((e) => e.exerciseId === id))
    .map((s) => {
      const sets = s.exercises!.find((e) => e.exerciseId === id)!.sets.filter((x) => x.done);
      const best = ex.loadable ? Math.max(0, ...sets.map((x) => (x.kg ? epley(x.kg, x.reps ?? 1) : 0))) : Math.max(0, ...sets.map((x) => x.sec ?? x.reps ?? 0));
      return { date: s.date.slice(0, 10), best };
    })
    .filter((x) => x.best > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={CATEGORY_LABEL[ex.category]} title={ex.name} />
      <div style={{ position: 'relative' }}>
        <Figure pose={ex.pose} playing={playing} />
        <button className="icon-btn" style={{ position: 'absolute', right: 12, bottom: 12 }} onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Lecture'}><Icon name={playing ? 'pause' : 'play'} size={18} /></button>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        <span className={`tag ${ex.level === 'debutant' ? 'ok' : ex.level === 'intermediaire' ? 'gold' : 'warn'}`}>{LEVEL_LABEL[ex.level]}</span>
        <span className="tag">{ex.equipment.length ? ex.equipment.map((e) => EQUIPMENT_LABEL[e]).join(', ') : 'Sans matériel'}</span>
        {ex.mode === 'temps' && <span className="tag">Chronométré</span>}
        {ex.unilateral && <span className="tag">Unilatéral</span>}
      </div>
      <p style={{ marginTop: 14 }}>{ex.description}</p>
      <Section title="Muscles sollicités" />
      <div className="wrap">{ex.muscles.map((m, i) => <span key={m} className={`chip ${i < 2 ? 'gold' : ''}`}>{MUSCLE_LABEL[m]}</span>)}</div>
      <Section title="Position de départ" />
      <div className="card pad"><p style={{ margin: 0 }}>{ex.start}</p></div>
      <Section title="Exécution" />
      <div className="card pad">{ex.execution.map((s, i) => <div key={i} className="row top-align" style={{ marginBottom: i < ex.execution.length - 1 ? 12 : 0 }}><span className="medallion solid round" style={{ width: 28, height: 28, fontSize: 13, fontWeight: 700 }}>{i + 1}</span><span className="grow">{s}</span></div>)}</div>
      <Section title="Erreurs fréquentes" />
      <div className="card pad">{ex.mistakes.map((m) => <p key={m} className="row top-align small"><span style={{ color: 'var(--danger)' }}><Icon name="close" size={16} stroke={2} /></span><span className="grow">{m}</span></p>)}</div>
      <Section title="Conseils de sécurité" />
      <div className="card pad">{ex.safety.map((m) => <p key={m} className="row top-align small"><span style={{ color: 'var(--gold)' }}><Icon name="shield" size={16} /></span><span className="grow">{m}</span></p>)}</div>
      {history.length > 0 && (
        <>
          <Section title={ex.loadable ? 'Progression (1RM estimé)' : 'Progression'} />
          <div className="card pad"><Line data={history.map((h) => ({ label: fmtDate(h.date, { short: true }), value: Math.round(h.best * 10) / 10 }))} format={(v) => (ex.loadable ? `${v.toLocaleString('fr-FR')} kg` : ex.mode === 'temps' ? `${v} s` : `${v}`)} /></div>
        </>
      )}
      <p className="legal" style={{ marginTop: 22 }}>En cas de douleur pendant l’exercice, arrête-toi. Ces conseils ne remplacent pas l’avis d’un professionnel de santé.</p>
    </div>
  );
}

function RoutineList() {
  const nav = useNav();
  return (
    <div className="stack">
      {ROUTINES.map((r) => (
        <button key={r.id} className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'routine', id: r.id })}>
          <div className="row">
            <Thumb pose={exById(r.steps[Math.min(1, r.steps.length - 1)].exerciseId)?.pose ?? 'walk'} size={56} />
            <div className="grow">
              <div className="eyebrow" style={{ fontSize: 10 }}>{ROUTINE_KIND_LABEL[r.kind]}</div>
              <div className="h3">{r.name}</div>
              <div className="small muted">{fmtDuration(routineDuration(r), 'short')} · {r.steps.length} mouvements</div>
            </div>
            <Icon name="right" size={18} className="chev" />
          </div>
        </button>
      ))}
    </div>
  );
}

export function RoutineDetail({ id }: { id: string }) {
  const nav = useNav();
  const r = routineById(id);
  if (!r) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Routine introuvable" /></div>;
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={ROUTINE_KIND_LABEL[r.kind]} title={r.name} />
      <p className="muted">{r.when} · {fmtDuration(routineDuration(r), 'short')}</p>
      <div className="card list" style={{ marginTop: 12 }}>
        {r.steps.map((s, i) => {
          const ex = exById(s.exerciseId);
          return (
            <button key={i} className="item" onClick={() => nav.push({ k: 'exercise', id: s.exerciseId })}>
              <Thumb pose={ex?.pose ?? 'walk'} />
              <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{ex?.name}</b><span className="small muted">{s.note ?? (s.bothSides ? 'Les deux côtés' : ex?.description)}</span></div>
              <span className="num small">{s.sec >= 60 ? `${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')}` : `${s.sec} s`}</span>
            </button>
          );
        })}
      </div>
      <button className="btn block" style={{ marginTop: 20 }} onClick={() => nav.open({ kind: 'routine', routineId: r.id })}><Icon name="play" size={18} fill />Lancer la routine</button>
    </div>
  );
}

export type { Program };
