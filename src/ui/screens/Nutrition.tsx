// Nutrition : besoins du jour selon l'objectif et l'entraînement, repas proposés, journal, recettes, poids
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../data/store';
import type { DayPlan, FoodLogEntry, Macros, MealType, PlannedMeal, Recipe } from '../../data/types';
import { GOAL_LABEL, MEAL_LABEL } from '../../data/types';
import { addDays, fmtDate, mondayOf, relDay, today, uid, DAYS_S, weekday } from '../../engine/dates';
import { allowed, bmi, buildDayPlan, targetsFor, planMacros, scale, slotsFor, sumMacros, trainingOfDay } from '../../engine/nutrition';
import { weekSchedule } from '../../engine/schedule';
import { Icon } from '../Icon';
import { useNav } from '../nav';
import { Empty, Header, Line, Progress, Ring, Section, Sheet, Stepper } from '../ui';
import { RepasPanel } from '../../sync/RepasPanel';

function MacroBar({ label, value, target, unit = 'g' }: { label: string; value: number; target: number; unit?: string }) {
  return (
    <div>
      <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 5 }}><span className="muted">{label}</span><span className="num">{value}<span className="faint"> / {target} {unit}</span></span></div>
      <Progress value={value / Math.max(1, target)} />
    </div>
  );
}

