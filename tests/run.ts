// Tests des moteurs de Klerora - Fitness (npm test)
import { DOMParser } from 'linkedom';
(globalThis as unknown as { DOMParser: unknown }).DOMParser = DOMParser;
import { EXERCISES, exById } from '../src/data/exercises';
import { POSES } from '../src/data/poses';
import { ROUTINES } from '../src/data/routines';
import { BASE_RECIPES } from '../src/data/recipes';
import type { Profile, Session } from '../src/data/types';
import { RACE_METERS } from '../src/data/types';
import { fmtDuration, fmtPace, parseDuration, predictTime, riegel, splits, trainingPaces, vdot, speedFromPace, paceFromSpeed } from '../src/engine/pace';
import { adaptPlan, createPlan, feasibility, linkSessions } from '../src/engine/running';
import { generateProgram, generateSoftProgram, dayToRoutine, quickWorkout, suggestNext, epley } from '../src/engine/strength';
import { replan, applyEdits } from '../src/engine/running';
import { targetsFor } from '../src/engine/nutrition';
import { available } from '../src/data/exercises';
import { allowed, buildDayPlan, dailyTargets, planMacros } from '../src/engine/nutrition';
import { parseCsv, parseFit, parseGpx, parseTcx, toSessions } from '../src/engine/importers';
import { answer } from '../src/engine/coach';
import { buildIcs } from '../src/engine/ics';
import { badges, recovery, runRecords, weekStreak, weekly } from '../src/engine/stats';
import { weekSchedule } from '../src/engine/schedule';
import { addDays, mondayOf, today } from '../src/engine/dates';
import { repasBaseRecipes } from '../src/repas/adapter';
import { maskDigits, parseMasked } from '../src/ui/ui';

let fails = 0, n = 0;
const ok = (cond: unknown, msg: string) => { n++; if (!cond) { fails++; console.error('✗ ' + msg); } };
const near = (a: number, b: number, tol: number, msg: string) => ok(Math.abs(a - b) <= tol, `${msg} (obtenu ${a}, attendu ${b} ± ${tol})`);

/* ---------- Allures ---------- */
near(vdot(5000, 1200), 49.8, 0.15, 'VDOT 5 km en 20:00');
near(vdot(10000, 2400), 51.9, 0.3, 'VDOT 10 km en 40:00');
near(predictTime(vdot(5000, 1200), 10000), 2492, 15, 'Prédiction 10 km depuis 5 km 20:00 (≈ 41:32)');
ok(parseDuration('1:50:23') === 6623 && parseDuration("4'58") === 298 && parseDuration('1h45') === 6300 && parseDuration('45') === 2700, 'Lecture des durées');
ok(fmtDuration(6623) === '1:50:23' && fmtPace(298) === '4:58 /km', 'Formats');
near(6300 / 21.0975, 298.6, 0.2, 'Allure semi 1:45:00');
near(speedFromPace(300), 12, 1e-9, '5:00/km = 12 km/h');
near(paceFromSpeed(15), 240, 1e-9, '15 km/h = 4:00/km');
near(riegel(10000, 2400, 21097.5), 5294, 2, 'Riegel');
const sp = splits(21097.5, 6300, 1000);
near(sp[sp.length - 1].timeSec, 6300, 0.01, 'Temps de passage : temps final exact');
ok(sp.length === 22, 'Passages au km sur semi : 21 + arrivée');
const spn = splits(10000, 2400, 1000, 2);
near(spn[spn.length - 1].timeSec, 2400, 0.01, 'Negative split : même temps final');
ok(spn[0].paceSec > spn[spn.length - 1].paceSec, 'Negative split : départ plus lent');
const tp = trainingPaces(vdot(21097.5, 6300));
ok(tp.ef.min > tp.marathon.max && tp.marathon.min > tp.seuil.max && tp.seuil.min > tp.intervalle.max && tp.intervalle.min > tp.repetition.max, 'Zones ordonnées');

