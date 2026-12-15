import { useMemo, useState } from 'react';
import { useBackHandler } from '../lib/backButton';
import { FOOD_BY_ID } from '../data/foods';
import { suggestAdjustment, weightTrend, type Suggestion, type TrendPoint } from '../lib/checkin';
import { addDays, fromISO, prettyDate, toISO } from '../lib/dates';
import type { CheckIn, DayPlan, Profile } from '../types';

interface Props {
  profile: Profile;
  plans: Record<string, DayPlan>;
  history: CheckIn[];
  onApply: (c: CheckIn, s: Suggestion) => void;
}

function Scale({ value, onChange, low, high }: { value: number; onChange: (n: number) => void; low: string; high: string }) {
  return (
    <div>
      <div className="scale">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={value === n ? 'selected' : ''} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="scale-labels muted small">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

export function CheckInScreen({ profile, plans, history, onApply }: Props) {
  const last = history[history.length - 1];
  const today = toISO(new Date());
  const [weight, setWeight] = useState<number>(last?.weightKg ?? profile.weightKg);
  const [adherence, setAdherence] = useState<CheckIn['adherence']>('mayoria');
  const [energy, setEnergy] = useState(3);
  const [hunger, setHunger] = useState(3);
  const [bad, setBad] = useState<string[]>([]);
  const [result, setResult] = useState<{ c: CheckIn; s: Suggestion } | null>(null);

  const recentFoods = useMemo(() => {
    const ids = new Set<string>();
    for (let i = -7; i <= 0; i++)
      for (const m of plans[toISO(addDays(new Date(), i))]?.meals ?? []) for (const it of m.items) ids.add(it.foodId);
    return [...ids].filter((id) => FOOD_BY_ID[id]);
  }, [plans]);

  // Atrás vuelve del resultado al cuestionario
  useBackHandler(!!result, 'screen', () => setResult(null));

  const daysSince = last ? Math.round((new Date().getTime() - fromISO(last.date).getTime()) / 86400000) : null;

  if (result)
    return (
      <div className="screen">
        <h1>Resultado de la revisión</h1>
        <div className="card">
          {result.s.reasons.map((r) => (
            <p key={r}>{r}</p>
          ))}
          <p>
            <b>
              Cambio de calorías:{' '}
              {result.s.kcalChange === 0 ? 'ninguno' : `${result.s.kcalChange > 0 ? '+' : ''}${result.s.kcalChange} kcal/día`}
            </b>
          </p>
        </div>
        <p className="muted small">Al aplicar, se rehacen los próximos días que no hayas editado o bloqueado.</p>
        <div className="step-nav">
          <button className="btn secondary pressable" onClick={() => setResult(null)}>
            Atrás
          </button>
          <button
            className="btn primary pressable"
            onClick={() => {
              onApply(result.c, result.s);
              setResult(null);
              setBad([]);
            }}
          >
            Aplicar
          </button>
        </div>
      </div>
    );

  return (
    <div className="screen checkin">
      <h1>Revisión semanal</h1>
      <p className="muted">
        5 preguntas rápidas para ajustar tu plan.{' '}
        {daysSince !== null && (daysSince < 7 ? `Última revisión hace ${daysSince} días; lo ideal es una por semana.` : `Última revisión: ${prettyDate(last!.date)}.`)}
      </p>

      <div className="question">
        <h3>1. ¿Cuánto pesas esta semana?</h3>
        <p className="muted small">Pésate en ayunas, nada más levantarte. Con una vez a la semana basta: la tendencia suaviza los días con más agua.</p>
        <div className="input-row">
          <input type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(parseFloat(e.target.value))} />
          <em>kg</em>
        </div>
      </div>

      <div className="question">
        <h3>2. ¿Cuántas comidas del plan has seguido?</h3>
        <div className="options row">
          {(
            [
              ['casi_todas', 'Casi todas'],
              ['mayoria', 'La mayoría'],
              ['pocas', 'Pocas'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className={`option pressable ${adherence === k ? 'selected' : ''}`} onClick={() => setAdherence(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="question">
        <h3>3. ¿Qué tal la energía en los entrenos?</h3>
        <Scale value={energy} onChange={setEnergy} low="Sin fuerzas" high="A tope" />
      </div>

      <div className="question">
        <h3>4. ¿Cuánta hambre has pasado durante el día?</h3>
        <Scale value={hunger} onChange={setHunger} low="Nada" high="Mucha" />
      </div>

      <div className="question">
        <h3>5. ¿Algo te ha sentado mal?</h3>
        <p className="muted small">Márcalo y no volverá a aparecer. Para cambiar objetivo, entrenos o comidas, ve a Perfil.</p>
        <div className="chips">
          {recentFoods.map((id) => (
            <button
              key={id}
              className={`chip pressable ${bad.includes(id) ? 'sienta_mal' : ''}`}
              onClick={() => setBad(bad.includes(id) ? bad.filter((x) => x !== id) : [...bad, id])}
            >
              {bad.includes(id) && '🤢 '}
              {FOOD_BY_ID[id].name}
            </button>
          ))}
        </div>
      </div>

      <button
        className="btn primary wide pressable"
        disabled={!(weight > 35 && weight < 250)}
        onClick={() => {
          const base = { date: today, weightKg: weight, adherence, energy, hunger, badFoods: bad };
          const s = suggestAdjustment(profile, history.filter((h) => h.date !== today), base);
          setResult({ c: { ...base, kcalChange: s.kcalChange }, s });
        }}
      >
        Ver resultado
      </button>

      {history.length > 0 && <TrendCard history={history} />}

      {history.length > 0 && (
        <section className="card">
          <h2>Historial de peso</h2>
          <ul className="weight-history">
            {[...history].reverse().map((h) => (
              <li key={h.date}>
                <span>{prettyDate(h.date)}</span>
                <span className="num">
                  {kg(h.weightKg)} kg {h.kcalChange ? `· ${h.kcalChange > 0 ? '+' : ''}${h.kcalChange} kcal` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const kg = (n: number, d = 1) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Pesajes (puntos) y su tendencia (línea), con el ritmo por semana. */
function TrendCard({ history }: { history: CheckIn[] }) {
  const pts: TrendPoint[] = useMemo(() => weightTrend(history), [history]);
  const last = pts[pts.length - 1];
  const W = 300;
  const H = 120;
  const PAD = 8;
  const vals = pts.flatMap((p) => [p.weightKg, p.trend]);
  const lo = Math.min(...vals) - 0.3;
  const hi = Math.max(...vals) + 0.3;
  const t0 = fromISO(pts[0].date).getTime();
  const span = Math.max(1, fromISO(last.date).getTime() - t0);
  const x = (d: string) => (pts.length === 1 ? W / 2 : PAD + ((fromISO(d).getTime() - t0) / span) * (W - 2 * PAD));
  const y = (v: number) => PAD + ((hi - v) / (hi - lo)) * (H - 2 * PAD);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.trend).toFixed(1)}`).join(' ');
  return (
    <section className="card trend">
      <h2>Tendencia</h2>
      <p className="trend-main">
        <span className="num trend-value">{kg(last.trend)}</span> <span className="unit">kg</span>
        {last.weeklyKg !== null && (
          <span className="muted small">
            {' '}
            · <span className="num">{last.weeklyKg > 0 ? '+' : last.weeklyKg < 0 ? '−' : ''}{kg(Math.abs(last.weeklyKg), 2)}</span> kg/semana
          </span>
        )}
      </p>
      {pts.length > 1 && (
        <svg className="trend-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pesajes y tendencia de peso">
          <path d={line} className="trend-line" />
          {pts.map((p) => (
            <circle key={p.date} cx={x(p.date)} cy={y(p.weightKg)} r={3.5} className="trend-dot" />
          ))}
        </svg>
      )}
      <p className="muted small">
        {last.weeklyKg === null
          ? 'Con una semana más de pesajes verás hacia dónde va tu peso.'
          : 'Los puntos son tus pesajes; la línea, la tendencia de las últimas 4 semanas. Es la que usa la revisión para ajustar las calorías.'}
      </p>
    </section>
  );
}