export function NutritionScreen() {
  const st = useStore();
  const { profile, sessions, activePlan, activeProgram, dayplans, foodlog, allRecipes, recipeById, upsert, remove, toast } = st;
  const nav = useNav();
  const p = profile!;
  const [date, setDate] = useState(today());
  const [addOpen, setAddOpen] = useState(false);
  const [swap, setSwap] = useState<number | null>(null);

  const planned = weekSchedule(mondayOf(date), p, activePlan, activeProgram, sessions).filter((w) => w.date === date && !w.doneSessionId);
  const tr = trainingOfDay(date, sessions, planned.map((w) => ({ type: w.kind === 'run' ? 'course' : w.style && w.style !== 'renfo' ? w.style : 'muscu', durationMin: w.durationMin, distanceKm: w.distanceKm })), p.weightKg);
  const targets = targetsFor(p, st.settings, tr.kcal);
  const saved = dayplans.find((d) => d.date === date);
  // Déjeuner et dîner planifiés dans Klerora - Repas : repris en priorité, portion adaptée à l'objectif
  const repasLocked: PlannedMeal[] = useMemo(() => {
    const slots = slotsFor(p.mealsPerDay, tr.when);
    return st.repas.plan
      .filter((x) => x.date === date && x.recipeId && recipeById[`repas:${x.recipeId}`])
      .map((x) => {
        const r = recipeById[`repas:${x.recipeId}`];
        const share = slots.find((s) => s.mealType === x.slot)?.share ?? 0.33;
        const portions = Math.min(2.5, Math.max(0.5, Math.round(((targets.kcal * share) / Math.max(50, r.perServing.kcal)) * 4) / 4));
        return { mealType: x.slot, recipeId: r.id, portions, locked: true };
      });
  }, [st.repas.plan, date, recipeById, targets.kcal, p.mealsPerDay, tr.when]);
  const plan: DayPlan = useMemo(() => saved ?? buildDayPlan(date, p, targets, allRecipes, tr.when, repasLocked), [saved, date, p, targets.kcal, allRecipes, tr.when, repasLocked]); // eslint-disable-line react-hooks/exhaustive-deps
  const pm = planMacros(plan, recipeById);
  const logs = foodlog.filter((f) => f.date === date);
  const eaten = sumMacros(logs.map((l) => l.macros));

  const savePlan = (meals: PlannedMeal[]) => upsert('dayplans', { id: date, date, meals } as DayPlan & { id: string });
  const regenerate = () => {
    const locked = [...plan.meals.filter((m) => m.locked), ...repasLocked.filter((r) => !plan.meals.some((m) => m.locked && m.mealType === r.mealType))];
    const fresh = buildDayPlan(date + '#' + Math.random().toString(36).slice(2, 5), p, targets, allRecipes, tr.when, locked);
    savePlan(fresh.meals);
  };
  const logMeal = async (m: PlannedMeal) => {
    const r = recipeById[m.recipeId];
    if (!r) return;
    const e: FoodLogEntry = { id: uid(), date, mealType: m.mealType, recipeId: r.id, label: r.name, portions: m.portions, macros: scale(r.perServing, m.portions), createdAt: new Date().toISOString() };
    await upsert('foodlog', e);
    toast(`${r.name} ajouté au journal`);
  };
  const isLogged = (m: PlannedMeal) => logs.some((l) => l.recipeId === m.recipeId && l.mealType === m.mealType);

  return (
    <div className="screen">
      <Header eyebrow="Nutrition" title="Repas" right={<><button className="icon-btn" onClick={() => nav.push({ k: 'recipes' })} aria-label="Recettes"><Icon name="book" size={19} /></button><button className="icon-btn gold" onClick={() => nav.open({ kind: 'coach' })} aria-label="Coach IA"><Icon name="sparkle" size={19} /></button></>} />
      <div className="chips" style={{ marginBottom: 14 }}>
        {Array.from({ length: 9 }, (_, i) => addDays(today(), i - 2)).map((d) => (
          <button key={d} className={`chip ${d === date ? 'on' : ''}`} onClick={() => setDate(d)} style={{ flexDirection: 'column', height: 54, minWidth: 50, justifyContent: 'center', gap: 0 }}>
            <span className="tiny" style={{ opacity: 0.7 }}>{DAYS_S[weekday(d)]}</span><span className="num">{+d.slice(8)}</span>
          </button>
        ))}
      </div>

      <div className="card hero">
        <div className="row">
          <Ring value={(eaten.kcal || pm.kcal) / targets.kcal} size={112} stroke={9} track="rgba(255,255,255,.08)">
            <span className="num" style={{ fontSize: 24, color: '#f4efe6' }}>{targets.kcal.toLocaleString('fr-FR')}</span>
            <span className="tiny" style={{ color: '#a59e91' }}>kcal visées</span>
          </Ring>
          <div className="grow" style={{ color: '#f4efe6' }}>
            <div className="eyebrow">{GOAL_LABEL[targets.goal]}</div>
            <div className="small" style={{ color: '#d8d0c2', marginTop: 6 }}>{tr.kcal ? `Entraînement : +${tr.kcal} kcal` : 'Jour de repos'}</div>
            <div className="small" style={{ color: '#a59e91' }}>Entretien {targets.maintenance} kcal{targets.adjustment ? ` · ${targets.adjustment > 0 ? '+' : ''}${targets.adjustment}` : ''}</div>
            <div className="small" style={{ color: '#a59e91' }}><Icon name="drop" size={13} /> Eau : {(targets.waterMl / 1000).toLocaleString('fr-FR')} L</div>
          </div>
        </div>
        <p className="tiny" style={{ color: '#a59e91', marginTop: 12, marginBottom: 0 }}>{targets.note}</p>
        <button className="btn sm" style={{ marginTop: 12 }} onClick={() => nav.go('moi', { k: 'goals' })}><Icon name="edit" size={15} />Modifier mes chiffres</button>
      </div>

      <div className="card pad stack" style={{ marginTop: 12 }}>
        <MacroBar label="Protéines" value={eaten.protein || pm.protein} target={targets.protein} />
        <MacroBar label="Glucides" value={eaten.carbs || pm.carbs} target={targets.carbs} />
        <MacroBar label="Lipides" value={eaten.fat || pm.fat} target={targets.fat} />
        <p className="tiny muted" style={{ margin: 0 }}>{eaten.kcal ? `Consommé : ${eaten.kcal} kcal sur ${targets.kcal}` : `Repas proposés : ${pm.kcal} kcal (${pm.kcal - targets.kcal >= 0 ? '+' : ''}${pm.kcal - targets.kcal})`}</p>
      </div>

      <Section title={`Repas proposés · ${relDay(date)}`} action="Régénérer" onAction={regenerate} />
      <div className="stack">
        {plan.meals.map((m, i) => {
          const r = recipeById[m.recipeId];
          if (!r) return null;
          const mm = scale(r.perServing, m.portions);
          const logged = isLogged(m);
          return (
            <div key={i} className={`card pad ${m.locked ? 'lux' : ''}`}>
              <div className="row">
                <span className="medallion" style={{ fontSize: 22 }}>{r.emoji ?? '🍽️'}</span>
                <button className="grow" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'recipe', id: r.id, portions: m.portions })}>
                  <div className="tiny" style={{ color: 'var(--gold)', fontWeight: 600 }}>{MEAL_LABEL[m.mealType]}{r.source === 'klerora-repas' ? ' · Klerora - Repas' : ''}</div>
                  <b style={{ display: 'block' }}>{r.name}</b>
                  <span className="small muted">{m.portions !== 1 ? `${m.portions.toLocaleString('fr-FR')} portion${m.portions > 1 ? 's' : ''} · ` : ''}{mm.kcal} kcal · {mm.protein} g prot.</span>
                </button>
              </div>
              <div className="row" style={{ marginTop: 12, gap: 8 }}>
                <button className={`btn sm ${logged ? 'soft' : ''}`} style={{ flex: 1 }} onClick={() => !logged && logMeal(m)}>{logged ? <><Icon name="check" size={15} />Mangé</> : 'J’ai mangé ça'}</button>
                <button className="icon-btn" onClick={() => setSwap(i)} aria-label="Changer de repas"><Icon name="swap" size={17} /></button>
                <button className="icon-btn" style={m.locked ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined} onClick={() => savePlan(plan.meals.map((x, j) => (j === i ? { ...x, locked: !x.locked } : x)))} aria-label="Verrouiller"><Icon name="lock" size={17} /></button>
              </div>
            </div>
          );
        })}
        {!plan.meals.length && <Empty icon="leaf" title="Aucune recette compatible" text="Assouplis tes aliments exclus ou ajoute des recettes depuis Klerora - Repas." />}
      </div>

      <Section title="Journal du jour" action="Ajouter" onAction={() => setAddOpen(true)} />
      {logs.length ? (
        <div className="card list">
          {logs.map((l) => (
            <div key={l.id} className="item">
              <div className="grow"><b className="small">{l.label}</b><div className="tiny muted">{MEAL_LABEL[l.mealType]} · {l.macros.kcal} kcal · P {l.macros.protein} · G {l.macros.carbs} · L {l.macros.fat}</div></div>
              <button className="icon-btn" onClick={() => remove('foodlog', l.id)} aria-label="Supprimer"><Icon name="trash" size={16} /></button>
            </div>
          ))}
        </div>
      ) : <div className="card pad small muted">Appuie sur « J’ai mangé ça » ou ajoute un aliment pour suivre tes apports réels.</div>}

      <Section title="Suivi" />
      <div className="grid2">
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'weight' })}><span className="medallion"><Icon name="scale" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Poids</div><div className="small muted num">{p.weightKg.toLocaleString('fr-FR')} kg</div></button>
        <button className="card pad" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'repas' })}><span className="medallion"><Icon name="link" size={19} /></span><div style={{ marginTop: 10, fontWeight: 600 }}>Klerora - Repas</div><div className="small muted">Recettes du foyer</div></button>
      </div>
      <p className="legal" style={{ marginTop: 18 }}>Repères indicatifs calculés avec la formule de Mifflin-St Jeor et ta dépense d’entraînement. Ils ne remplacent pas l’avis d’un médecin ou d’un diététicien.</p>

      <AddFoodSheet open={addOpen} onClose={() => setAddOpen(false)} date={date} />
      <SwapSheet open={swap !== null} onClose={() => setSwap(null)} meal={swap !== null ? plan.meals[swap] : undefined} target={targets.kcal} onPick={(r, portions) => { savePlan(plan.meals.map((x, j) => (j === swap ? { ...x, recipeId: r.id, portions } : x))); setSwap(null); }} share={swap !== null && pm.kcal ? (scale(recipeById[plan.meals[swap].recipeId]?.perServing ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 }, plan.meals[swap].portions).kcal) : 0} />
    </div>
  );
}