/* ---------- Plans running ---------- */
const v0 = vdot(21097.5, 6623);
const semi = createPlan({ goal: 'semi', targetSec: 6299, raceDate: '2027-04-11', startDate: '2026-12-21', sessionsPerWeek: 4, currentKm: 25, currentVdot: v0, level: 'intermediaire', days: [1, 3, 5, 6] });
ok(semi.weeks.length === 16, `Semi : 16 semaines (obtenu ${semi.weeks.length})`);
const last = semi.weeks[semi.weeks.length - 1];
ok(last.runs.some((r) => r.type === 'course' && r.date === '2027-04-11'), 'Course au jour J');
ok(!last.runs.some((r) => r.date === '2027-04-10'), 'Aucune séance la veille');
ok(semi.weeks.some((w) => w.phase === 'allegement') && semi.weeks.some((w) => w.phase === 'affutage'), 'Allègement + affûtage');
ok(feasibility(v0, semi.goalVdot, 16, 'intermediaire').status === 'realiste', '1:50:23 → 1:44:59 réaliste en 16 sem.');
for (const goal of ['5k', '10k', 'semi', 'marathon', 'endurance', 'vitesse'] as const) {
  for (const spw of [2, 3, 4, 5, 6]) for (const lvl of ['debutant', 'intermediaire', 'avance'] as const) {
    const p = createPlan({ goal, startDate: '2026-12-16', sessionsPerWeek: spw, currentKm: lvl === 'debutant' ? 12 : 30, currentVdot: 40, level: lvl, days: [] });
    let lastBuild = p.weeks[0].km;
    for (const w of p.weeks.slice(1)) {
      if (w.phase === 'base' || w.phase === 'developpement' || w.phase === 'specifique') {
        ok(w.km <= Math.max(lastBuild * 1.1 + 1.5, 26), `${goal}/${spw}/${lvl} sem.${w.index + 1} : +${Math.round((w.km / lastBuild - 1) * 100)} % (${lastBuild} → ${w.km})`);
        lastBuild = w.km;
      }
      ok(w.runs.length === Math.min(6, Math.max(2, spw)) || w.phase === 'course', `${goal}/${spw} : nb de sorties semaine ${w.index + 1}`);
      ok(w.runs.every((r) => r.distanceKm >= 3 && r.pace.min > 120 && r.pace.max < 900), `${goal}/${spw} : séances valides`);
    }
  }
}
// Adaptation : séances manquées / fatigue
{
  const start = addDays(mondayOf(today()), -14);
  const plan = createPlan({ goal: '10k', targetSec: 2700, startDate: start, sessionsPerWeek: 4, currentKm: 25, currentVdot: 42, level: 'intermediaire', days: [1, 3, 5, 6] });
  const due = plan.weeks.flatMap((w) => w.runs).filter((r) => r.date < today()).slice(0, 4);
  const sess: Session[] = due.slice(0, 3).map((r, i) => ({ id: 's' + i, date: r.date + 'T18:00:00.000Z', type: 'course', title: 'x', durationSec: 2400, distanceM: 6000, feeling: 1, source: 'manuel', updatedAt: '' }));
  const linked = linkSessions(plan, sess);
  ok(linked.weeks.flatMap((w) => w.runs).filter((r) => r.doneSessionId).length === 3, 'Liaison séances réalisées → plan');
  const ad = adaptPlan(plan, sess);
  ok(ad.messages.length === 1 && ad.plan.mods.length >= 1, 'Ressenti difficile → plan allégé');
  const cw = ad.plan.weeks.findIndex((w) => today() >= w.start && today() < addDays(w.start, 7));
  ok(ad.plan.weeks[cw + 1].km < plan.weeks[cw + 1].km, 'Semaine suivante allégée');
  const again = adaptPlan(ad.plan, sess);
  ok(again.messages.length === 0, 'Pas de double ajustement');
}

