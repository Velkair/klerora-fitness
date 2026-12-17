// Coach IA : comprend les demandes en français et répond à partir des données réelles de l'utilisateur.
// Fonctionne hors connexion. Ne pose jamais de diagnostic et renvoie vers un professionnel de santé en cas de douleur.
import { EXERCISES, exById } from '../data/exercises';
import { routineById } from '../data/routines';
import type { ChatMessage, CoachAction, Duration, Profile, RaceDistance, Session } from '../data/types';
import { GOAL_LABEL, RACE_LABEL, RACE_METERS, RUN_TYPE_LABEL } from '../data/types';
import { addDays, fmtDate, today, uid, weekday, DAYS } from './dates';
import { dailyTargets, sessionKcal } from './nutrition';
import { fmtDuration, fmtKm, fmtPace, parseDuration, predictTime, trainingPaces, vdot } from './pace';
import { defaultVdot, feasibility, isRace, recentVdot, type FullPlan } from './running';
import { periodTotals, recovery, runRecords } from './stats';
import { quickWorkout } from './strength';

export interface CoachContext {
  profile: Profile;
  sessions: Session[];
  plan?: FullPlan;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');

export function currentVdot(ctx: CoachContext): { v: number; source: string } {
  const rv = recentVdot(ctx.sessions);
  if (rv) return { v: rv.vdot, source: `ta sortie du ${fmtDate(rv.session.date.slice(0, 10), { short: true })}` };
  const ref = ctx.profile.referenceRace;
  if (ref) return { v: vdot(RACE_METERS[ref.distance], ref.timeSec), source: `ton ${RACE_LABEL[ref.distance].toLowerCase()} en ${fmtDuration(ref.timeSec)}` };
  return { v: defaultVdot(ctx.profile.level), source: 'ton niveau déclaré' };
}

function parseRaceGoal(q: string): { distance: RaceDistance; sec?: number } | null {
  let distance: RaceDistance | null = null;
  if (/semi|21[,.]?1? ?k|21 ?km/.test(q)) distance = 'semi';
  else if (/marathon|42 ?k/.test(q)) distance = 'marathon';
  else if (/\b10 ?(km|k|bornes)\b/.test(q)) distance = '10k';
  else if (/\b5 ?(km|k|bornes)\b/.test(q)) distance = '5k';
  if (!distance) return null;
  // temps : « 45 minutes », « 1h45 », « 1 h 45 », « 44:30 »
  const t = q.match(/(\d+)\s*h\s*(\d{1,2})?/) ?? null;
  let sec: number | undefined;
  if (t) sec = +t[1] * 3600 + +(t[2] ?? 0) * 60;
  else {
    const m = q.match(/(\d{1,3})\s*(min|minutes|mn)\b/) ?? q.match(/en (?:moins de )?(\d{1,2}:\d{2}(?::\d{2})?)/);
    if (m) sec = m[2] ? +m[1] * 60 : parseDuration(m[1]) ?? undefined;
  }
  return { distance, sec };
}

function focusOf(q: string): Parameters<typeof quickWorkout>[0] | null {
  if (/yoga/.test(q)) return 'yoga';
  if (/pilates/.test(q)) return 'pilates';
  if (/jambe|cuisse|quadri|squat/.test(q)) return 'jambes';
  if (/fessier|fesse|glute/.test(q)) return 'fessiers';
  if (/pec|poitrine|torse/.test(q)) return 'pectoraux';
  if (/dos|tirage/.test(q)) return 'dos';
  if (/epaule/.test(q)) return 'epaules';
  if (/bras|biceps|triceps/.test(q)) return 'bras';
  if (/abdo|gainage|ventre|core/.test(q)) return 'abdos';
  if (/haut du corps/.test(q)) return 'haut';
  if (/cardio|bruler|hiit|transpirer/.test(q)) return 'cardio';
  if (/mobilite|souplesse|etirement/.test(q)) return 'mobilite';
  if (/corps entier|full|complete|tout le corps/.test(q)) return 'full';
  return null;
}
function durationOf(q: string): Duration {
  const m = q.match(/(\d{2})\s*(min|minutes|mn)/);
  const n = m ? +m[1] : 30;
  return (n <= 20 ? 15 : n <= 35 ? 30 : n <= 50 ? 45 : 60) as Duration;
}

const PAIN = /douleur|mal (au|a la|aux|a l)|blesse|blessure|tendin|entorse|claquage|elongation|genou qui|cheville qui|j ai mal|souffre/;

export interface CoachReply { text: string; actions?: CoachAction[] }

export function answer(input: string, ctx: CoachContext): CoachReply {
  const q = norm(input);
  const p = ctx.profile;
  const now = today();

  // 0) Douleur : jamais de diagnostic
  if (PAIN.test(q)) {
    return {
      text:
        'Je ne peux pas poser de diagnostic ni remplacer un professionnel de santé. Quand une douleur apparaît :\n\n' +
        '• arrête ou adapte la séance plutôt que de forcer ;\n• privilégie le repos relatif et des activités qui ne réveillent pas la douleur ;\n' +
        '• si elle persiste plus de quelques jours, augmente, gêne la marche ou s’accompagne d’un gonflement, consulte un médecin, un kinésithérapeute ou un podologue.\n\n' +
        'En attendant, je peux te proposer une séance de mobilité douce qui n’implique pas la zone douloureuse.',
      actions: [{ kind: 'open', label: 'Routine récupération', target: 'routine:recuperation' }],
    };
  }

  // 1) Objectif chrono
  const race = parseRaceGoal(q);
  if (race && (race.sec || /objectif|courir|vise|veux|prepar/.test(q))) {
    const cur = currentVdot(ctx);
    const curPred = predictTime(cur.v, RACE_METERS[race.distance]);
    if (!race.sec) {
      return {
        text: `D’après ${cur.source}, ton temps estimé sur ${RACE_LABEL[race.distance]} est d’environ ${fmtDuration(curPred)} (${fmtPace(curPred / (RACE_METERS[race.distance] / 1000))}). Indique-moi un temps visé (ex. « en 1h45 ») et je prépare le plan.`,
        actions: [{ kind: 'open', label: 'Créer un plan running', target: 'run:new' }],
      };
    }
    const goalV = vdot(RACE_METERS[race.distance], race.sec);
    const weeks = race.distance === 'marathon' ? 16 : race.distance === 'semi' ? 12 : race.distance === '10k' ? 10 : 8;
    const f = feasibility(cur.v, goalV, weeks, p.level);
    const pace = race.sec / (RACE_METERS[race.distance] / 1000);
    const tp = trainingPaces(goalV);
    return {
      text:
        `Objectif : ${RACE_LABEL[race.distance]} en ${fmtDuration(race.sec)}, soit ${fmtPace(pace)} de moyenne.\n\n` +
        `Aujourd’hui, d’après ${cur.source}, tu es estimé à ${fmtDuration(curPred)}. ${f.message}\n\n` +
        `Les allures clés de ce plan :\n• Endurance : ${fmtPace(tp.ef.min, false)}–${fmtPace(tp.ef.max)}\n• Seuil : ${fmtPace(tp.seuil.min)}\n• Fractionné : ${fmtPace(tp.intervalle.min)}\n• Allure course : ${fmtPace(pace)}\n\n` +
        `Je te propose ${weeks} semaines avec ${p.runSessionsPerWeek} sorties par semaine, une semaine d’allègement toutes les 4 semaines et un affûtage avant la course.`,
      actions: [{ kind: 'createRunPlan', label: `Créer le plan ${weeks} semaines`, goal: race.distance, targetSec: race.sec, weeks }],
    };
  }

  // 2) Fatigue → adapter la séance
  if (/fatigu|creve|epuise|pas en forme|mal dormi|crevé|lessive|sans energie|adapte ma seance/.test(q)) {
    const next = ctx.plan?.weeks.flatMap((w) => w.runs).find((r) => r.date >= now && !r.doneSessionId && !r.skipped);
    const rec = recovery(ctx.sessions);
    let txt = 'Bonne idée de m’en parler : adapter vaut mieux que forcer.\n\n';
    if (next) {
      const easy = trainingPaces(currentVdot(ctx).v);
      const intense = !['ef', 'recuperation'].includes(next.type);
      txt += intense
        ? `Ta prochaine séance (${next.title}, ${next.date === now ? 'aujourd’hui' : fmtDate(next.date, { weekday: true })}) est intense. Remplace-la par 30 à 40 min en endurance très facile (${fmtPace(easy.recuperation.min, false)}–${fmtPace(easy.recuperation.max)}) ou par la routine de récupération. Tu pourras décaler la séance de qualité de 1 à 2 jours.\n\n`
        : `Ta prochaine séance (${next.title}) est déjà facile : raccourcis-la d’un tiers et reste en aisance respiratoire totale.\n\n`;
    } else txt += 'Aujourd’hui, privilégie 20 à 30 min de marche ou de mobilité, ou un jour de repos complet.\n\n';
    txt += `Ta charge récente : ${rec.message}\n\nPense aussi au sommeil (7 à 9 h), à l’hydratation et à un repas complet avec glucides et protéines. Si la fatigue dure plus d’une semaine sans raison, parles-en à ton médecin.`;
    return { text: txt, actions: [{ kind: 'open', label: 'Routine récupération (8 min)', target: 'routine:recuperation' }, ...(next ? [{ kind: 'open' as const, label: 'Voir mon plan', target: 'run' }] : [])] };
  }

  // 3) Analyse de la dernière sortie
  if (/analyse|derniere sortie|dernier run|derniere course|ma sortie|mon footing|derniere seance/.test(q)) {
    const runs = ctx.sessions.filter((s) => s.type === 'course' && s.distanceM).sort((a, b) => b.date.localeCompare(a.date));
    const last = /seance/.test(q) && !/sortie|course|run/.test(q) ? [...ctx.sessions].sort((a, b) => b.date.localeCompare(a.date))[0] : runs[0];
    if (!last) return { text: 'Je n’ai encore aucune sortie enregistrée. Enregistre une séance ou importe une activité Garmin (.FIT) depuis l’onglet Running, et je l’analyserai.', actions: [{ kind: 'open', label: 'Importer une activité', target: 'import' }] };
    if (last.type !== 'course' || !last.distanceM) {
      const vol = (last.exercises ?? []).reduce((t, e) => t + e.sets.filter((x) => x.done).length, 0);
      return { text: `Ta dernière séance : « ${last.title} » le ${fmtDate(last.date.slice(0, 10), { weekday: true })}, ${fmtDuration(last.durationSec, 'short')}${vol ? `, ${vol} séries réalisées` : ''}.${last.feeling ? ` Ressenti : ${last.feeling}/5.` : ''}\n\nPour une analyse détaillée de course, demande « analyse ma dernière sortie ».` };
    }
    const pace = last.durationSec / (last.distanceM / 1000);
    const prev = runs.slice(1, 6);
    const avgPrev = prev.length ? prev.reduce((t, s) => t + s.durationSec / ((s.distanceM ?? 1) / 1000), 0) / prev.length : 0;
    const v = vdot(last.distanceM, last.durationSec);
    const planned = ctx.plan?.weeks.flatMap((w) => w.runs).find((r) => r.doneSessionId === last.id);
    let txt = `Sortie du ${fmtDate(last.date.slice(0, 10), { weekday: true })} : ${fmtKm(last.distanceM)} en ${fmtDuration(last.durationSec)}, soit ${fmtPace(pace)}.`;
    if (last.avgHr) txt += ` Fréquence cardiaque moyenne ${last.avgHr} bpm${last.maxHr ? ` (max ${last.maxHr})` : ''}.`;
    txt += '\n\n';
    if (planned) {
      const inRange = pace >= planned.pace.min - 5 && pace <= planned.pace.max + 5;
      txt += `C’était ta séance « ${planned.title} » (${RUN_TYPE_LABEL[planned.type]}), allure prévue ${fmtPace(planned.pace.min, false)}–${fmtPace(planned.pace.max)}. ${inRange ? 'Allure parfaitement respectée, bravo.' : pace < planned.pace.min ? 'Tu es allé plus vite que prévu : sur une séance facile, ralentir permet de mieux récupérer et de progresser plus vite.' : 'Un peu plus lent que prévu : rien de grave si les sensations étaient bonnes, la régularité prime.'}\n\n`;
    }
    if (avgPrev) {
      const diff = avgPrev - pace;
      txt += Math.abs(diff) < 4 ? 'Allure proche de ta moyenne récente.' : diff > 0 ? `${Math.round(diff)} s/km plus rapide que ta moyenne des dernières sorties.` : `${Math.round(-diff)} s/km plus lent que ta moyenne récente (normal pour une sortie facile ou longue).`;
      txt += '\n\n';
    }
    if (last.laps && last.laps.length >= 3) {
      const ps = last.laps.filter((l) => l.distanceM > 500).map((l) => l.durationSec / (l.distanceM / 1000));
      if (ps.length >= 3) {
        const first = ps.slice(0, Math.floor(ps.length / 2)), second = ps.slice(Math.floor(ps.length / 2));
        const a = first.reduce((x, y) => x + y, 0) / first.length, b = second.reduce((x, y) => x + y, 0) / second.length;
        txt += b < a - 3 ? 'Deuxième moitié plus rapide que la première (negative split) : excellente gestion de l’effort.\n\n' : b > a + 8 ? 'Tu as ralenti en fin de sortie : pars un peu plus prudemment la prochaine fois.\n\n' : 'Allure régulière du début à la fin.\n\n';
      }
    }
    if (last.isTest || (last.rpe ?? 0) >= 8) txt += `Cette performance correspond à une VDOT de ${v.toFixed(1)} : semi estimé en ${fmtDuration(predictTime(v, RACE_METERS.semi))}, 10 km en ${fmtDuration(predictTime(v, 10000))}.`;
    else txt += `Dépense estimée : ${last.calories ?? sessionKcal('course', p.weightKg, last.durationSec / 60, last.distanceM / 1000)} kcal. Pense à un repas avec glucides et protéines dans l’heure.`;
    return { text: txt.trim(), actions: [{ kind: 'open', label: 'Voir la séance', target: `session:${last.id}` }] };
  }

  // 4) Semaine de course
  if (/semaine de course|semaine de running|plan de la semaine|ma semaine|cette semaine/.test(q)) {
    if (ctx.plan) {
      const w = ctx.plan.weeks.find((x) => now >= x.start && now < addDays(x.start, 7)) ?? ctx.plan.weeks.find((x) => x.start > now);
      if (w) {
        const lines = w.runs.map((r) => `• ${DAYS[r.day].replace(/^./, (c) => c.toUpperCase())} : ${r.title} — ${r.distanceKm.toLocaleString('fr-FR')} km à ${fmtPace(r.pace.min, false)}–${fmtPace(r.pace.max)}${r.doneSessionId ? ' ✓' : ''}`);
        return { text: `Semaine ${w.index + 1} de ton plan « ${ctx.plan.name} » (${w.km.toLocaleString('fr-FR')} km) :\n\n${lines.join('\n')}`, actions: [{ kind: 'open', label: 'Ouvrir le plan', target: 'run' }] };
      }
    }
    const cur = currentVdot(ctx);
    return {
      text: `Tu n’as pas encore de plan actif. D’après ${cur.source}, je te propose une semaine d’endurance générale avec ${p.runSessionsPerWeek} sorties, sur tes jours disponibles. Je peux créer un plan de 8 semaines qui progresse sans augmenter brutalement la charge.`,
      actions: [{ kind: 'createRunPlan', label: 'Créer un plan endurance 8 semaines', goal: 'endurance', weeks: 8 }],
    };
  }

  // 5) Séance de renfo ciblée
  const focus = focusOf(q);
  if (focus && (/seance|entrainement|workout|fais moi|propose|circuit|programme|routine/.test(q) || focus === 'yoga' || focus === 'pilates')) {
    if (focus === 'yoga' || focus === 'pilates') {
      const d = durationOf(q);
      const prog = quickWorkout(focus, d, p);
      const lines = prog.days[0].items.map((it) => `• ${exById(it.exerciseId)?.name} — ${it.reps}${it.note ? ' (' + it.note.toLowerCase() + ')' : ''}`);
      return { text: `Séance de ${focus === 'yoga' ? 'yoga' : 'Pilates'} de ${d} minutes, guidée et chronométrée :\n\n${lines.join('\n')}`, actions: [{ kind: 'saveWorkout', label: 'Lancer la séance guidée', program: prog }] };
    }
    if (focus === 'mobilite') {
      return { text: 'Voici des routines de mobilité guidées et chronométrées :', actions: [{ kind: 'open', label: 'Mobilité des hanches', target: 'routine:mobilite_hanches' }, { kind: 'open', label: 'Mobilité du dos', target: 'routine:mobilite_dos' }, { kind: 'open', label: 'Étirements complets', target: 'routine:etirements' }] };
    }
    const d = durationOf(q);
    const prog = quickWorkout(focus, d, p);
    const lines = prog.days[0].items.map((it) => `• ${exById(it.exerciseId)?.name} — ${it.sets} × ${it.reps}, repos ${it.restSec} s`);
    return {
      text: `Séance ${prog.days[0].focus.toLowerCase()} de ${d} minutes, adaptée à ton niveau (${p.level === 'debutant' ? 'débutant' : p.level === 'intermediaire' ? 'intermédiaire' : 'avancé'}) et à ton matériel :\n\n5 min d’échauffement général\n${lines.join('\n')}\n4 min de retour au calme`,
      actions: [{ kind: 'saveWorkout', label: 'Commencer cette séance', program: prog }],
    };
  }

  // 6) Explication d'un exercice
  if (/explique|comment (faire|on fait|realiser)|technique|c est quoi|position/.test(q)) {
    const ex = EXERCISES.find((e) => q.includes(norm(e.name)) || norm(e.name).split(' ').filter((w) => w.length > 4).some((w) => q.includes(w)));
    if (ex) {
      return {
        text: `${ex.name} — ${ex.description}\n\nDépart : ${ex.start}\n\nExécution :\n${ex.execution.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nErreurs fréquentes :\n${ex.mistakes.map((m) => `• ${m}`).join('\n')}\n\nSécurité : ${ex.safety.join(' ')}`,
        actions: [{ kind: 'open', label: 'Voir l’animation', target: `exercise:${ex.id}` }],
      };
    }
  }

  // 7) Récupération
  if (/recup|recuperation|courbature|repos|detente/.test(q)) {
    const rec = recovery(ctx.sessions);
    const r = routineById('recuperation')!;
    return { text: `${rec.message}\n\nCharge des 7 derniers jours : ${rec.acute} (moyenne sur 4 semaines : ${rec.chronic}).\n\nJe te propose la routine « ${r.name} » : marche, mobilité douce et respiration. Les courbatures passent en 2 à 4 jours ; bouger légèrement aide plus que l’immobilité.`, actions: [{ kind: 'open', label: 'Lancer la routine', target: 'routine:recuperation' }] };
  }

  // 8) Nutrition
  if (/calorie|kcal|proteine|manger|repas|nutrition|glucide|lipide|regime/.test(q)) {
    const t = dailyTargets(p, 0);
    return { text: `Tes repères du jour (sans entraînement) : ${t.kcal} kcal, ${t.protein} g de protéines, ${t.carbs} g de glucides et ${t.fat} g de lipides. ${t.note}\n\nLes jours d’entraînement, l’appli ajoute automatiquement la dépense de la séance et adapte tes repas. Ces chiffres sont des repères indicatifs, pas un avis médical.`, actions: [{ kind: 'open', label: 'Voir mes repas', target: 'nutrition' }] };
  }

  // 9) Progrès
  if (/progres|progression|evolution|bilan|stat|record/.test(q)) {
    const m0 = addDays(now, -30), m1 = addDays(now, -60);
    const a = periodTotals(ctx.sessions, m0, addDays(now, 1)), b = periodTotals(ctx.sessions, m1, m0);
    const rec = runRecords(ctx.sessions).filter((r) => r.distance !== '1k');
    const diff = (x: number, y: number) => (y ? `${x >= y ? '+' : ''}${Math.round(((x - y) / y) * 100)} %` : '—');
    let txt = `Sur les 30 derniers jours : ${a.sessions} séances (${diff(a.sessions, b.sessions)} vs les 30 jours précédents), ${fmtDuration(a.durationSec, 'short')} d’entraînement, ${fmtKm(a.distanceM, 1)} courus (${diff(a.distanceM, b.distanceM)}).`;
    if (rec.length) txt += `\n\nTes records : ${rec.map((r) => `${RACE_LABEL[r.distance as RaceDistance]} ${fmtDuration(r.timeSec)}${r.estimated ? ' (estimé)' : ''}`).join(', ')}.`;
    txt += `\n\nObjectif principal : ${GOAL_LABEL[p.goals[0] ?? 'forme']}. Continue, la régularité est ton meilleur allié.`;
    return { text: txt, actions: [{ kind: 'open', label: 'Voir les statistiques', target: 'stats' }] };
  }

  // 10) Plan running générique
  if (/plan|preparer|prepare|course a pied|running/.test(q) && isRace('semi')) {
    return { text: 'Je peux te préparer un plan pour 5 km, 10 km, semi-marathon ou marathon, ou pour développer ton endurance ou ta vitesse. Dis-moi par exemple : « Je veux courir le semi en 1h45 ».', actions: [{ kind: 'open', label: 'Créer un plan', target: 'run:new' }] };
  }

  const w = weekday(now);
  return {
    text:
      `Je suis ton coach. Je m’appuie sur tes séances, ton plan et ton profil. Essaie par exemple :\n\n` +
      '• « Je veux courir 10 km en moins de 45 minutes »\n• « Prépare-moi une semaine de course »\n• « Je suis fatigué, adapte ma séance »\n• « Analyse ma dernière sortie »\n• « Fais-moi une séance de jambes de 30 minutes »\n• « Explique-moi la fente bulgare »\n• « Mes progrès ce mois-ci »' +
      (w === 0 ? '\n\nNouvelle semaine : c’est le bon moment pour regarder ton programme.' : ''),
  };
}

/* ---------- Coach conversationnel avancé (facultatif, clé Claude personnelle) ---------- */
export function contextSummary(ctx: CoachContext): string {
  const p = ctx.profile;
  const recent = [...ctx.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map((s) => ({
    date: s.date.slice(0, 10), type: s.type, titre: s.title, duree_min: Math.round(s.durationSec / 60), distance_km: s.distanceM ? +(s.distanceM / 1000).toFixed(2) : undefined,
    allure: s.distanceM ? fmtPace(s.durationSec / (s.distanceM / 1000)) : undefined, fc_moy: s.avgHr, ressenti: s.feeling, rpe: s.rpe,
  }));
  const week = ctx.plan?.weeks.find((x) => today() >= x.start && today() < addDays(x.start, 7));
  return JSON.stringify({
    profil: { age: p.age, sexe: p.sex, taille_cm: p.heightCm, poids_kg: p.weightKg, niveau: p.level, objectifs: p.goals, disciplines: p.disciplines, seances_semaine: p.sessionsPerWeek, materiel: p.equipment, lieu: p.location, contraintes: p.constraints },
    vdot: currentVdot(ctx),
    plan_actif: ctx.plan ? { nom: ctx.plan.name, course: ctx.plan.raceDate, semaine_en_cours: week?.runs.map((r) => ({ date: r.date, type: r.type, titre: r.title, km: r.distanceKm, allure: `${fmtPace(r.pace.min)}-${fmtPace(r.pace.max)}` })) } : null,
    seances_recentes: recent,
    recuperation: recovery(ctx.sessions),
  });
}

export async function askClaude(apiKey: string, history: ChatMessage[], input: string, ctx: CoachContext): Promise<string> {
  const system =
    'Tu es le coach sportif de l’application Klerora - Fitness. Réponds en français, de façon concise, concrète et bienveillante, sans culpabiliser. ' +
    'Appuie-toi UNIQUEMENT sur les données réelles fournies ci-dessous ; si une donnée manque, dis-le. N’augmente jamais brutalement la charge (≤ 10 %/semaine). ' +
    'Tu ne poses jamais de diagnostic médical et tu ne remplaces pas un professionnel de santé : en cas de douleur, conseille d’adapter et de consulter.\n\nDonnées : ' + contextSummary(ctx);
  const messages = [...history.slice(-10).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })), { role: 'user', content: input }];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 900, system, messages }),
  });
  if (!res.ok) throw new Error(res.status === 401 ? 'Clé invalide.' : `Service indisponible (${res.status}).`);
  const data = await res.json();
  return (data.content ?? []).map((c: { text?: string }) => c.text ?? '').join('').trim();
}

export const newMessage = (role: 'user' | 'coach', text: string, actions?: CoachAction[]): ChatMessage => ({ id: uid(), role, text, date: new Date().toISOString(), actions });