function SwapSheet({ open, onClose, meal, onPick, share }: { open: boolean; onClose: () => void; meal?: PlannedMeal; target: number; share: number; onPick: (r: Recipe, portions: number) => void }) {
  const { allRecipes, profile } = useStore();
  if (!meal) return null;
  const cands = allRecipes.filter((r) => r.mealTypes.includes(meal.mealType) && allowed(r, profile!) && r.id !== meal.recipeId);
  return (
    <Sheet open={open} onClose={onClose} title={`Remplacer · ${MEAL_LABEL[meal.mealType]}`}>
      <p className="small muted">Portions ajustées pour garder environ {share} kcal.</p>
      <div className="card list">
        {cands.map((r) => {
          const portions = Math.min(2.5, Math.max(0.5, Math.round((share / Math.max(50, r.perServing.kcal)) * 4) / 4));
          const m = scale(r.perServing, portions);
          return (
            <button key={r.id} className="item" onClick={() => onPick(r, portions)}>
              <span className="medallion" style={{ fontSize: 20 }}>{r.emoji ?? '🍽️'}</span>
              <div className="grow"><b className="small">{r.name}</b><div className="tiny muted">{portions.toLocaleString('fr-FR')} portion · {m.kcal} kcal · {m.protein} g prot.{r.source === 'klerora-repas' ? ' · Repas' : ''}</div></div>
              {r.favorite && <Icon name="star" size={16} fill className="gold-text" />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

function AddFoodSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const { upsert, toast } = useStore();
  const [label, setLabel] = useState('');
  const [mealType, setMealType] = useState<MealType>('collation');
  const [m, setM] = useState<Macros>({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const save = async () => {
    await upsert('foodlog', { id: uid(), date, mealType, label: label || 'Aliment', portions: 1, macros: m, createdAt: new Date().toISOString() } as FoodLogEntry);
    toast('Ajouté au journal');
    setLabel(''); setM({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    onClose();
  };
  const num = (k: keyof Macros, l: string) => <div className="field"><label>{l}</label><input className="input num" inputMode="decimal" value={m[k] || ''} onChange={(e) => setM({ ...m, [k]: parseFloat(e.target.value.replace(',', '.')) || 0 })} /></div>;
  return (
    <Sheet open={open} onClose={onClose} title="Ajouter un aliment">
      <div className="field"><label>Nom</label><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. sandwich jambon-beurre" /></div>
      <div className="field"><label>Repas</label><select className="input" value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>{(Object.keys(MEAL_LABEL) as MealType[]).map((t) => <option key={t} value={t}>{MEAL_LABEL[t]}</option>)}</select></div>
      <div className="grid2">{num('kcal', 'Calories')}{num('protein', 'Protéines (g)')}{num('carbs', 'Glucides (g)')}{num('fat', 'Lipides (g)')}</div>
      <button className="btn block" onClick={save} disabled={!m.kcal}>Ajouter</button>
    </Sheet>
  );
}

export function RecipeDetail({ id, portions: p0 }: { id: string; portions?: number }) {
  const { recipeById, settings, setSettings, upsert, toast } = useStore();
  const nav = useNav();
  const r = recipeById[id];
  const [portions, setPortions] = useState(p0 ?? 1);
  if (!r) return <div className="screen sub"><Header onBack={nav.back} /><Empty icon="info" title="Recette introuvable" /></div>;
  const m = scale(r.perServing, portions);
  const fav = settings.favorites.includes(r.id);
  const flags = [r.diet.vegan && 'Végan', !r.diet.vegan && r.diet.vegetarien && 'Végétarien', r.diet.sansGluten && 'Sans gluten', r.diet.sansLactose && 'Sans lactose'].filter(Boolean) as string[];
  return (
    <div className="screen sub">
      <Header onBack={nav.back} right={<button className="icon-btn" style={fav ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined} onClick={() => setSettings({ favorites: fav ? settings.favorites.filter((x) => x !== r.id) : [...settings.favorites, r.id] })} aria-label="Favori"><Icon name="star" size={18} fill={fav} /></button>} />
      <div className="center" style={{ fontSize: 64, lineHeight: 1 }}>{r.emoji ?? '🍽️'}</div>
      <div className="eyebrow center" style={{ marginTop: 12 }}>{r.mealTypes.map((t) => MEAL_LABEL[t]).join(' · ')}</div>
      <h1 className="h1 center" style={{ marginBottom: 6 }}>{r.name}</h1>
      <p className="small muted center">{r.prepMin} min{r.source === 'klerora-repas' ? ' · recette Klerora - Repas' : ''}</p>
      <div className="row" style={{ justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>{flags.map((f) => <span key={f} className="tag ok">{f}</span>)}{r.tags.filter((t) => !t.startsWith('allergène') && !['vegetal', 'oeuf', 'boeuf', 'porc', 'agneau', 'poisson', 'fruits-de-mer'].includes(t)).slice(0, 3).map((t) => <span key={t} className="tag gold">{t === 'volaille' ? 'Volaille' : t.charAt(0).toUpperCase() + t.slice(1)}</span>)}</div>
      <div className="card pad row" style={{ justifyContent: 'space-between' }}><span className="label">Portions</span><Stepper value={portions} onChange={setPortions} step={0.25} min={0.25} max={6} format={(v) => v.toLocaleString('fr-FR')} /></div>
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(4,1fr)', marginTop: 12, gap: 8 }}>
        {([['kcal', m.kcal, ''], ['Prot.', m.protein, 'g'], ['Gluc.', m.carbs, 'g'], ['Lip.', m.fat, 'g']] as const).map(([l, v, u]) => <div key={l} className="card kpi center" style={{ padding: 10 }}><div className="num" style={{ fontSize: 18 }}>{v}<span className="unit">{u}</span></div><div className="tiny muted">{l}</div></div>)}
      </div>
      <Section title="Ingrédients" />
      <div className="card list">
        {r.ingredients.map((i, k) => <div key={k} className="row" style={{ padding: '11px 16px' }}><span className="grow small">{i.name}</span><span className="num small muted">{i.grams ? `${Math.round(i.grams * portions)} g` : i.qty ? `${(i.qty * portions).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${i.unit ?? ''}` : ''}</span></div>)}
      </div>
      <Section title="Préparation" />
      <div className="card pad">{r.steps.map((s, k) => <div key={k} className="row top-align" style={{ marginBottom: k < r.steps.length - 1 ? 12 : 0 }}><span className="medallion solid round" style={{ width: 26, height: 26, fontSize: 12, fontWeight: 700 }}>{k + 1}</span><span className="grow small">{s}</span></div>)}</div>
      <button className="btn block" style={{ marginTop: 18 }} onClick={async () => { await upsert('foodlog', { id: uid(), date: today(), mealType: r.mealTypes[0], recipeId: r.id, label: r.name, portions, macros: m, createdAt: new Date().toISOString() } as FoodLogEntry); toast('Ajouté au journal du jour'); }}>Ajouter au journal du jour</button>
      <p className="tiny muted" style={{ marginTop: 10 }}>Valeurs estimées à partir des quantités et des tables nutritionnelles moyennes.</p>
    </div>
  );
}

export function RecipeLibrary() {
  const { allRecipes, profile } = useStore();
  const nav = useNav();
  const [q, setQ] = useState('');
  const [type, setType] = useState<MealType | 'tous'>('tous');
  const [filter, setFilter] = useState<'tous' | 'proteine' | 'compatible' | 'repas' | 'favoris'>('compatible');
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = allRecipes
    .filter((r) => (type === 'tous' || r.mealTypes.includes(type)) && (!q || norm(r.name + r.tags.join(' ')).includes(norm(q))))
    .filter((r) => filter === 'tous' || (filter === 'proteine' && r.perServing.protein / Math.max(1, r.perServing.kcal) > 0.07) || (filter === 'compatible' && allowed(r, profile!)) || (filter === 'repas' && r.source === 'klerora-repas') || (filter === 'favoris' && r.favorite))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name));
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow={`${allRecipes.length} recettes`} title="Recettes" />
      <input className="input" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      <div className="chips">{(['compatible', 'proteine', 'favoris', 'repas', 'tous'] as const).map((f) => <button key={f} className={`chip ${filter === f ? 'gold' : ''}`} onClick={() => setFilter(f)}>{{ compatible: 'Pour moi', proteine: 'Riches en protéines', favoris: 'Favoris', repas: 'Klerora - Repas', tous: 'Toutes' }[f]}</button>)}</div>
      <div className="chips" style={{ marginTop: 4 }}>{(['tous', 'petit_dejeuner', 'dejeuner', 'diner', 'collation', 'pre_entrainement', 'post_entrainement'] as const).map((t) => <button key={t} className={`chip ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>{t === 'tous' ? 'Tous les repas' : MEAL_LABEL[t]}</button>)}</div>
      <div className="card list" style={{ marginTop: 10 }}>
        {list.map((r) => (
          <button key={r.id} className="item" onClick={() => nav.push({ k: 'recipe', id: r.id })}>
            <span className="medallion" style={{ fontSize: 20 }}>{r.emoji ?? '🍽️'}</span>
            <div className="grow"><b className="small ellipsis" style={{ display: 'block' }}>{r.name}</b><span className="tiny muted">{r.perServing.kcal} kcal · {r.perServing.protein} g prot. · {r.prepMin} min</span></div>
            {r.favorite && <Icon name="star" size={15} fill className="gold-text" />}
          </button>
        ))}
        {!list.length && <div className="pad small muted" style={{ padding: 16 }}>Aucune recette ne correspond.</div>}
      </div>
    </div>
  );
}

export function WeightView() {
  const { weights, profile, upsert, remove, saveProfile, toast } = useStore();
  const nav = useNav();
  const p = profile!;
  const [kg, setKg] = useState(p.weightKg);
  const [target, setTarget] = useState(p.targetWeightKg ?? p.weightKg);
  const b = bmi(p.weightKg, p.heightCm);
  const add = async () => {
    await upsert('weights', { id: uid(), date: today(), kg });
    await saveProfile({ ...p, weightKg: kg });
    toast('Poids enregistré : tes besoins sont recalculés');
  };
  useEffect(() => { setKg(p.weightKg); }, [p.weightKg]);
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Suivi" title="Poids" />
      <div className="card hero center">
        <div className="eyebrow">Poids actuel</div>
        <div className="big" style={{ color: '#f4efe6', marginTop: 6 }}>{p.weightKg.toLocaleString('fr-FR')}<span className="unit">kg</span></div>
        <div className="small" style={{ color: '#a59e91', marginTop: 6 }}>IMC {b.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} (repère général, qui ne tient pas compte de la masse musculaire)</div>
      </div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 12 }}><Stepper value={kg} onChange={setKg} step={0.1} min={30} max={250} unit="kg" format={(v) => v.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} /><button className="btn sm" onClick={add}>Enregistrer</button></div>
      <div className="card pad row" style={{ justifyContent: 'space-between', marginTop: 10 }}><span className="label">Objectif</span><Stepper value={target} onChange={(v) => { setTarget(v); saveProfile({ ...p, targetWeightKg: v }); }} step={0.5} min={30} max={250} unit="kg" /></div>
      <Section title="Évolution" />
      <div className="card pad"><Line data={weights.slice(-30).map((w) => ({ label: fmtDate(w.date, { short: true }), value: w.kg }))} format={(v) => `${v.toLocaleString('fr-FR')} kg`} /></div>
      {weights.length > 0 && (
        <div className="card list" style={{ marginTop: 12 }}>
          {[...weights].reverse().slice(0, 12).map((w) => <div key={w.id} className="item"><span className="grow small">{fmtDate(w.date, { weekday: true, year: true })}</span><span className="num">{w.kg.toLocaleString('fr-FR')} kg</span><button className="icon-btn" onClick={() => remove('weights', w.id)} aria-label="Supprimer"><Icon name="trash" size={15} /></button></div>)}
        </div>
      )}
      <p className="legal" style={{ marginTop: 16 }}>Une évolution de 0,3 à 0,7 % du poids par semaine est un rythme raisonnable. Pèse-toi idéalement le matin, à jeun, dans les mêmes conditions.</p>
    </div>
  );
}

export function RepasLink() {
  const nav = useNav();
  return (
    <div className="screen sub">
      <Header onBack={nav.back} eyebrow="Connexion" title="Klerora - Repas" />
      <RepasPanel />
    </div>
  );
}