/* ---------- Exercices, illustrations, routines ---------- */
ok(EXERCISES.length >= 65, `Bibliothèque : ${EXERCISES.length} exercices`);
for (const e of EXERCISES) {
  ok(POSES[e.pose], `Illustration de ${e.id}`);
  ok(e.execution.length && e.mistakes.length && e.safety.length && e.start && e.description, `Fiche complète ${e.id}`);
}
ok(new Set(EXERCISES.map((e) => e.id)).size === EXERCISES.length, 'Identifiants uniques');
for (const cat of ['pectoraux', 'dos', 'epaules', 'bras', 'abdominaux', 'jambes', 'fessiers', 'cardio', 'mobilite', 'yoga', 'pilates']) ok(EXERCISES.filter((e) => e.category === cat).length >= 3, `Catégorie ${cat}`);
for (const r of ROUTINES) for (const s of r.steps) ok(exById(s.exerciseId), `Routine ${r.id} → ${s.exerciseId}`);

/* ---------- Programmes ---------- */
let progCount = 0;
for (const goal of ['forme', 'perte_poids', 'prise_muscle', 'force', 'endurance', 'competition', 'mobilite', 'vitesse'] as const)
  for (const level of ['debutant', 'intermediaire', 'avance'] as const)
    for (const duration of [15, 30, 45, 60] as const)
      for (const [location, equipment] of [['domicile', ['aucun']], ['domicile', ['halteres', 'banc', 'elastiques']], ['salle', []], ['exterieur', ['aucun']]] as const)
        for (const frequency of [1, 3, 5]) {
          const p = generateProgram({ goal, level, duration, location, equipment: [...equipment], frequency });
          progCount++;
          ok(p.days.length >= 1 && p.days.every((d) => d.items.length >= 3), `Programme ${goal}/${level}/${duration}/${location}/${frequency}`);
          for (const d of p.days) for (const it of d.items) {
            const ex = exById(it.exerciseId);
            ok(ex && available(ex, p.equipment) && ex.location.includes(location), `Matériel respecté ${goal}/${location} → ${it.exerciseId}`);
            ok(new Set(d.items.map((x) => x.exerciseId)).size === d.items.length, 'Pas de doublon dans une séance');
          }
        }
ok(progCount > 1000, `${progCount} combinaisons de programmes testées`);
ok(quickWorkout('jambes', 30, { level: 'intermediaire', equipment: ['aucun'], location: 'domicile', goals: ['forme'] }).days[0].items.every((i) => ['jambes', 'fessiers', 'abdominaux'].includes(exById(i.exerciseId)!.category)), 'Séance jambes ciblée');
near(epley(100, 5), 116.7, 0.1, 'Epley');
{
  const s: Session[] = [{ id: 'a', date: '2026-12-01T10:00:00Z', type: 'muscu', title: '', durationSec: 1, source: 'app', updatedAt: '', exercises: [{ exerciseId: 'squat_barre', sets: [{ kg: 80, reps: 8, done: true }, { kg: 80, reps: 8, done: true }] }] }];
  ok(suggestNext('squat_barre', '6-8', s)?.kg === 85, 'Double progression : +5 kg bas du corps');
  ok(suggestNext('squat_barre', '8-12', s)?.kg === 80, 'Double progression : charge conservée');
}

