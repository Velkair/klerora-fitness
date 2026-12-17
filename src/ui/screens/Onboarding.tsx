// Création du profil sportif (première utilisation)
import { useState } from 'react';
import { useStore } from '../../data/store';
import type { ActivityLevel, DietPref, Discipline, Duration, Equipment, Goal, Level, Location, Profile, RaceDistance } from '../../data/types';
import { ACTIVITY_LABEL, DIET_LABEL, DISCIPLINE_LABEL, EQUIPMENT_LABEL, GOAL_LABEL, LEVEL_LABEL, LOCATION_LABEL, RACE_LABEL, RACE_METERS } from '../../data/types';
import { DAYS_S, addDays, today } from '../../engine/dates';
import { fmtDuration, fmtPace, vdot } from '../../engine/pace';
import { createPlan, defaultVdot } from '../../engine/running';
import { generateProgram, generateSoftProgram } from '../../engine/strength';
import { Icon } from '../Icon';
import { Choice, DurationInput, Stepper } from '../ui';

const GOAL_ICON: Record<Goal, string> = { forme: 'heart', perte_poids: 'flame', prise_muscle: 'dumbbell', endurance: 'route', vitesse: 'bolt', force: 'crown', mobilite: 'mobility', competition: 'trophy', bien_etre: 'leaf' };

