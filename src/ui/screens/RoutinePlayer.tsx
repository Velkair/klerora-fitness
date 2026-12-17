// Lecteur de routine chronométrée (échauffement, mobilité, étirements, récupération)
import { useEffect, useRef, useState } from 'react';
import { exById } from '../../data/exercises';
import { routineById, routineDuration, sessionTypeOfRoutine, type Routine } from '../../data/routines';
import { useStore } from '../../data/store';
import { uid } from '../../engine/dates';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { Figure, Ring, beep } from '../ui';

export function RoutinePlayer({ id, routine }: { id?: string; routine?: Routine }) {
  const r = routine ?? routineById(id!)!;
  const { settings, upsert, toast } = useStore();
  const nav = useNav();
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(r.steps[0].sec);
  const [paused, setPaused] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef<string | null>(null);
  const step = r.steps[i];
  const ex = exById(step.exerciseId)!;

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setElapsed((e) => e + 1);
      setLeft((l) => {
        const n = l - 1;
        if (step.bothSides && n === Math.floor(step.sec / 2)) beep(settings.sound, settings.vibration);
        if (n <= 3 && n > 0) beep(settings.sound, false);
        if (n <= 0) {
          beep(settings.sound, settings.vibration, true);
          if (i < r.steps.length - 1) { setI(i + 1); return r.steps[i + 1].sec; }
          setPaused(true);
          setTimeout(() => finish(true), 300);
          return 0;
        }
        return n;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [paused, i]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (complete: boolean) => {
    const total = routineDuration(r);
    if (elapsed >= total * 0.6 || complete) {
      const [, programId, programDayId] = r.id.startsWith('prog:') ? r.id.split(':') : [];
      await upsert('sessions', { id: uid(), date: started.current ?? new Date().toISOString(), type: sessionTypeOfRoutine(r), title: r.name, durationSec: Math.max(elapsed, 60), source: 'app', feeling: 4, rpe: r.kind === 'pilates' ? 4 : r.kind === 'yoga' ? 3 : 2, programId, programDayId, updatedAt: new Date().toISOString() });
      toast('Routine terminée et enregistrée');
    }
    nav.close();
  };
  const go = (n: number) => { setI(n); setLeft(r.steps[n].sec); };

  return (
    <div className="fullscreen">
      <div className="player-head">
        <div className="row">
          <button className="icon-btn" onClick={() => finish(false)} aria-label="Fermer"><Icon name="close" size={18} /></button>
          <div className="grow center"><div className="small" style={{ fontWeight: 600 }}>{r.name}</div><div className="small muted">{i + 1} / {r.steps.length}</div></div>
          <span style={{ width: 42 }} />
        </div>
        <div className="row" style={{ gap: 4, marginTop: 12 }}>{r.steps.map((_, k) => <div key={k} className="progress grow"><div style={{ width: k < i ? '100%' : k === i ? `${((step.sec - left) / step.sec) * 100}%` : '0%' }} /></div>)}</div>
      </div>
      <div style={{ padding: '18px 20px 150px', maxWidth: 560, margin: '0 auto' }} className="center">
        <h2 className="h2">{ex.name}</h2>
        <p className="small muted" style={{ minHeight: 20 }}>{step.note ?? (step.bothSides ? (left > step.sec / 2 ? 'Premier côté' : 'Change de côté') : '')}</p>
        <Figure pose={ex.pose} playing={!paused} />
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <Ring value={left / step.sec} size={150} stroke={8}>
            <span className="big" style={{ fontSize: 46 }}>{left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left}</span>
            <span className="tiny muted">{left >= 60 ? 'minutes' : 'secondes'}</span>
          </Ring>
        </div>
        <p className="small" style={{ marginTop: 14, textAlign: 'left' }}>{ex.execution[0]}</p>
        {i < r.steps.length - 1 && <p className="small muted">Ensuite : {exById(r.steps[i + 1].exerciseId)?.name}</p>}
      </div>
      <div className="composer" style={{ justifyContent: 'center' }}>
        <button className="icon-btn" disabled={i === 0} onClick={() => go(i - 1)} aria-label="Précédent"><Icon name="left" size={20} /></button>
        <button className="btn" style={{ minWidth: 170 }} onClick={() => { if (!started.current) started.current = new Date().toISOString(); setPaused(!paused); }}>
          <Icon name={paused ? 'play' : 'pause'} size={18} fill={paused} />{paused ? (elapsed ? 'Reprendre' : 'Démarrer') : 'Pause'}
        </button>
        <button className="icon-btn" onClick={() => (i < r.steps.length - 1 ? go(i + 1) : finish(true))} aria-label="Suivant"><Icon name="right" size={20} /></button>
      </div>
    </div>
  );
}
