// Liaison avec le foyer Klerora - Repas
import { useState } from 'react';
import { useStore } from '../data/store';
import { fmtDate, today } from '../engine/dates';
import { Icon } from '../ui/Icon';
import { Toggle } from '../ui/ui';
import * as cloud from './cloud';
import { useCloud } from './SyncPanel';

export function RepasPanel() {
  const st = useStore();
  const cs = useCloud();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const repasCount = st.allRecipes.filter((r) => r.source === 'klerora-repas').length;
  const rp = cs.meta.repas;
  const upcoming = st.repas.plan.filter((p) => p.date >= today()).sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot)).slice(0, 6);
  return (
    <>
      <div className="card hero">
        <div className="eyebrow">Recettes partagées</div>
        <div className="big" style={{ color: '#f4efe6', marginTop: 8, fontSize: 40 }}>{repasCount}<span className="unit">recettes Repas</span></div>
        <p className="small" style={{ color: '#a59e91', marginTop: 8, marginBottom: 0 }}>Les recettes de Klerora - Repas sont intégrées à Fitness : je les propose dans tes repas avec la portion calculée pour ton objectif et ton entraînement du jour. Elles se mettent à jour à chaque nouvelle version.</p>
      </div>
      <div className="section"><span className="eyebrow">Foyer Klerora - Repas</span></div>
      {rp ? (
        <div className="card pad">
          <div className="row"><span className="medallion solid round"><Icon name="link" size={19} /></span><div className="grow"><b>Relié à {rp.name ?? 'ton foyer'}</b><div className="small muted">{rp.code}{cs.meta.repasSync ? ` · mis à jour le ${fmtDate(cs.meta.repasSync.slice(0, 10), { short: true })}` : ''}</div></div></div>
          <ul className="small" style={{ paddingLeft: 18, margin: '14px 0' }}>
            <li>Recettes ajoutées ou modifiées par le foyer, favoris et « je n’ai pas aimé » repris automatiquement.</li>
            <li>Les déjeuners et dîners planifiés dans Repas deviennent tes repas Fitness, en portion adaptée.</li>
          </ul>
          <div className="row" style={{ padding: '10px 0', borderTop: '1px solid var(--hair)' }}>
            <div className="grow"><b className="small">Envoyer mes jours d’entraînement à Repas</b><div className="tiny muted">Repas adapte les repas du foyer les jours de sport (14 prochains jours).</div></div>
            <Toggle on={cs.meta.pushWorkouts} onChange={(v) => cloud.setPushWorkouts(v)} label="Envoyer les entraînements" />
          </div>
          {upcoming.length > 0 && (
            <>
              <div className="label" style={{ margin: '12px 0 8px' }}>Prochains repas du foyer</div>
              {upcoming.map((p) => <div key={p.id} className="row small" style={{ padding: '5px 0' }}><span className="faint" style={{ width: 96 }}>{fmtDate(p.date, { short: true })} · {p.slot === 'dejeuner' ? 'midi' : 'soir'}</span><span className="grow ellipsis">{p.recipeId ? st.recipeById[`repas:${p.recipeId}`]?.name ?? p.recipeId : p.free ?? 'Repas libre'}</span></div>)}
            </>
          )}
          <div className="row" style={{ gap: 8, marginTop: 14 }}>
            <button className="btn sm" onClick={() => cloud.syncNow()}><Icon name="refresh" size={15} />Actualiser</button>
            <button className="btn sm ghost" onClick={() => cloud.unlinkRepas()}>Délier</button>
          </div>
        </div>
      ) : (
        <div className="card pad">
          <p className="small" style={{ marginTop: 0 }}>Relie Fitness à ton foyer pour récupérer en direct le planning des repas, les recettes ajoutées par le foyer et vos favoris. Le code se trouve dans Klerora - Repas → Profil (format FOYER-XXXXXX).</p>
          <div className="row" style={{ gap: 8 }}>
            <input className="input" placeholder="FOYER-XXXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} style={{ height: 46 }} />
            <button className="btn sm" style={{ height: 46 }} disabled={busy || code.length < 8} onClick={async () => { setBusy(true); setErr(''); try { await cloud.linkRepas(code, st.profile!.name); st.toast('Foyer Klerora - Repas relié'); } catch (e) { setErr((e as Error).message); } setBusy(false); }}>Relier</button>
          </div>
          {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</p>}
          <p className="tiny muted" style={{ marginTop: 10, marginBottom: 0 }}>Fitness lit les données du foyer et n’y écrit que tes jours d’entraînement (réglable).</p>
        </div>
      )}
    </>
  );
}