export function Onboarding() {
  const { saveProfile, setSettings, upsert, settings } = useStore();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>({
    name: '', sex: 'h', age: 30, ageSetOn: today(), heightCm: 178, weightKg: 75, level: 'intermediaire',
    goals: [], disciplines: [], sessionsPerWeek: 3, trainingDays: [0, 2, 4],
    sessionDuration: 30, location: 'domicile', equipment: ['aucun', 'tapis'], constraints: '', activity: 'leger', diet: 'omnivore',
    excludedFoods: [], mealsPerDay: 4, runKmPerWeek: 15, runSessionsPerWeek: 3,
    referenceRace: undefined, createdAt: new Date().toISOString(),
  });
  const [race, setRace] = useState<{ on: boolean; distance: RaceDistance; target: number | null; date: string }>({ on: false, distance: '10k', target: null, date: '' });
  const [excluded, setExcluded] = useState('');
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const STEPS = 9;

  const finish = async () => {
    const profile: Profile = { ...p, excludedFoods: excluded.split(',').map((x) => x.trim()).filter(Boolean), createdAt: new Date().toISOString() };
    await saveProfile(profile);
    // Programme de renforcement adapté
    const mainStrengthGoal: Goal = profile.goals.find((g) => g !== 'competition' && g !== 'endurance' && g !== 'vitesse') ?? profile.goals[0] ?? 'forme';
    const strengthDays = profile.disciplines.includes('course') ? Math.max(2, Math.min(3, profile.sessionsPerWeek - profile.runSessionsPerWeek + 1)) : profile.sessionsPerWeek;
    const softStyles = (['yoga', 'pilates'] as const).filter((d) => profile.disciplines.includes(d));
    const wantsSoft = softStyles.length > 0 && (profile.goals[0] === 'bien_etre' || profile.goals[0] === 'mobilite' || !profile.disciplines.some((d) => d === 'renforcement' || d === 'musculation' || d === 'ppg'));
    const prog = wantsSoft
      ? generateSoftProgram([...softStyles], profile.sessionDuration, profile.level, profile.disciplines.includes('course') ? Math.max(1, profile.sessionsPerWeek - profile.runSessionsPerWeek) : profile.sessionsPerWeek, profile.goals[0] === 'mobilite' ? 'mobilite' : 'bien_etre')
      : generateProgram({ goal: profile.disciplines.includes('course') && (profile.goals[0] === 'competition' || profile.goals[0] === 'endurance') ? 'competition' : mainStrengthGoal, level: profile.level, duration: profile.sessionDuration, location: profile.location, equipment: profile.equipment, frequency: Math.max(1, strengthDays) });
    await upsert('programs', prog);
    // Plan running
    if (profile.disciplines.includes('course') && race.on) {
      const cur = profile.referenceRace ? vdot(RACE_METERS[profile.referenceRace.distance], profile.referenceRace.timeSec) : defaultVdot(profile.level);
      const plan = createPlan({ goal: race.distance, targetSec: race.target ?? undefined, raceDate: race.date || undefined, startDate: today(), sessionsPerWeek: profile.runSessionsPerWeek, currentKm: profile.runKmPerWeek, currentVdot: cur, level: profile.level, days: profile.trainingDays });
      await upsert('plans', plan);
    }
    await setSettings({ onboarded: true });
  };

  const canNext = [p.name.trim().length > 0, p.age > 10 && p.heightCm > 100 && p.weightKg > 30, p.disciplines.length > 0, p.goals.length > 0, p.trainingDays.length > 0, true, true, true, true][step];

  return (
    <div className="onb">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 22 }}>
        <span className="brand">Klerora · Fitness</span>
        <span className="small faint num">{step + 1} / {STEPS}</span>
      </div>
      <div className="dots" style={{ marginBottom: 28 }}>{Array.from({ length: STEPS }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>

      {step === 0 && (
        <>
          <div className="eyebrow">Bienvenue</div>
          <h1 className="h1" style={{ fontSize: 40 }}>Ton coach <span className="gold-text">personnel</span>, partout.</h1>
          <p className="muted" style={{ margin: '14px 0 28px' }}>Programmes sur mesure, plans de course, exercices illustrés, suivi des performances et repas calculés pour ton objectif. Quelques questions pour tout personnaliser.</p>
          <div className="field"><label>Ton prénom</label><input className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Prénom" autoFocus /></div>
          <p className="legal">Tes données restent sur ton iPhone. Klerora - Fitness donne des repères d’entraînement et de nutrition ; il ne remplace pas un avis médical.</p>
        </>
      )}

      {step === 1 && (
        <>
          <div className="eyebrow">Profil</div>
          <h1 className="h1">Qui es-tu, {p.name.trim() || 'champion'} ?</h1>
          <div style={{ marginTop: 22 }} className="stack">
            <div className="grid2">
              <Choice on={p.sex === 'h'} onClick={() => set({ sex: 'h' })} title="Homme" />
              <Choice on={p.sex === 'f'} onClick={() => set({ sex: 'f' })} title="Femme" />
            </div>
            <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Âge</span><Stepper value={p.age} onChange={(v) => set({ age: v })} min={12} max={95} unit="ans" /></div>
            <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Taille</span><Stepper value={p.heightCm} onChange={(v) => set({ heightCm: v })} min={120} max={230} unit="cm" /></div>
            <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Poids</span><Stepper value={p.weightKg} onChange={(v) => set({ weightKg: v })} step={0.5} min={30} max={250} unit="kg" /></div>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div className="eyebrow">Niveau et disciplines</div>
          <h1 className="h1">Ton niveau sportif</h1>
          <div style={{ marginTop: 20 }}>
            {(['debutant', 'intermediaire', 'avance'] as Level[]).map((l) => (
              <Choice key={l} on={p.level === l} onClick={() => set({ level: l })} title={LEVEL_LABEL[l]} sub={l === 'debutant' ? 'Je débute ou je reprends après une longue pause' : l === 'intermediaire' ? 'Je m’entraîne régulièrement depuis quelques mois' : 'Je m’entraîne sérieusement depuis plusieurs années'} />
            ))}
          </div>
          <div className="label" style={{ margin: '22px 0 10px' }}>Disciplines pratiquées</div>
          <div className="wrap">
            {(Object.keys(DISCIPLINE_LABEL) as Discipline[]).map((d) => (
              <button key={d} className={`chip ${p.disciplines.includes(d) ? 'on' : ''}`} onClick={() => set({ disciplines: toggle(p.disciplines, d) })}>{DISCIPLINE_LABEL[d]}</button>
            ))}
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="eyebrow">Objectifs</div>
          <h1 className="h1">Que veux-tu atteindre ?</h1>
          <p className="muted small" style={{ margin: '8px 0 18px' }}>Le premier choisi devient ton objectif principal ; il pilote tes programmes et tes repas.</p>
          {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
            <Choice key={g} icon={GOAL_ICON[g]} on={p.goals.includes(g)} onClick={() => set({ goals: toggle(p.goals, g) })} title={GOAL_LABEL[g]} sub={p.goals[0] === g ? 'Objectif principal' : undefined} />
          ))}
        </>
      )}

      {step === 4 && (
        <>
          <div className="eyebrow">Disponibilités</div>
          <h1 className="h1">Ton rythme d’entraînement</h1>
          <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 20 }}><span className="label">Séances / semaine</span><Stepper value={p.sessionsPerWeek} onChange={(v) => set({ sessionsPerWeek: v })} min={1} max={10} /></div>
          <div className="label" style={{ margin: '22px 0 10px' }}>Jours disponibles</div>
          <div className="grid3" style={{ gridTemplateColumns: 'repeat(7,1fr)', gap: 6 }}>
            {DAYS_S.map((d, i) => (
              <button key={d} className={`chip ${p.trainingDays.includes(i) ? 'gold' : ''}`} style={{ padding: 0, justifyContent: 'center' }} onClick={() => set({ trainingDays: toggle(p.trainingDays, i).sort() })}>{d}</button>
            ))}
          </div>
          <div className="label" style={{ margin: '22px 0 10px' }}>Durée d’une séance</div>
          <div className="seg">
            {([15, 30, 45, 60] as Duration[]).map((d) => <button key={d} className={p.sessionDuration === d ? 'on' : ''} onClick={() => set({ sessionDuration: d })}>{d} min</button>)}
          </div>
        </>
      )}

      {step === 5 && (
        <>
          <div className="eyebrow">Lieu et matériel</div>
          <h1 className="h1">Où t’entraînes-tu ?</h1>
          <div style={{ marginTop: 20 }}>
            {(['domicile', 'salle', 'exterieur'] as Location[]).map((l) => <Choice key={l} on={p.location === l} onClick={() => set({ location: l })} title={LOCATION_LABEL[l]} icon={l === 'domicile' ? 'home' : l === 'salle' ? 'dumbbell' : 'sun'} />)}
          </div>
          {p.location !== 'salle' && (
            <>
              <div className="label" style={{ margin: '18px 0 10px' }}>Matériel disponible</div>
              <div className="wrap">
                {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).filter((e) => e !== 'machines' && e !== 'poulie').map((e) => (
                  <button key={e} className={`chip ${p.equipment.includes(e) ? 'on' : ''}`} onClick={() => set({ equipment: toggle(p.equipment, e) })}>{EQUIPMENT_LABEL[e]}</button>
                ))}
              </div>
            </>
          )}
          {p.location === 'salle' && <p className="small muted" style={{ marginTop: 12 }}>En salle, tout le matériel courant est considéré comme disponible.</p>}
        </>
      )}

      {step === 6 && (
        <>
          <div className="eyebrow">Course à pied</div>
          <h1 className="h1">Ton niveau en running</h1>
          {!p.disciplines.includes('course') ? (
            <p className="muted" style={{ marginTop: 16 }}>Tu n’as pas coché la course à pied : tu pourras l’ajouter plus tard depuis ton profil.</p>
          ) : (
            <div className="stack" style={{ marginTop: 20 }}>
              <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Km / semaine</span><Stepper value={p.runKmPerWeek} onChange={(v) => set({ runKmPerWeek: v })} min={0} max={200} step={5} /></div>
              <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Sorties / semaine</span><Stepper value={p.runSessionsPerWeek} onChange={(v) => set({ runSessionsPerWeek: v })} min={2} max={6} /></div>
              <div className="card pad">
                <div className="label" style={{ marginBottom: 10 }}>Course de référence récente</div>
                <div className="seg" style={{ marginBottom: 12 }}>
                  {(['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => <button key={d} className={p.referenceRace?.distance === d ? 'on' : ''} onClick={() => set({ referenceRace: { distance: d, timeSec: p.referenceRace?.timeSec ?? 0 } })}>{RACE_LABEL[d].replace('Semi-marathon', 'Semi')}</button>)}
                </div>
                <DurationInput value={p.referenceRace?.timeSec ?? null} onChange={(v) => set({ referenceRace: v ? { distance: p.referenceRace?.distance ?? 'semi', timeSec: v } : undefined })} placeholder="1:50:23" />
                {p.referenceRace?.timeSec ? <p className="small muted" style={{ marginTop: 8 }}>Allure moyenne : {fmtPace(p.referenceRace.timeSec / (RACE_METERS[p.referenceRace.distance] / 1000))}</p> : null}
              </div>
              <div className="card pad">
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: race.on ? 12 : 0 }}>
                  <span className="label">Objectif de course</span>
                  <button className={`toggle ${race.on ? 'on' : ''}`} onClick={() => setRace({ ...race, on: !race.on })} aria-label="Objectif de course" />
                </div>
                {race.on && (
                  <>
                    <div className="seg" style={{ marginBottom: 12 }}>
                      {(['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => <button key={d} className={race.distance === d ? 'on' : ''} onClick={() => setRace({ ...race, distance: d })}>{RACE_LABEL[d].replace('Semi-marathon', 'Semi')}</button>)}
                    </div>
                    <div className="grid2">
                      <div className="field" style={{ margin: 0 }}><label>Temps visé</label><DurationInput value={race.target} onChange={(v) => setRace({ ...race, target: v })} placeholder="1:44:59" /></div>
                      <div className="field" style={{ margin: 0 }}><label>Date (facultatif)</label><input className="input" type="date" min={addDays(today(), 28)} value={race.date} onChange={(e) => setRace({ ...race, date: e.target.value })} /></div>
                    </div>
                    {race.target ? <p className="small muted" style={{ marginTop: 10 }}>Soit {fmtPace(race.target / (RACE_METERS[race.distance] / 1000))} de moyenne · {fmtDuration(race.target, 'long')}</p> : null}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {step === 7 && (
        <>
          <div className="eyebrow">Alimentation</div>
          <h1 className="h1">Tes repas</h1>
          <div className="label" style={{ margin: '20px 0 10px' }}>Régime</div>
          <div className="wrap">{(Object.keys(DIET_LABEL) as DietPref[]).map((d) => <button key={d} className={`chip ${p.diet === d ? 'on' : ''}`} onClick={() => set({ diet: d })}>{DIET_LABEL[d]}</button>)}</div>
          <div className="label" style={{ margin: '20px 0 10px' }}>Repas par jour</div>
          <div className="seg">{([3, 4, 5] as const).map((n) => <button key={n} className={p.mealsPerDay === n ? 'on' : ''} onClick={() => set({ mealsPerDay: n })}>{n} {n === 3 ? 'repas' : `dont ${n - 3} collation${n > 4 ? 's' : ''}`}</button>)}</div>
          <div className="label" style={{ margin: '20px 0 10px' }}>Activité quotidienne (hors sport)</div>
          {(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((a) => <Choice key={a} on={p.activity === a} onClick={() => set({ activity: a })} title={ACTIVITY_LABEL[a]} />)}
          <div className="field" style={{ marginTop: 12 }}><label>Aliments à éviter (séparés par des virgules)</label><input className="input" value={excluded} onChange={(e) => setExcluded(e.target.value)} placeholder="ex. champignons, lactose, arachide" /></div>
        </>
      )}

      {step === 8 && (
        <>
          <div className="eyebrow">Dernière étape</div>
          <h1 className="h1">Des contraintes à connaître ?</h1>
          <p className="muted small" style={{ margin: '8px 0 16px' }}>Ex. « genou sensible en descente », « pas de saut le soir », « travail de nuit ». Ces informations servent seulement à adapter tes séances.</p>
          <textarea className="input" value={p.constraints} onChange={(e) => set({ constraints: e.target.value })} placeholder="Facultatif" />
          <div className="card lux pad" style={{ marginTop: 20 }}>
            <div className="row top-align">
              <span className="medallion solid round"><Icon name="sparkle" size={20} /></span>
              <div className="grow">
                <b className="h3">Je prépare tout pour toi</b>
                <p className="small muted" style={{ marginTop: 6 }}>Un programme de renforcement {p.sessionDuration} min adapté à ton matériel{p.disciplines.includes('course') && race.on ? `, un plan ${RACE_LABEL[race.distance].toLowerCase()}${race.target ? ' en ' + fmtDuration(race.target) : ''}` : ''} et tes repas calculés selon ton objectif.</p>
              </div>
            </div>
          </div>
          <p className="legal" style={{ marginTop: 16 }}>Klerora - Fitness ne pose aucun diagnostic et ne remplace pas un professionnel de santé. En cas de douleur, de malaise ou de pathologie, demande l’avis d’un médecin avant de reprendre l’entraînement.</p>
        </>
      )}

      <div className="onb-foot">
        {step > 0 && <button className="btn ghost" onClick={() => setStep(step - 1)} aria-label="Précédent"><Icon name="left" size={20} /></button>}
        {step < STEPS - 1 ? (
          <button className="btn block" disabled={!canNext} onClick={() => setStep(step + 1)}>Continuer</button>
        ) : (
          <button className="btn block" onClick={finish}>Créer mon espace</button>
        )}
      </div>
      {settings.onboarded && null}
    </div>
  );
}
