// Composants d'interface partagés
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { figureSvg } from '../data/figure';
import { poseOr } from '../data/poses';
import { useStore } from '../data/store';
import { Icon } from './Icon';

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span className="dot" />
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-bg" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grab" />
        {title && (
          <div className="top" style={{ marginBottom: 14 }}>
            <h2 className="h2">{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </>
  );
}

export function Header({ eyebrow, title, onBack, backLabel = 'Retour', right }: { eyebrow?: string; title?: ReactNode; onBack?: () => void; backLabel?: string; right?: ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div className="top">
        {onBack ? (
          <button className="back" onClick={onBack}><Icon name="left" size={20} stroke={2} />{backLabel}</button>
        ) : (
          <span className="brand">Klerora</span>
        )}
        <div className="top-actions">{right}</div>
      </div>
      {eyebrow && <div className="eyebrow" style={{ marginTop: 8 }}>{eyebrow}</div>}
      {title && <h1 className="h1">{title}</h1>}
    </div>
  );
}

export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="section">
      <span className="eyebrow">{title}</span>
      {action && <button className="link" onClick={onAction}>{action}</button>}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />;
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, unit, format }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; format?: (v: number) => string }) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="stepper">
      <button onClick={() => onChange(clamp(value - step))} aria-label="Moins">−</button>
      <span className="num">{format ? format(value) : value.toLocaleString('fr-FR')}{unit && <span className="unit">{unit}</span>}</span>
      <button onClick={() => onChange(clamp(value + step))} aria-label="Plus">+</button>
    </div>
  );
}

export function Choice({ on, onClick, title, sub, icon }: { on: boolean; onClick: () => void; title: string; sub?: string; icon?: string }) {
  return (
    <button className={`choice ${on ? 'on' : ''}`} onClick={onClick}>
      {icon && <span className="medallion"><Icon name={icon} size={20} /></span>}
      <span className="grow">
        <b style={{ display: 'block', fontWeight: 600 }}>{title}</b>
        {sub && <span className="small muted">{sub}</span>}
      </span>
      <span className="tick">{on && <Icon name="check" size={14} stroke={2.4} />}</span>
    </button>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="medallion"><Icon name={icon} size={24} /></div>
      <div className="h3" style={{ marginBottom: 6, color: 'var(--text)' }}>{title}</div>
      {text && <p className="small">{text}</p>}
      {action}
    </div>
  );
}

/** Anneau de progression doré */
export function Ring({ value, size = 92, stroke = 8, children, track }: { value: number; size?: number; stroke?: number; children?: ReactNode; track?: string }) {
  const id = useMemo(() => 'g' + Math.random().toString(36).slice(2, 8), []);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9c7a3c" />
            <stop offset="55%" stopColor="#f1dfae" />
            <stop offset="100%" stopColor="#c49a52" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? 'var(--surface-3)'} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  );
}

export function Progress({ value }: { value: number }) {
  return <div className="progress"><div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
}