/* ---------- Nutrition ---------- */
const prof: Profile = { name: 'Alex', sex: 'h', age: 30, ageSetOn: '2026-12-16', heightCm: 178, weightKg: 75, level: 'intermediaire', goals: ['competition'], disciplines: ['course'], sessionsPerWeek: 4, trainingDays: [1, 3, 5, 6], sessionDuration: 45, location: 'domicile', equipment: ['aucun'], constraints: '', activity: 'actif', diet: 'omnivore', excludedFoods: [], mealsPerDay: 4, runKmPerWeek: 25, runSessionsPerWeek: 4, createdAt: '' };
const t0 = dailyTargets(prof, 0);
near(t0.bmr, 1718, 1, 'Mifflin-St Jeor homme 30 ans 178 cm 75 kg');
near(t0.protein * 4 + t0.carbs * 4 + t0.fat * 9, t0.kcal, 15, 'Macros cohérentes avec les calories');
const tl = dailyTargets({ ...prof, goals: ['perte_poids'] }, 0);
ok(tl.kcal < t0.kcal && t0.kcal - tl.kcal <= 551 && tl.kcal >= 1500, 'Déficit modéré et plancher de sécurité');
ok(dailyTargets({ ...prof, sex: 'f', weightKg: 48, heightCm: 158, goals: ['perte_poids'], activity: 'sedentaire' }, 0).kcal >= 1200, 'Plancher 1200 kcal (femme)');
ok(dailyTargets({ ...prof, goals: ['prise_muscle'] }, 0).kcal > t0.kcal, 'Surplus prise de muscle');
const repas = repasBaseRecipes();
ok(repas.length >= 100, `Recettes Klerora - Repas intégrées : ${repas.length}`);
ok(repas.every((r) => r.perServing.kcal > 80 && r.perServing.kcal < 1500 && r.steps.length > 0), 'Recettes Repas : nutrition par portion plausible');
ok(BASE_RECIPES.every((r) => r.perServing.kcal > 100), 'Recettes Fitness : nutrition calculée');
const all = [...BASE_RECIPES, ...repas];
const macroDev: number[][] = [];
for (const diet of ['omnivore', 'vegetarien', 'pescetarien', 'vegan'] as const) for (const meals of [3, 4, 5] as const) for (const goal of ['perte_poids', 'prise_muscle', 'competition', 'forme'] as const) for (const ex of [0, 600]) {
  const pp = { ...prof, diet, mealsPerDay: meals, goals: [goal] };
  const tt = dailyTargets(pp, ex);
  for (const d of ['2027-01-05', '2027-01-06', '2027-01-07']) {
    const plan = buildDayPlan(d, pp, tt, all, ex ? 'soir' : 'aucun');
    const m = planMacros(plan, Object.fromEntries(all.map((r) => [r.id, r])));
    ok(plan.meals.length === meals + (ex && meals === 3 ? 1 : 0), `${diet}/${meals}/${goal} : nombre de repas`);
    ok(Math.abs(m.kcal - tt.kcal) / tt.kcal < 0.2, `${diet}/${meals}/${goal}/${ex} : ${m.kcal} kcal pour ${tt.kcal} visées`);
    macroDev.push([Math.abs(m.protein - tt.protein) / tt.protein, Math.abs(m.carbs - tt.carbs) / tt.carbs, Math.abs(m.fat - tt.fat) / tt.fat]);
    ok(plan.meals.every((x) => allowed(all.find((r) => r.id === x.recipeId)!, pp)), `${diet} : régime respecté`);
    ok(new Set(plan.meals.map((x) => x.recipeId)).size === plan.meals.length, 'Pas deux fois la même recette dans la journée');
  }
}
{ const avg = (k: number) => macroDev.reduce((t, x) => t + x[k], 0) / macroDev.length; console.log(`Écart moyen aux cibles : prot ${Math.round(avg(0) * 100)} %, gluc ${Math.round(avg(1) * 100)} %, lip ${Math.round(avg(2) * 100)} %`); ok(avg(0) < 0.25 && avg(1) < 0.25 && avg(2) < 0.35, 'Macros proches des cibles en moyenne'); }
ok(buildDayPlan('2027-01-05', { ...prof, excludedFoods: ['saumon', 'arachide'] }, t0, all, 'aucun').meals.every((m) => !/saumon|cacahu/i.test(all.find((r) => r.id === m.recipeId)!.name)), 'Aliments exclus respectés');

