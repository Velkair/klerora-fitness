// Coach IA : conversation, réponses fondées sur les données réelles, actions directes
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../data/store';
import type { ChatMessage, CoachAction } from '../../data/types';
import { answer, askClaude, currentVdot, newMessage } from '../../engine/coach';
import { today } from '../../engine/dates';
import { createPlan } from '../../engine/running';
import { Icon } from '../Icon';
import { useNav, type Route, type Tab } from '../nav';

const SUGGESTIONS = ['Je veux courir le semi en 1h45', 'Prépare-moi une semaine de course', 'Je suis fatigué, adapte ma séance', 'Analyse ma dernière sortie', 'Fais-moi une séance de jambes de 30 minutes', 'Mes progrès ce mois-ci'];

export function CoachChat() {
  const st = useStore();
  const { chat, profile, sessions, activePlan, settings, upsert, upsertMany, remove, toast, plans } = st;
  const nav = useNav();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat.length, busy]);

  const send = async (q: string) => {
    const t = q.trim();
    if (!t || busy) return;
    setText('');
    const um = newMessage('user', t);
    await upsert('chat', um);
    setBusy(true);
    const ctx = { profile: profile!, sessions, plan: activePlan };
    const local = answer(t, ctx);
    let reply: ChatMessage;
    const generic = local.text.startsWith('Je suis ton coach.');
    if (settings.coachApiKey && (generic || /\?$/.test(t)) && navigator.onLine) {
      try {
        const txt = await askClaude(settings.coachApiKey, chat, t, ctx);
        reply = newMessage('coach', txt, generic ? undefined : local.actions);
      } catch (e) {
        reply = newMessage('coach', `${local.text}\n\n(Coach avancé indisponible : ${(e as Error).message})`, local.actions);
      }
    } else reply = newMessage('coach', local.text, local.actions);
    await new Promise((r) => setTimeout(r, 350));
    await upsert('chat', reply);
    setBusy(false);
  };

  const act = async (a: CoachAction) => {
    if (a.kind === 'open') {
      const [k, id] = a.target.split(':');
      nav.close();
      const map: Record<string, [Tab, Route | undefined]> = {
        routine: ['entrainer', { k: 'routine', id }],
        exercise: ['entrainer', { k: 'exercise', id }],
        run: ['running', id === 'new' ? { k: 'newPlan' } : undefined],
        nutrition: ['nutrition', undefined],
        stats: ['moi', { k: 'stats' }],
        session: ['moi', { k: 'session', id }],
        import: ['running', { k: 'import' }],
      };
      const [tab, route] = map[k] ?? ['accueil', undefined];
      if (k === 'routine') { nav.go(tab, route); nav.open({ kind: 'routine', routineId: id }); return; }
      nav.go(tab, route);
    } else if (a.kind === 'saveWorkout') {
      await upsert('programs', a.program);
      nav.open({ kind: 'workout', program: a.program, dayId: a.program.days[0].id });
    } else if (a.kind === 'createRunPlan') {
      const p = profile!;
      const plan = createPlan({ goal: a.goal, targetSec: a.targetSec, startDate: today(), sessionsPerWeek: p.runSessionsPerWeek, currentKm: p.runKmPerWeek, currentVdot: currentVdot({ profile: p, sessions }).v, level: p.level, days: p.trainingDays, weeks: a.weeks });
      await upsertMany('plans', plans.map((x) => ({ ...x, active: false })));
      await upsert('plans', plan);
      toast('Plan créé');
      nav.close();
      nav.go('running');
    }
  };

  return (
    <div className="fullscreen">
      <div className="player-head">
        <div className="row">
          <button className="icon-btn" onClick={nav.close} aria-label="Fermer"><Icon name="close" size={18} /></button>
          <div className="grow center"><div className="brand">Coach</div><div className="tiny muted">{settings.coachApiKey ? 'Mode avancé activé' : 'Basé sur tes données réelles'}</div></div>
          <button className="icon-btn" onClick={async () => { for (const m of chat) await remove('chat', m.id); }} aria-label="Effacer la conversation"><Icon name="trash" size={16} /></button>
        </div>
      </div>
      <div style={{ padding: '18px 18px 120px', maxWidth: 680, margin: '0 auto' }}>
        {!chat.length && (
          <div className="center" style={{ padding: '20px 0 10px' }}>
            <span className="medallion solid round" style={{ width: 64, height: 64, margin: '0 auto' }}><Icon name="sparkle" size={28} /></span>
            <h2 className="h2" style={{ marginTop: 16 }}>Bonjour {profile?.name}</h2>
            <p className="small muted">J’analyse tes séances, j’adapte tes entraînements et je prépare tes compétitions. Je ne pose pas de diagnostic médical.</p>
          </div>
        )}
        <div className="chat">
          {chat.map((m) => (
            <div key={m.id}>
              <div className={`bubble ${m.role}`}>{m.text}</div>
              {m.actions && m.actions.length > 0 && (
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {m.actions.map((a, i) => <button key={i} className="btn sm" onClick={() => act(a)}>{a.label}</button>)}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="bubble coach faint">…</div>}
          <div ref={end} />
        </div>
        {chat.length < 3 && (
          <div className="wrap" style={{ marginTop: 16 }}>
            {SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input className="input" placeholder="Pose ta question au coach…" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" />
        <button className="icon-btn gold" style={{ width: 48, height: 48 }} type="submit" aria-label="Envoyer" disabled={!text.trim()}><Icon name="right" size={20} stroke={2.2} /></button>
      </form>
    </div>
  );
}