/** Histogramme minimaliste */
export function Bars({ data, height = 130, format, highlightLast = true }: { data: { label: string; value: number }[]; height?: number; format?: (v: number) => string; highlightLast?: boolean }) {
  const id = useMemo(() => 'b' + Math.random().toString(36).slice(2, 8), []);
  const W = 320, H = height, pad = 18;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - 8) / Math.max(1, data.length);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + pad}`} role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1dfae" />
          <stop offset="100%" stopColor="#a8843f" />
        </linearGradient>
      </defs>
      <line className="axis" x1="0" x2={W} y1={H} y2={H} />
      {data.map((d, i) => {
        const h = (d.value / max) * (H - 18);
        const last = highlightLast && i === data.length - 1;
        return (
          <g key={i}>
            <rect x={i * bw + bw * 0.2 + 4} y={H - h} width={bw * 0.6} height={Math.max(h, d.value ? 2 : 0)} rx={Math.min(5, bw * 0.3)} fill={last ? `url(#${id})` : 'var(--surface-3)'} />
            {last && d.value > 0 && <text x={i * bw + bw / 2 + 4} y={H - h - 5} textAnchor="middle" style={{ fill: 'var(--gold)', fontWeight: 700 }}>{format ? format(d.value) : Math.round(d.value)}</text>}
            {(data.length <= 8 || data[0].label.length <= 3 && data.length <= 12 || i % 2 === (data.length - 1) % 2) && <text x={i * bw + bw / 2 + 4} y={H + 13} textAnchor="middle">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** Courbe dorée avec aire */
export function Line({ data, height = 140, format, invert = false }: { data: { label: string; value: number }[]; height?: number; format?: (v: number) => string; invert?: boolean }) {
  const id = useMemo(() => 'l' + Math.random().toString(36).slice(2, 8), []);
  if (data.length < 2) return <p className="small muted">Pas encore assez de données pour tracer une courbe.</p>;
  const W = 320, H = height, pad = 20;
  const vals = data.map((d) => d.value);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < 1e-6) { min -= 1; max += 1; }
  const span = max - min;
  min -= span * 0.12; max += span * 0.12;
  const x = (i: number) => 6 + (i / (data.length - 1)) * (W - 12);
  const y = (v: number) => { const t = (v - min) / (max - min); return 8 + (invert ? t : 1 - t) * (H - 16); };
  const pts = data.map((d, i) => [x(i), y(d.value)] as const);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + pad}`} role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4b26a" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#d4b26a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line className="axis" x1="0" x2={W} y1={H} y2={H} />
      <path d={`${path} L${last[0]},${H} L${pts[0][0]},${H} Z`} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke="var(--gold)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="4.5" fill="var(--bg)" stroke="var(--gold)" strokeWidth="2.2" />
      <text x={Math.min(last[0], W - 4)} y={last[1] - 10} textAnchor="end" style={{ fill: 'var(--gold)', fontWeight: 700 }}>{format ? format(data[data.length - 1].value) : data[data.length - 1].value}</text>
      <text x="4" y={H + 14}>{data[0].label}</text>
      <text x={W - 4} y={H + 14} textAnchor="end">{data[data.length - 1].label}</text>
    </svg>
  );
}

/** Illustration animée d'un exercice */
export function Figure({ pose, playing = true, height }: { pose: string; playing?: boolean; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'sombre');
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.dataset.theme === 'sombre'));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    const anim = poseOr(pose);
    const dur = anim.durationMs ?? (anim.hold ? 4000 : anim.frames.length > 2 ? 3000 : 2600);
    const colors = dark
      ? { near: '#f1e9da', far: '#6d675e', prop: '#d4b26a', ground: 'rgba(244,228,184,.16)', accent: '#d4b26a' }
      : { near: '#1d1a14', far: '#b7ad9c', prop: '#a98443', ground: 'rgba(60,45,20,.18)', accent: '#a98443' };
    let raf = 0;
    const t0 = performance.now();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = (now: number) => {
      const phase = playing && !reduce ? ((now - t0) % dur) / dur : 0.5 / (anim.frames.length === 2 ? 1 : anim.frames.length);
      if (ref.current) ref.current.innerHTML = figureSvg(pose, phase, colors, { width: 120, height: 112 });
      const svg = ref.current?.firstElementChild as SVGElement | null;
      if (svg) { svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%'); svg.classList.add('figure'); }
      if (playing && !reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [pose, playing, dark]);
  return <div ref={ref} className="figure-box" style={{ height: height ?? 'auto', aspectRatio: height ? undefined : '120 / 112' }} aria-label="Illustration du mouvement" />;
}

/** Petite vignette statique (listes) */
export function Thumb({ pose, size = 52 }: { pose: string; size?: number }) {
  const dark = document.documentElement.dataset.theme === 'sombre';
  const colors = dark ? { near: '#f1e9da', far: '#6d675e', prop: '#d4b26a', ground: 'transparent', accent: '#d4b26a' } : { near: '#1d1a14', far: '#b7ad9c', prop: '#a98443', ground: 'transparent', accent: '#a98443' };
  const anim = poseOr(pose);
  const html = figureSvg(pose, anim.frames.length === 2 ? 0.5 : 0.001, colors, { width: size, height: size });
  return <span className="medallion" style={{ width: size, height: size, padding: 3, borderRadius: 14, background: 'var(--surface-2)' }} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Bip et vibration (fin de repos) */
let actx: AudioContext | null = null;
export function beep(sound: boolean, vibrate: boolean, long = false) {
  if (vibrate && 'vibrate' in navigator) navigator.vibrate(long ? [200, 80, 200] : 120);
  if (!sound) return;
  try {
    actx = actx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sine';
    o.frequency.value = long ? 880 : 660;
    g.gain.setValueAtTime(0.0001, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, actx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + (long ? 0.6 : 0.25));
    o.connect(g).connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + (long ? 0.65 : 0.3));
  } catch { /* son indisponible */ }
}

/**
 * Saisie d'une durée ou d'une allure au clavier numérique de l'iPhone (sans touche « : »).
 * On tape seulement les chiffres, les « : » s'ajoutent tout seuls : 458 → 4:58, 4500 → 45:00, 14459 → 1:44:59.
 */
export function maskDigits(digits: string): string {
  const d = digits.replace(/\D/g, '').replace(/^0+(?=\d{3})/, '').slice(0, 6);
  if (d.length <= 2) return d;
  const s = d.slice(-2), m = d.slice(-4, -2), h = d.slice(0, -4);
  return h ? `${h}:${m.padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export function parseMasked(txt: string): number | null {
  const d = txt.replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 2) return +d * 60; // « 45 » seul = 45 minutes
  const s = +d.slice(-2), m = +d.slice(-4, -2), h = +(d.slice(0, -4) || 0);
  if (s >= 60 || (h > 0 && m >= 60)) return null;
  return h * 3600 + m * 60 + s;
}
const fmtClock = (s: number | null) => (s === null ? '' : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

export function DurationInput({ value, onChange, placeholder }: { value: number | null; onChange: (s: number | null) => void; placeholder?: string }) {
  const [txt, setTxt] = useState(fmtClock(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setTxt(fmtClock(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const invalid = txt.replace(/\D/g, '').length > 2 && parseMasked(txt) === null;
  return (
    <div>
      <input
        className="input num"
        inputMode="numeric"
        pattern="[0-9:]*"
        placeholder={placeholder ?? '0:00'}
        value={txt}
        style={invalid ? { borderColor: 'var(--danger)' } : undefined}
        onFocus={() => setFocus(true)}
        onChange={(e) => {
          const t = maskDigits(e.target.value);
          setTxt(t);
          const v = parseMasked(t);
          if (v !== null || !t) onChange(v);
        }}
        onBlur={() => {
          setFocus(false);
          const v = parseMasked(txt);
          onChange(v);
          setTxt(fmtClock(v));
        }}
      />
      {focus && <div className="tiny" style={{ marginTop: 6, color: invalid ? 'var(--danger)' : 'var(--text-3)' }}>{invalid ? 'Secondes ou minutes au-delà de 59' : 'Tape seulement les chiffres : 14459 → 1:44:59'}</div>}
    </div>
  );
}

/** Date facultative : affiche clairement « Aucune date » quand le champ est vide (iOS montre sinon la date du jour) */
export function DateInput({ value, onChange, min, max, empty = 'Aucune date' }: { value: string; onChange: (v: string) => void; min?: string; max?: string; empty?: string }) {
  return (
    <div style={{ position: 'relative' }}>
      <input className="input" type="date" min={min} max={max} value={value} onChange={(e) => onChange(e.target.value)} style={!value ? { color: 'transparent' } : { paddingRight: 44 }} />
      {!value && <span className="muted" style={{ position: 'absolute', left: 16, top: 0, bottom: 0, display: 'flex', alignItems: 'center', pointerEvents: 'none', fontSize: 17 }}>{empty}</span>}
      {value && <button type="button" aria-label="Effacer la date" onClick={() => onChange('')} style={{ position: 'absolute', right: 8, top: 8, width: 36, height: 36, borderRadius: 18, color: 'var(--text-3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} /></button>}
    </div>
  );
}