/* ---------- Imports ---------- */
const gpx = `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>Footing</name><type>running</type><trkseg>
<trkpt lat="48.8566" lon="2.3522"><ele>35</ele><time>2026-12-10T07:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
<trkpt lat="48.8656" lon="2.3522"><ele>40</ele><time>2026-12-10T07:05:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>150</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
</trkseg></trk></gpx>`;
const g = parseGpx(gpx)[0];
near(g.distanceM!, 1001, 3, 'GPX distance (haversine)');
ok(g.durationSec === 300 && g.elevationM === 5 && g.type === 'course' && g.title === 'Footing', 'GPX durée / dénivelé / type');
// (fréquence cardiaque des extensions Garmin : vérifiée dans le navigateur, linkedom ne gère pas les préfixes XML)
const tcx = `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>2026-12-12T08:00:00Z</Id>
<Lap StartTime="2026-12-12T08:00:00Z"><TotalTimeSeconds>300</TotalTimeSeconds><DistanceMeters>1000</DistanceMeters><Calories>70</Calories><AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>160</Value></MaximumHeartRateBpm></Lap>
<Lap StartTime="2026-12-12T08:05:00Z"><TotalTimeSeconds>290</TotalTimeSeconds><DistanceMeters>1000</DistanceMeters><Calories>72</Calories><AverageHeartRateBpm><Value>156</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>165</Value></MaximumHeartRateBpm></Lap>
</Activity></Activities></TrainingCenterDatabase>`;
const tc = parseTcx(tcx)[0];
ok(tc.distanceM === 2000 && tc.durationSec === 590 && tc.calories === 142 && tc.maxHr === 165 && tc.laps!.length === 2 && tc.avgHr === 153, 'TCX tours, FC, calories');
const csv = `"Type d'activité","Date","Favori","Titre","Distance","Calories","Durée","Fréquence cardiaque moyenne","Fréquence cardiaque maximale","Ascension totale"
"Course à pied","2026-12-14 07:30:00","false","Sortie longue","15,02","1 050","01:20:15","145","162","120"
"Musculation","2026-12-13 18:00:00","false","Renfo","0,00","300","00:45:00","110","140","--"`;
const cs = parseCsv(csv);
ok(cs.length === 2 && cs[0].type === 'course' && Math.round(cs[0].distanceM!) === 15020 && cs[0].durationSec === 4815 && cs[0].avgHr === 145 && cs[1].type === 'muscu', 'CSV Garmin Connect (FR)');
ok(cs[0].calories === 1050, 'CSV : séparateur de milliers');
// FIT synthétique : en-tête + définition « session » + données
{
  const fields: [number, number, number][] = [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [16, 1, 0x02], [17, 1, 0x02], [5, 1, 0x00], [11, 2, 0x84]];
  const def = [0x40, 0, 0, 18, 0, fields.length, ...fields.flat()];
  const startFit = Date.UTC(2026, 11, 15, 6, 0, 0) / 1000 - Date.UTC(1989, 11, 31) / 1000;
  const body: number[] = [0x00];
  const u32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  body.push(...u32(startFit + 3000), ...u32(startFit), ...u32(3005000), ...u32(3000000), ...u32(1000000), 148, 171, 1, ...[0x58, 0x02]);
  const data = [...def, ...body];
  const head = [14, 0x20, 0x08, 0x08, ...u32(data.length), 0x2e, 0x46, 0x49, 0x54, 0, 0];
  const buf = new Uint8Array([...head, ...data, 0, 0]).buffer;
  const f = parseFit(buf)[0];
  ok(f && f.type === 'course' && f.distanceM === 10000 && f.durationSec === 3000 && f.avgHr === 148 && f.maxHr === 171 && f.calories === 600 && f.date === '2026-12-15T06:00:00.000Z', 'FIT : session Garmin décodée');
  const ts = toSessions([f, f], [], 'test.fit');
  ok(ts.added.length === 1 && ts.duplicates === 1, 'Import : doublons écartés');
}

