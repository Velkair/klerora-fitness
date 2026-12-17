// Pont entre la base locale et le serveur + écrans de réglage de la synchronisation
import { useEffect, useRef, useState } from 'react';
import { useStore, type RepasCache } from '../data/store';
import { addDays, fmtDate, mondayOf, today } from '../engine/dates';
import { weekSchedule } from '../engine/schedule';
import { Icon } from '../ui/Icon';
import * as cloud from './cloud';

export function useCloud() {
  const [s, setS] = useState(cloud.getState());
  useEffect(() => cloud.subscribe(setS), []);
  return s;
}

/** Monté une fois dans l'appli : branche les écritures locales sur la file d'envoi */
export function CloudBridge() {
  const st = useStore();
  const stRef = useRef(st);
  stRef.current = st;
  useEffect(() => {
    st.onWrite((c, items, deleted) => {
      for (const it of items as { id: string; value?: unknown }[]) {
        if (c === 'kv') cloud.enqueue('kv', it.id, it.value);
        else cloud.enqueue(c, it.id, deleted ? null : it, !!deleted);
      }
    });
    void cloud.start(
      (items) => stRef.current.applyRemote(items),
      async (items) => {
        const cur: RepasCache = stRef.current.repas;
        const maps = { recipes: new Map(cur.recipes.map((x) => [x.id, x])), ingredients: new Map(cur.ingredients.map((x) => [x.id, x])), plan: new Map(cur.plan.map((x) => [x.id, x])), ratings: new Map(cur.ratings.map((x) => [x.id, x])) } as Record<string, Map<string, unknown>>;
        for (const it of items) {
          const m = maps[it.kind];
          if (!m) continue;
          if (it.deleted || !it.data) m.delete(it.id);
          else m.set(it.id, it.data);
        }
        const cutoff = addDays(today(), -14);
        await stRef.current.setRepas({
          recipes: [...maps.recipes.values()] as RepasCache['recipes'],
          ingredients: [...maps.ingredients.values()] as RepasCache['ingredients'],
          plan: ([...maps.plan.values()] as RepasCache['plan']).filter((p) => p.date >= cutoff),
          ratings: [...maps.ratings.values()] as RepasCache['ratings'],
        });
      },
    );
    return () => st.onWrite(null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Jours d'entraînement → Klerora - Repas (pour adapter les repas du foyer)
  const cs = useCloud();
  useEffect(() => {
    if (!cs.meta.repas || !cs.meta.pushWorkouts || !st.profile) return;
    const t = setTimeout(() => {
      const days: { date: string; type: string; minutes: number; long: boolean }[] = [];
      for (let w = 0; w < 3; w++) {
        for (const it of weekSchedule(addDays(mondayOf(today()), w * 7), st.profile!, st.activePlan, st.activeProgram, st.sessions)) {
          if (it.date < today() || it.date > addDays(today(), 13) || days.some((d) => d.date === it.date)) continue;
          days.push({ date: it.date, type: it.kind === 'run' ? 'Course à pied' : it.style === 'yoga' || it.style === 'pilates' || it.style === 'mobilite' ? 'Autre' : 'Musculation', minutes: it.durationMin, long: (it.distanceKm ?? 0) >= 15 || it.durationMin >= 90 });
        }
      }
      void cloud.pushWorkoutsToRepas(days.sort((a, b) => a.date.localeCompare(b.date)));
    }, 1500);
    return () => clearTimeout(t);
  }, [cs.meta.repas, cs.meta.pushWorkouts, st.profile, st.activePlan, st.activeProgram, st.sessions]);
  return null;
}

const STATUS: Record<cloud.Status, [string, string]> = { off: ['Désactivée', ''], syncing: ['Synchronisation…', 'gold'], ok: ['À jour', 'ok'], offline: ['Hors connexion', 'warn'], error: ['Erreur', 'danger'] };

export function SyncPanel() {
  const st = useStore();
  const cs = useCloud();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const sp = cs.meta.space;
  if (sp) {
    return (
      <div className="card pad">
        <div className="row"><span className="medallion solid round"><Icon name="cloud" size={19} /></span><div className="grow"><b>Synchronisation active</b><div className="small muted">{cs.meta.lastSync ? `Dernière : ${fmtDate(cs.meta.lastSync.slice(0, 10), { short: true })} à ${cs.meta.lastSync.slice(11, 16).replace(':', 'h')} (UTC)` : '—'}</div></div><span className={`tag ${STATUS[cs.status][1]}`}>{STATUS[cs.status][0]}</span></div>
        <div className="card lux pad center" style={{ marginTop: 14 }}>
          <div className="tiny muted">Code de ton espace</div>
          <div className="num gold-text" style={{ fontSize: 26, letterSpacing: '0.08em', marginTop: 4 }}>{sp.code}</div>
          <div className="tiny muted" style={{ marginTop: 4 }}>Saisis ce code sur ton Mac ou un autre appareil pour retrouver tes données.</div>
        </div>
        {cs.pending > 0 && <p className="small muted" style={{ marginTop: 10 }}>{cs.pending} modification{cs.pending > 1 ? 's' : ''} en attente d’envoi.</p>}
        {cs.error && <p className="small" style={{ color: 'var(--danger)' }}>{cs.error}</p>}
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn sm" onClick={() => cloud.syncNow()}><Icon name="refresh" size={15} />Synchroniser</button>
          <button className="btn sm soft" onClick={() => { void navigator.clipboard?.writeText(sp.code); st.toast('Code copié'); }}>Copier le code</button>
          <button className="btn sm ghost" onClick={() => { if (confirm('Arrêter la synchronisation sur cet appareil ? Tes données restent sur le téléphone et sur le serveur.')) void cloud.leaveSpace(); }}>Arrêter</button>
        </div>
      </div>
    );
  }
  return (
    <div className="card pad">
      <p className="small" style={{ marginTop: 0 }}>Retrouve tes séances, plans et repas sur tous tes appareils (iPhone, Mac…). Gratuit, sur le même serveur que Klerora - Projets et Klerora - Repas. Ton espace Fitness est personnel : personne d’autre n’y a accès sans son code.</p>
      <button className="btn block" disabled={busy} onClick={() => run(async () => { const c = await cloud.createSpace(st.profile!.name, st.snapshot()); st.toast(`Espace créé : ${c}`); })}>Activer sur cet appareil</button>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <input className="input" placeholder="FOYER-XXXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} style={{ height: 46 }} />
        <button className="btn sm soft" style={{ height: 46 }} disabled={busy || code.length < 8} onClick={() => run(async () => { const snap = st.snapshot(); await st.applyRemote([...st.plans, ...st.programs].map((x) => ({ kind: st.plans.includes(x as never) ? 'plans' : 'programs', id: x.id, data: null, deleted: true }))); await cloud.joinSpace(code, st.profile!.name, snap); st.toast('Appareil relié à ton espace'); })}>Rejoindre</button>
      </div>
      <p className="tiny muted" style={{ marginTop: 8, marginBottom: 0 }}>Déjà activé sur un autre appareil ? Saisis son code ici.</p>
      {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</p>}
    </div>
  );
}

export { cloud };
