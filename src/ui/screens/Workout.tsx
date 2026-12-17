// Lecteur de séance : exercice par exercice, séries, charges, minuteur de repos, bilan
import { useEffect, useMemo, useRef, useState } from 'react';
import { exById } from '../../data/exercises';
import { useStore } from '../../data/store';
import type { LoggedExercise, Program, Session } from '../../data/types';
import { uid } from '../../engine/dates';
import { fmtDuration } from '../../engine/pace';
import { liftRecords } from '../../engine/stats';
import { estimateKcal, parseRange, suggestNext } from '../../engine/strength';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { Figure, Ring, Sheet, beep } from '../ui';

export const FEELINGS = ['Très dur', 'Difficile', 'Correct', 'Bien', 'Excellent'];

function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);
}

export function WorkoutPlayer({ program, dayId }: { program: Program; dayId: string }) {
  const { sessions, settings, profile, upsert, toast } = useStore();
  const nav = useNav();
  const day = program.days.find((d) => d.id === dayId)!;
  useWakeLock();
  const [logs, setLogs] = useState<LoggedExercise[]>(() =>
    day.items.map((it) => {
      const ex = exById(it.exerciseId);
      const r = parseRange(it.reps);
      const sug = suggestNext(it.exerciseId, it.reps, sessions);
      const timed = r.timed || ex?.mode === 'temps';
      return { exerciseId: it.exerciseId, sets: Array.from({ length: it.sets }, () => ({ reps: timed ? undefined : sug?.reps ?? r.max, kg: ex?.loadable ? sug?.kg ?? undefined : undefined, sec: timed ? sug?.sec ?? r.max : undefined, done: false })) };
    }),
  );
  const [idx, setIdx] = useState(0);
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [hold, setHold] = useState<{ set: number; end: number; total: number } | null>(null);
  const [finish, setFinish] = useState(false);
  const [feeling, setFeeling] = useState(4);
  const [rpe, setRpe] = useState(7);
  const [notes, setNotes] = useState('');
  const start = useRef(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (rest && now >= rest.end) { setRest(null); beep(settings.sound, settings.vibration, true); }
    if (hold && now >= hold.end) {
      const h = hold;
      setHold(null);
      beep(settings.sound, settings.vibration, true);
      markDone(h.set, true);
    }
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const item = day.items[idx];
  const ex = exById(item.exerciseId)!;
  const log = logs[idx];
  const timed = parseRange(item.reps).timed || ex.mode === 'temps';
  const total = logs.reduce((t, l) => t + l.sets.length, 0);
  const done = logs.reduce((t, l) => t + l.sets.filter((s) => s.done).length, 0);
  const sug = useMemo(() => suggestNext(item.exerciseId, item.reps, sessions), [item, sessions]);

  const updateSet = (si: number, patch: Partial<LoggedExercise['sets'][number]>) => setLogs((L) => L.map((l, i) => (i === idx ? { ...l, sets: l.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) } : l)));
  function markDone(si: number, forced = false) {
    const wasDone = logs[idx].sets[si].done;
    updateSet(si, { done: forced ? true : !wasDone });
    if (!wasDone || forced) {
      beep(settings.sound, settings.vibration);
      const lastSetOfAll = idx === day.items.length - 1 && si === log.sets.length - 1;
      if (!lastSetOfAll) setRest({ end: Date.now() + item.restSec * 1000, total: item.restSec });
      if (si === log.sets.length - 1 && idx < day.items.length - 1) setTimeout(() => setIdx((i) => Math.min(i + 1, day.items.length - 1)), 400);
    }
  }

  const save = async () => {
    const dur = Math.round((Date.now() - start.current) / 1000);
    const before = liftRecords(sessions);
    const met = day.items.reduce((t, it) => t + (exById(it.exerciseId)?.met ?? 4), 0) / Math.max(1, day.items.length);
    const s: Session = {
      id: uid(),
      date: new Date(start.current).toISOString(),
      type: program.goal === 'mobilite' ? 'mobilite' : 'muscu',
      title: day.name,
      durationSec: dur,
      calories: estimateKcal(met, profile!.weightKg, dur),
      feeling,
      rpe,
      notes: notes.trim() || undefined,
      source: 'app',
      exercises: logs.map((l) => ({ ...l, sets: l.sets.filter((x) => x.done) })).filter((l) => l.sets.length),
      programId: program.id,
      programDayId: day.id,
      updatedAt: new Date().toISOString(),
    };
    await upsert('sessions', s);
    const after = liftRecords([s, ...sessions]);
    const newRec = after.filter((a) => { const b = before.find((x) => x.exerciseId === a.exerciseId); return !b || a.e1rm > b.e1rm + 0.01; }).filter((a) => before.some((b) => b.exerciseId === a.exerciseId));
    toast(newRec.length ? `Séance enregistrée · nouveau record : ${exById(newRec[0].exerciseId)?.name}` : 'Séance enregistrée. Bravo !');
    nav.close();
  };

  const restLeft = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  const holdLeft = hold ? Math.max(0, Math.ceil((hold.end - now) / 1000)) : 0;

  return (
    <div className="fullscreen">
      <div className="player-head">
        <div className="row">
          <button className="icon-btn" onClick={() => (done === 0 ? nav.close() : setFinish(true))} aria-label="Fermer"><Icon name="close" size={18} /></button>
          <div className="grow center">
            <div className="small" style={{ fontWeight: 600 }}>{day.name}</div>
            <div className="num small muted">{fmtDuration((now - start.current) / 1000)}</div>
          </div>
          <button className="btn sm" onClick={() => setFinish(true)}>Terminer</button>
        </div>
        <div className="progress" style={{ marginTop: 12 }}><div style={{ width: `${(done / Math.max(1, total)) * 100}%` }} /></div>
      </div>

      <div style={{ padding: '16px 20px 140px', maxWidth: 680, margin: '0 auto' }}>
        <div className="eyebrow">Exercice {idx + 1} / {day.items.length}</div>
        <h2 className="h2" style={{ margin: '4px 0 12px' }}>{ex.name}</h2>
        <Figure pose={ex.pose} />
        <div className="row small muted" style={{ marginTop: 10, gap: 10, flexWrap: 'wrap' }}>
          <span className="tag gold">{item.sets} × {item.reps}</span>
          <span className="tag">Repos {item.restSec} s</span>
          {sug && <span className="tag ok">{sug.text}</span>}
        </div>

        <div className="card pad" style={{ marginTop: 14 }}>
          <div className="set-row tiny faint" style={{ padding: 0 }}>
            <span className="center">Série</span>
            <span className="center">{timed ? 'Durée (s)' : ex.loadable ? 'Charge (kg)' : '—'}</span>
            <span className="center">{timed ? '' : 'Répétitions'}</span>
            <span />
          </div>
          {log.sets.map((s, si) => (
            <div key={si} className={`set-row ${s.done ? 'done' : ''}`}>
              <span className="n">{si + 1}</span>
              {timed ? (
                <>
                  <input className="input num" inputMode="numeric" value={s.sec ?? ''} onChange={(e) => updateSet(si, { sec: +e.target.value || undefined })} />
                  <button className="btn sm soft" onClick={() => setHold({ set: si, end: Date.now() + (s.sec ?? 30) * 1000, total: s.sec ?? 30 })} disabled={s.done}><Icon name="play" size={14} fill />Chrono</button>
                </>
              ) : (
                <>
                  {ex.loadable ? <input className="input num" inputMode="decimal" placeholder="kg" value={s.kg ?? ''} onChange={(e) => updateSet(si, { kg: parseFloat(e.target.value.replace(',', '.')) || undefined })} /> : <span className="center faint small">poids du corps</span>}
                  <input className="input num" inputMode="numeric" value={s.reps ?? ''} onChange={(e) => updateSet(si, { reps: +e.target.value || undefined })} />
                </>
              )}
              <button className={`ok ${s.done ? 'on' : ''}`} onClick={() => markDone(si)} aria-label={`Valider la série ${si + 1}`}><Icon name="check" size={20} stroke={2.4} /></button>
            </div>
          ))}
          <button className="btn sm ghost" style={{ marginTop: 6 }} onClick={() => setLogs((L) => L.map((l, i) => (i === idx ? { ...l, sets: [...l.sets, { ...l.sets[l.sets.length - 1], done: false }] } : l)))}><Icon name="plus" size={16} />Ajouter une série</button>
        </div>

        <details className="card pad" style={{ marginTop: 12 }}>
          <summary style={{ fontWeight: 600, cursor: 'pointer' }}>Conseils techniques</summary>
          <p className="small" style={{ marginTop: 10 }}><b>Départ :</b> {ex.start}</p>
          {ex.execution.map((e, i) => <p key={i} className="small">{i + 1}. {e}</p>)}
          <p className="small muted"><b>À éviter :</b> {ex.mistakes.join(' ')}</p>
        </details>
      </div>

      <div className="composer" style={{ justifyContent: 'space-between' }}>
        <button className="btn soft" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><Icon name="left" size={18} />Précédent</button>
        {idx < day.items.length - 1 ? <button className="btn" onClick={() => setIdx(idx + 1)}>Suivant<Icon name="right" size={18} /></button> : <button className="btn" onClick={() => setFinish(true)}>Terminer<Icon name="check" size={18} /></button>}
      </div>

      {(rest || hold) && (
        <div className="sheet-bg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, background: 'rgba(5,5,6,.82)' }}>
          <div className="center" style={{ color: '#f4efe6' }}>
            <div className="eyebrow" style={{ color: '#d4b26a' }}>{rest ? 'Repos' : ex.name}</div>
            <div className="timer-ring">
              <Ring value={rest ? restLeft / rest.total : holdLeft / hold!.total} size={230} stroke={10} track="rgba(255,255,255,.08)">
                <span className="big" style={{ fontSize: 64, color: '#f4efe6' }}>{rest ? restLeft : holdLeft}</span>
                <span className="small" style={{ color: '#a59e91' }}>secondes</span>
              </Ring>
            </div>
            {rest && idx < day.items.length && <p className="small" style={{ color: '#a59e91' }}>Ensuite : {exById(day.items[Math.min(idx, day.items.length - 1)].exerciseId)?.name}</p>}
            <div className="row" style={{ justifyContent: 'center', gap: 10, marginTop: 14 }}>
              {rest && <button className="btn ghost" style={{ color: '#f4efe6' }} onClick={() => setRest({ ...rest, end: rest.end + 15000, total: rest.total + 15 })}>+15 s</button>}
              <button className="btn" onClick={() => { if (hold) { markDone(hold.set, true); setHold(null); } else setRest(null); }}>{rest ? 'Passer' : 'Terminer'}</button>
            </div>
          </div>
        </div>
      )}

      <Sheet open={finish} onClose={() => setFinish(false)} title="Bilan de séance">
        <p className="muted small">{done} série{done > 1 ? 's' : ''} sur {total} · {fmtDuration((now - start.current) / 1000, 'short')}</p>
        <div className="label" style={{ margin: '14px 0 10px' }}>Ressenti</div>
        <div className="grid3" style={{ gridTemplateColumns: 'repeat(5,1fr)', gap: 6 }}>
          {FEELINGS.map((f, i) => <button key={f} className={`chip ${feeling === i + 1 ? 'gold' : ''}`} style={{ padding: '0 4px', justifyContent: 'center', fontSize: 12 }} onClick={() => setFeeling(i + 1)}>{f}</button>)}
        </div>
        <div className="label" style={{ margin: '18px 0 6px' }}>Effort perçu : <span className="num" style={{ color: 'var(--gold)' }}>{rpe}/10</span></div>
        <input type="range" min={1} max={10} value={rpe} onChange={(e) => setRpe(+e.target.value)} style={{ width: '100%', accentColor: '#c9a467' }} />
        <textarea className="input" style={{ marginTop: 14 }} placeholder="Notes (facultatif)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button className="btn block" style={{ marginTop: 16 }} onClick={save} disabled={done === 0}>Enregistrer la séance</button>
        <button className="btn block ghost" style={{ marginTop: 10 }} onClick={() => nav.close()}>Quitter sans enregistrer</button>
      </Sheet>
    </div>
  );
}