/* ---------- Stats, coach, calendrier ---------- */
{
  const runs: Session[] = [
    { id: 'r1', date: '2026-11-01T08:00:00Z', type: 'course', title: '', durationSec: 6623, distanceM: 21100, source: 'manuel', updatedAt: '', isTest: true },
    { id: 'r2', date: '2026-11-15T08:00:00Z', type: 'course', title: '', durationSec: 2700, distanceM: 10050, source: 'manuel', updatedAt: '' },
  ];
  const rec = runRecords(runs);
  ok(rec.find((r) => r.distance === 'semi')?.timeSec !== undefined && Math.abs(rec.find((r) => r.distance === '10k')!.timeSec - 2686.6) < 1, 'Records ramenés à la distance');
  ok(weekly(runs, 12, '2026-11-20').length === 12, 'Agrégats hebdomadaires');
  ok(badges(runs).find((b) => b.id === 'semi')?.earned, 'Badge semi');
  ok(['frais', 'optimal', 'charge', 'surcharge'].includes(recovery(runs).status), 'Récupération');
  const streakS: Session[] = [0, 7, 14].map((d, i) => ({ id: 'w' + i, date: addDays(mondayOf(today()), -d - 5) + 'T10:00:00Z', type: 'muscu', title: '', durationSec: 1800, source: 'app', updatedAt: '' }));
  ok(weekStreak(streakS) === 3, 'Série de semaines (semaine en cours non pénalisante)');
  const ctx = { profile: { ...prof, referenceRace: { distance: 'semi' as const, timeSec: 6623 } }, sessions: runs, plan: semi };
  ok(answer('Je veux courir 10 km en moins de 45 minutes', ctx).actions?.[0].kind === 'createRunPlan', 'Coach : objectif chrono');
  ok(/semi/i.test(answer('je vise le semi en 1h45', ctx).text) && answer('je vise le semi en 1h45', ctx).actions?.[0].kind === 'createRunPlan', 'Coach : semi en 1h45');
  ok(answer('Je suis fatigué, adapte ma séance', ctx).text.includes('récupération') || answer('Je suis fatigué, adapte ma séance', ctx).text.includes('facile'), 'Coach : fatigue');
  ok(answer('Analyse ma dernière sortie', ctx).text.includes('10,05 km'), 'Coach : analyse de sortie');
  ok(answer('Fais-moi une séance de jambes de 30 minutes', ctx).actions?.[0].kind === 'saveWorkout', 'Coach : séance jambes');
  ok(/diagnostic/.test(answer('j’ai mal au genou quand je cours', ctx).text), 'Coach : pas de diagnostic');
  ok(answer('Prépare-moi une semaine de course', ctx).text.includes('Semaine'), 'Coach : semaine de course');
  ok(/Départ/.test(answer('Explique-moi la fente bulgare', ctx).text), 'Coach : explication exercice');
  const ics = buildIcs([{ uid: 'a', date: '2027-01-05', time: '18:30', durationMin: 50, title: 'Seuil, 3 × 10 min', description: 'Ligne 1\nLigne 2; test' }]);
  ok(ics.includes('BEGIN:VEVENT') && ics.includes('DTSTART;TZID=Europe/Paris:20270105T183000') && ics.includes('DTEND;TZID=Europe/Paris:20270105T192000') && ics.includes('Seuil\\, 3 × 10 min') && ics.includes('TRIGGER:-PT') === false, 'Export Calendrier');
  const sch = weekSchedule(semi.weeks[2].start, prof, semi, generateProgram({ goal: 'competition', level: 'intermediaire', duration: 45, location: 'domicile', equipment: ['aucun'], frequency: 2 }), []);
  ok(sch.filter((x) => x.kind === 'run').length === 4 && sch.some((x) => x.kind === 'muscu'), 'Agenda : sorties + renfo');
}

// Agenda sur des semaines antérieures à la création du programme (index négatif)
{
  const prog = generateProgram({ goal: 'forme', level: 'debutant', duration: 30, location: 'domicile', equipment: ['aucun'], frequency: 3 });
  let okAll = true;
  for (let w = -10; w < 10; w++) for (const it of weekSchedule(addDays(mondayOf(today()), w * 7), prof, undefined, prog, [])) if (!it.day?.name) okAll = false;
  ok(okAll, 'Agenda : semaines passées et futures');
}

/* ---------- Yoga, Pilates, objectifs modifiables ---------- */
for (const styles of [['yoga'], ['pilates'], ['mobilite'], ['yoga', 'pilates']] as ('yoga' | 'pilates' | 'mobilite')[][])
  for (const d of [15, 30, 45, 60] as const) for (const lvl of ['debutant', 'intermediaire', 'avance'] as const) {
    const sp = generateSoftProgram(styles, d, lvl, 3);
    ok(sp.days.length === 3 && sp.days.every((x) => x.items.length >= 4), `Programme ${styles.join('+')} ${d} min ${lvl}`);
    for (const day of sp.days) {
      const r = dayToRoutine(sp, day);
      const total = r.steps.reduce((t, x) => t + x.sec, 0) + r.steps.length * 8;
      ok(Math.abs(total - d * 60) / (d * 60) < 0.2, `Durée remplie ${styles.join('+')} ${d} min ${lvl} : ${Math.round(total / 60)} min`);
      ok(r.steps.every((x) => exById(x.exerciseId) && (lvl === 'avance' || exById(x.exerciseId)!.level !== 'avance')), 'Niveau des postures respecté');
    }
    if (styles.length === 2) ok(sp.days[0].style === 'yoga' && sp.days[1].style === 'pilates', 'Alternance yoga / Pilates');
  }
ok(quickWorkout('yoga', 30, { level: 'debutant', equipment: ['aucun'], location: 'domicile', goals: ['bien_etre'] }).style === 'yoga', 'Séance express yoga');
ok(answer('fais-moi une séance de pilates de 15 minutes', { profile: prof, sessions: [] }).actions?.[0].kind === 'saveWorkout', 'Coach : Pilates');
ok(parseCsv(`"Type d'activité","Date","Titre","Distance","Calories","Durée"\n"Yoga","2026-12-14 07:30:00","Yoga","0,00","120","00:45:00"\n"Pilates","2026-12-15 07:30:00","Pilates","0,00","150","00:50:00"`).map((x) => x.type).join() === 'yoga,pilates', 'Import CSV yoga / Pilates');
{
  const start = addDays(mondayOf(today()), -14);
  const pl = createPlan({ goal: 'semi', targetSec: 6600, startDate: start, sessionsPerWeek: 4, currentKm: 25, currentVdot: 40, level: 'intermediaire', days: [1, 3, 5, 6] });
  const r2 = replan(pl, { targetSec: 6300, sessionsPerWeek: 5 }, []);
  ok(JSON.stringify(r2.weeks.slice(0, 2)) === JSON.stringify(pl.weeks.slice(0, 2)) && JSON.stringify(r2.weeks[2]) !== JSON.stringify(pl.weeks[2]), 'Modification d’objectif : semaines passées conservées');
  ok(r2.targetSec === 6300 && r2.weeks[3].runs.length === 5 && r2.name.includes('1:45:00'), 'Modification d’objectif : plan recalculé');
  const rid = pl.weeks[3].runs[0].id;
  const ed = applyEdits(pl.weeks, { [rid]: { distanceKm: 12, title: 'Ma séance', date: addDays(pl.weeks[3].start, 2) } });
  const er = ed[3].runs.find((x) => x.id === rid)!;
  ok(er.distanceKm === 12 && er.title === 'Ma séance' && er.day === 2, 'Séance du plan modifiée à la main');
  const r3 = replan({ ...pl, edits: { [rid]: { distanceKm: 12 } } }, { sessionsPerWeek: 4 }, []);
  ok(r3.weeks[3].runs.find((x) => x.id === rid)?.distanceKm === 12, 'Modification conservée après recalcul');
}
{
  const tm = targetsFor(prof, { nutritionMode: 'manuel', manualTargets: { kcal: 2200, protein: 150, carbs: 250, fat: 70, addTraining: true } }, 400);
  ok(tm.kcal === 2600 && tm.protein === 150 && tm.carbs === 350 && tm.fat === 70, 'Nutrition : chiffres personnalisés + dépense des séances');
  ok(targetsFor(prof, { nutritionMode: 'auto', manualTargets: { kcal: 1, protein: 1, carbs: 1, fat: 1, addTraining: false } }, 0).kcal === dailyTargets(prof, 0).kcal, 'Nutrition : mode automatique');
}

/* ---------- Saisie des temps au clavier numérique ---------- */
ok(maskDigits('458') === '4:58' && maskDigits('4500') === '45:00' && maskDigits('14459') === '1:44:59' && maskDigits('1:44:59') === '1:44:59' && maskDigits('14000') === '1:40:00', 'Masque de saisie : « : » ajoutés automatiquement');
ok(parseMasked('1:44:59') === 6299 && parseMasked('4:58') === 298 && parseMasked('45') === 2700 && parseMasked('4:75') === null && parseMasked('') === null, 'Masque de saisie : lecture');
console.log(`${n - fails}/${n} vérifications réussies`);
if (fails) process.exit(1);
