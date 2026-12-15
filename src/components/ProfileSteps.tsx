import type { ReactNode } from 'react';
import { FOODS, GROUP_LABEL, GROUP_ORDER } from '../data/foods';
import { checkFood } from '../lib/foodFilter';
import {
  ALLERGEN_LABEL,
  DIET_LABEL,
  GOAL_LABEL,
  GRADE_LABEL,
  PACE_LABEL,
  TRAINING_LABEL,
  TRAINING_TIME_LABEL,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  WORK_LABEL,
} from '../lib/labels';
import { computeTargets, tdee } from '../lib/nutrition';
import { WEEKLY_RATE_PCT } from '../lib/nutritionConfig';
import { lactoseGrade } from '../lib/tolerance';
import { MacroPills } from './ui/MacroBar';
import type { Allergen, Food, FoodPref, Macros, Profile, TrainingTime, TrainingType } from '../types';
import { sessionsOn, TIME_ORDER, trainingDays, weeklySessions } from '../lib/training';
import { tap } from '../lib/haptics';

export interface StepProps {
  value: Profile;
  onChange: (p: Profile) => void;
}

function Options<T extends string>({
  options,
  value,
  onChange,
  row,
}: {
  options: Record<T, string>;
  value: T | null;
  onChange: (v: T) => void;
  row?: boolean;
}) {
  return (
    <div className={`options ${row ? 'row' : ''}`}>
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} className={`option pressable ${value === k ? 'selected' : ''}`} onClick={() => onChange(k)}>
          {options[k]}
        </button>
      ))}
    </div>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="question">
      <h3>{title}</h3>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  suffix,
  placeholder,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  suffix: string;
  placeholder?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-row">
        <input
          type="number"
          inputMode="decimal"
          placeholder={placeholder}
          value={value !== null && Number.isFinite(value) ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? null : parseFloat(e.target.value))}
        />
        <em>{suffix}</em>
      </div>
    </label>
  );
}

/* 1. Datos físicos */
export function BasicsStep({ value: p, onChange }: StepProps) {
  return (
    <>
      <h2>Sobre ti</h2>
      <p className="muted">Con esto calculamos tu gasto de energía.</p>
      <label className="field">
        <span>¿Cómo te llamas?</span>
        <input value={p.name} onChange={(e) => onChange({ ...p, name: e.target.value })} placeholder="Tu nombre" />
      </label>
      <Options row options={{ hombre: 'Hombre', mujer: 'Mujer' }} value={p.sex} onChange={(sex) => onChange({ ...p, sex })} />
      <NumberField label="Edad" suffix="años" value={p.age} onChange={(age) => onChange({ ...p, age: age ?? NaN })} />
      <NumberField label="Altura" suffix="cm" value={p.heightCm} onChange={(heightCm) => onChange({ ...p, heightCm: heightCm ?? NaN })} />
      <NumberField label="Peso" suffix="kg" value={p.weightKg} onChange={(weightKg) => onChange({ ...p, weightKg: weightKg ?? NaN })} />
      <NumberField
        label="% de grasa corporal (opcional)"
        suffix="%"
        placeholder="Si lo sabes por báscula o DEXA"
        value={p.bodyFatPct}
        onChange={(bodyFatPct) => onChange({ ...p, bodyFatPct })}
      />
    </>
  );
}

/* 2. Objetivo */
export function GoalStep({ value: p, onChange }: StepProps) {
  const showPace = p.goal === 'perder' || p.goal === 'ganar';
  const paces = Object.fromEntries(
    (Object.keys(PACE_LABEL) as Array<keyof typeof PACE_LABEL>).map((k) => {
      const pct = WEEKLY_RATE_PCT[p.goal][k];
      const kg = Math.abs((p.weightKg * pct) / 100);
      return [k, `${PACE_LABEL[k]} · ${pct > 0 ? '+' : '−'}${kg.toFixed(2)} kg/semana`];
    }),
  ) as Record<keyof typeof PACE_LABEL, string>;
  return (
    <>
      <h2>¿Cuál es tu objetivo?</h2>
      <Options options={GOAL_LABEL} value={p.goal} onChange={(goal) => onChange({ ...p, goal })} />
      {showPace && (
        <Question title="¿A qué ritmo?">
          <Options options={paces} value={p.pace} onChange={(pace) => onChange({ ...p, pace })} />
        </Question>
      )}
    </>
  );
}

/* 3. Actividad */
export function ActivityStep({ value: p, onChange }: StepProps) {
  const setDay = (d: number, times: TrainingTime[]) => {
    const sessions = p.sessions.map((x) => x.slice());
    sessions[d] = TIME_ORDER.filter((t) => times.includes(t));
    onChange({ ...p, sessions });
  };
  const lastTimes = p.sessions.find((s) => s.length) ?? (['tarde'] as TrainingTime[]);
  const toggleDay = (d: number) => {
    tap();
    setDay(d, sessionsOn(p, d).length ? [] : [lastTimes[0]]);
  };
  const toggleTime = (d: number, t: TrainingTime) => {
    tap();
    const cur = sessionsOn(p, d);
    if (cur.includes(t)) setDay(d, cur.filter((x) => x !== t));
    else setDay(d, (cur.length >= 2 ? cur.slice(1) : cur).concat(t));
  };
  const toggleType = (t: TrainingType) =>
    onChange({
      ...p,
      trainingTypes: p.trainingTypes.includes(t) ? p.trainingTypes.filter((x) => x !== t) : [...p.trainingTypes, t],
    });
  const days = trainingDays(p);
  return (
    <>
      <h2>Actividad</h2>
      <Question title="¿Cómo es tu trabajo o tu día a día?">
        <Options options={WORK_LABEL} value={p.workType} onChange={(workType) => onChange({ ...p, workType })} />
      </Question>
      <Question title="¿Qué días entrenas?" hint="Esos días tendrás más hidratos, sobre todo antes y después de cada sesión.">
        <div className="weekdays">
          {WEEKDAYS_SHORT.map((d, i) => (
            <button
              key={d}
              className={`day-chip pressable ${sessionsOn(p, i).length ? 'selected' : ''}`}
              onClick={() => toggleDay(i)}
            >
              {d}
              {sessionsOn(p, i).length === 2 && <small>×2</small>}
            </button>
          ))}
        </div>
      </Question>
      {days.length > 0 && (
        <Question title="¿A qué hora entrenas cada día?" hint="Marca dos horas si ese día haces doble sesión.">
          <div className="session-list">
            {days.map((d) => (
              <div key={d} className="session-row">
                <span className="session-day">
                  {WEEKDAYS[d]}
                  {sessionsOn(p, d).length === 2 && <span className="tag accent small-tag">Doble</span>}
                </span>
                <div className="seg">
                  {TIME_ORDER.map((t) => (
                    <button
                      key={t}
                      className={`seg-item pressable ${sessionsOn(p, d).includes(t) ? 'selected' : ''}`}
                      onClick={() => toggleTime(d, t)}
                    >
                      {TRAINING_TIME_LABEL[t]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Question>
      )}
      {days.length > 0 && (
        <Question title="¿Qué tipo de entrenamiento haces?" hint="Puedes marcar varios.">
          <div className="options row">
            {(Object.keys(TRAINING_LABEL) as TrainingType[]).map((t) => (
              <button key={t} className={`option pressable ${p.trainingTypes.includes(t) ? 'selected' : ''}`} onClick={() => toggleType(t)}>
                {TRAINING_LABEL[t]}
              </button>
            ))}
          </div>
        </Question>
      )}
      <Question title="¿Tomas proteína en polvo?" hint="Si es así, la usaremos a veces para cuadrar la proteína.">
        <Options
          row
          options={{ si: 'Sí', no: 'No' }}
          value={p.proteinPowder ? 'si' : 'no'}
          onChange={(v) => onChange({ ...p, proteinPowder: v === 'si' })}
        />
      </Question>
    </>
  );
}

/* 4. Comidas */
const VARIETY_LABEL = { variada: 'Variadas', basica: 'Básicas' } as const;
const BUDGET_LABEL = { ajustado: 'Ajustado', normal: 'Normal', libre: 'Sin límite' } as const;
const BATCH_LABEL = { '1': 'Cada día', '2': 'Para 2 días', '3': 'Para 3 días' } as const;
const BATCH_HINT: Record<keyof typeof BATCH_LABEL, string> = {
  '1': 'Comida y cena cambian cada día.',
  '2': 'Comida y cena se repiten 2 días seguidos con los mismos gramos: cocinas una vez y llenas 2 tuppers.',
  '3': 'Comida y cena se repiten 3 días seguidos con los mismos gramos: cocinas una vez y llenas 3 tuppers (aguantan 3 días en la nevera).',
};
const BUDGET_HINT = {
  ajustado: 'Prioriza lo que da más por menos: pollo, huevos, legumbres, atún, arroz, pasta, patata, avena y fruta de temporada. Los alimentos caros salen poco.',
  normal: 'Tiene en cuenta el precio, pero sin renunciar a algo de pescado o fruta más cara de vez en cuando.',
  libre: 'El precio no cuenta al elegir los alimentos.',
} as const;
/** Por encima de esto una comida ya no cabe en raciones normales. */
const MAX_KCAL_PER_MEAL = 1100;

export function MealsStep({ value: p, onChange }: StepProps) {
  const kcal = computeTargets(p).avg.kcal;
  const fewest = Math.min(...p.mealsPerDay);
  const recommended = Math.ceil(kcal / MAX_KCAL_PER_MEAL);
  const tooFew = Number.isFinite(kcal) && fewest < recommended;
  const set = (i: number, n: number) => {
    const mealsPerDay = p.mealsPerDay.slice();
    mealsPerDay[i] = Math.min(6, Math.max(2, n));
    onChange({ ...p, mealsPerDay });
  };
  return (
    <>
      <h2>Comidas al día</h2>
      <p className="muted">¿Cuántas veces vas a comer cada día? Repartimos las cantidades según esto.</p>
      {WEEKDAYS.map((d, i) => (
        <div className="stepper-row" key={d}>
          <span>{d}</span>
          <div className="stepper">
            <button onClick={() => set(i, p.mealsPerDay[i] - 1)}>−</button>
            <strong>{p.mealsPerDay[i]}</strong>
            <button onClick={() => set(i, p.mealsPerDay[i] + 1)}>+</button>
          </div>
        </div>
      ))}
      <button className="btn text pressable" onClick={() => onChange({ ...p, mealsPerDay: Array(7).fill(p.mealsPerDay[0]) })}>
        Aplicar lo del lunes a todos los días
      </button>
      {tooFew && (
        <p className="hint-box warn">
          Con {fewest} comidas, cada una tendría unas <span className="num">{Math.round(kcal / fewest)}</span> kcal y no cabe en
          raciones normales. Te recomendamos al menos {recommended} comidas.
        </p>
      )}
      <Question
        title="¿Cómo de variadas quieres las comidas?"
        hint="En «Básicas» cada comida lleva siempre el mismo hidrato (p. ej. avena en el desayuno y arroz en la comida) y solo cambian las proteínas y las grasas."
      >
        <Options
          row
          options={VARIETY_LABEL}
          value={p.simpleDiet ? 'basica' : 'variada'}
          onChange={(v) => onChange({ ...p, simpleDiet: v === 'basica' })}
        />
      </Question>
      <Question title="¿Cuánto quieres gastar en la compra?" hint={BUDGET_HINT[p.budget ?? 'libre']}>
        <Options row options={BUDGET_LABEL} value={p.budget ?? 'libre'} onChange={(budget) => onChange({ ...p, budget })} />
      </Question>
      <Question title="¿Cocinas por tandas?" hint={BATCH_HINT[String(p.batchDays ?? 1) as keyof typeof BATCH_LABEL]}>
        <Options
          row
          options={BATCH_LABEL}
          value={String(p.batchDays ?? 1) as keyof typeof BATCH_LABEL}
          onChange={(v) => onChange({ ...p, batchDays: Number(v) })}
        />
      </Question>
    </>
  );
}

/* 5. Intolerancias y alergias */
const FREQ = { no: 'No', aveces: 'A veces', si: 'Sí' } as const;

export function RestrictionsStep({ value: p, onChange }: StepProps) {
  const a = p.answers;
  const setA = (patch: Partial<Profile['answers']>) => onChange({ ...p, answers: { ...a, ...patch } });
  const grade = lactoseGrade(p);
  const toggleAllergy = (x: Allergen) =>
    onChange({ ...p, allergies: p.allergies.includes(x) ? p.allergies.filter((y) => y !== x) : [...p.allergies, x] });

  return (
    <>
      <h2>Intolerancias y alergias</h2>
      <p className="muted">Preguntas sencillas para saber qué te sienta bien. Puedes cambiarlas cuando quieras.</p>

      <Question title="¿Tienes intolerancia a la lactosa?">
        <Options row options={{ si: 'Sí', no: 'No' }} value={p.hasLactoseIntolerance ? 'si' : 'no'} onChange={(v) => onChange({ ...p, hasLactoseIntolerance: v === 'si' })} />
      </Question>
      {p.hasLactoseIntolerance && (
        <div className="sub">
          <Question title="¿Te sienta bien un yogur natural?">
            <Options row options={{ bien: 'Bien', aveces: 'A veces mal', mal: 'Siempre mal' }} value={a.yogur} onChange={(yogur) => setA({ yogur })} />
          </Question>
          <Question title="¿Y el queso curado (manchego, parmesano)?">
            <Options row options={{ bien: 'Bien', mal: 'Mal' }} value={a.quesoCurado} onChange={(quesoCurado) => setA({ quesoCurado })} />
          </Question>
          <Question title="¿Toleras un vaso de leche normal?">
            <Options row options={{ si: 'Sí', no: 'No' }} value={a.vasoLeche} onChange={(vasoLeche) => setA({ vasoLeche })} />
          </Question>
          {grade && (
            <p className="hint-box">
              Grado de lactosa: <b>{GRADE_LABEL[grade]}</b> (máx. {grade === 'leve' ? 12 : grade === 'moderada' ? 6 : 1} g por comida).
            </p>
          )}
        </div>
      )}

      <Question title="¿Tienes intolerancia a la fructosa?">
        <Options row options={{ si: 'Sí', no: 'No' }} value={p.hasFructoseIntolerance ? 'si' : 'no'} onChange={(v) => onChange({ ...p, hasFructoseIntolerance: v === 'si' })} />
      </Question>
      {p.hasFructoseIntolerance && (
        <div className="sub">
          <Question title="¿Cuánto te afecta?">
            <Options
              options={{
                leve: 'Poco: tolero fruta apta y algo de aguacate o brócoli',
                moderada: 'Bastante: fruta apta sí, el resto en ración pequeña',
                estricta: 'Mucho: solo alimentos totalmente aptos',
              }}
              value={p.fructose}
              onChange={(fructose) => onChange({ ...p, fructose })}
            />
          </Question>
          <Question title="¿Te sientan mal los chicles o caramelos sin azúcar?" hint="Llevan sorbitol, que empeora la absorción de la fructosa.">
            <Options row options={{ no: 'No', si: 'Sí', nose: 'No lo sé' }} value={a.sinAzucar} onChange={(sinAzucar) => setA({ sinAzucar })} />
          </Question>
        </div>
      )}

      <Question title="¿Te sientan mal el ajo o la cebolla?">
        <Options row options={FREQ} value={a.ajoCebolla} onChange={(ajoCebolla) => setA({ ajoCebolla })} />
      </Question>
      <Question title="¿Te sienta mal el pan o la pasta de trigo?">
        <Options row options={FREQ} value={a.trigo} onChange={(trigo) => setA({ trigo })} />
      </Question>
      <Question title="¿Te sientan mal las legumbres?">
        <Options row options={FREQ} value={a.legumbres} onChange={(legumbres) => setA({ legumbres })} />
      </Question>
      <p className="muted small">“A veces” significa que te pondremos solo raciones pequeñas.</p>

      <Question title="¿Tienes alguna alergia?" hint="Se excluye por completo, sin cantidades mínimas.">
        <div className="options row">
          {(Object.keys(ALLERGEN_LABEL) as Allergen[]).map((x) => (
            <button key={x} className={`option pressable ${p.allergies.includes(x) ? 'selected' : ''}`} onClick={() => toggleAllergy(x)}>
              {ALLERGEN_LABEL[x]}
            </button>
          ))}
        </div>
      </Question>
    </>
  );
}

/* 6. Estilo y preferencias */
const PREF_CYCLE: Array<FoodPref | undefined> = [undefined, 'favorito', 'no_gusta', 'sienta_mal'];
const PREF_ICON: Record<FoodPref, string> = { favorito: '❤️', no_gusta: '👎', sienta_mal: '🤢' };

export function FoodsStep({ value: p, onChange }: StepProps) {
  const cycle = (f: Food) => {
    const cur = p.foodPrefs[f.id];
    const next = PREF_CYCLE[(PREF_CYCLE.indexOf(cur) + 1) % PREF_CYCLE.length];
    const foodPrefs = { ...p.foodPrefs };
    if (next) foodPrefs[f.id] = next;
    else delete foodPrefs[f.id];
    onChange({ ...p, foodPrefs });
  };
  return (
    <>
      <h2>Tu forma de comer</h2>
      <Question title="¿Qué tipo de alimentación sigues?">
        <Options row options={DIET_LABEL} value={p.dietStyle} onChange={(dietStyle) => onChange({ ...p, dietStyle })} />
      </Question>
      <h3>Tus alimentos</h3>
      <p className="muted small">
        Toca un alimento para marcarlo: ❤️ me encanta (saldrá más) → 👎 no me gusta → 🤢 me sienta mal → normal. Los
        tachados ya quedan fuera por tus intolerancias, alergias o estilo.
      </p>
      <div className="legend">
        <span>❤️ favorito</span>
        <span>👎 no me gusta</span>
        <span>🤢 me sienta mal</span>
      </div>
      {GROUP_ORDER.map((g) => {
        const list = FOODS.filter((f) => f.group === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <h4>{GROUP_LABEL[g] ?? g}</h4>
            <div className="chips">
              {list.map((f) => {
                const pref = p.foodPrefs[f.id];
                const verdict = checkFood(f, p, true);
                return (
                  <button
                    key={f.id}
                    className={`chip pressable ${pref ?? ''} ${verdict.ok ? '' : 'blocked'}`}
                    onClick={() => cycle(f)}
                    title={verdict.reason}
                  >
                    {pref && <span>{PREF_ICON[pref]}</span>} {f.name}
                    {verdict.ok && verdict.maxPerMeal && <small> · máx {verdict.maxPerMeal} g</small>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

/* 7. Resumen */
export function SummaryStep({ value: p, onChange }: StepProps) {
  const t = computeTargets(p);
  const base = tdee(p);
  const pct = Math.round((p.kcalAdjust / base) * 100);
  const nudge = (d: number) => {
    const next = Math.max(-10, Math.min(10, pct + d));
    onChange({ ...p, kcalAdjust: Math.round((base * next) / 100) });
  };
  return (
    <>
      <h2>Tus objetivos diarios</h2>
      <p className="muted">
        Gastas unas <b>{Math.round(base)} kcal</b> al día. Para «{GOAL_LABEL[p.goal].toLowerCase()}» te proponemos:
      </p>
      <div className="card highlight">
        <h3>Media diaria</h3>
        <MacroLine m={t.avg} />
      </div>
      {weeklySessions(p) > 0 && (
        <div className="summary-grid">
          {[...new Set(p.sessions.map((x) => x.length))].sort().map((n) => (
            <div className="card" key={n}>
              <h4>{n === 0 ? 'Día de descanso' : n === 1 ? 'Día de entreno' : 'Día de doble sesión'}</h4>
              <MacroLine m={t.forSessions(n)} />
            </div>
          ))}
        </div>
      )}
      {t.warnings.map((w) => (
        <p key={w} className="hint-box warn">
          ⚠️ {w}
        </p>
      ))}
      <Question title="¿Quieres ajustarlo a mano?" hint="Hasta ±10 %. La revisión semanal lo irá afinando con tu peso real.">
        <div className="stepper big">
          <button onClick={() => nudge(-1)}>−</button>
          <strong>{pct > 0 ? '+' : ''}{pct} %</strong>
          <button onClick={() => nudge(1)}>+</button>
        </div>
      </Question>
      <p className="muted small disclaimer">
        Esta app da una estimación orientativa y no sustituye a un dietista-nutricionista, sobre todo si tienes
        intolerancias o alguna patología.
      </p>
    </>
  );
}

export function MacroLine({ m }: { m: Macros }) {
  return (
    <div className="macro-line">
      <span className="macro-kcal">
        <span className="num">{Math.round(m.kcal)}</span> <span className="unit">kcal</span>
      </span>
      <MacroPills p={m.p} c={m.c} f={m.f} />
    </div>
  );
}

export const STEPS = [
  { id: 'basics', title: 'Datos físicos', icon: '🧍', C: BasicsStep },
  { id: 'goal', title: 'Objetivo', icon: '🎯', C: GoalStep },
  { id: 'activity', title: 'Actividad y entreno', icon: '🏋️', C: ActivityStep },
  { id: 'meals', title: 'Comidas al día', icon: '🍽️', C: MealsStep },
  { id: 'restrictions', title: 'Intolerancias y alergias', icon: '🩺', C: RestrictionsStep },
  { id: 'foods', title: 'Estilo y alimentos', icon: '🥦', C: FoodsStep },
  { id: 'summary', title: 'Calorías y macros', icon: '📊', C: SummaryStep },
] as const;

export function validStep(id: string, p: Profile): string | null {
  if (id === 'basics') {
    if (!(p.age >= 14 && p.age <= 99)) return 'Indica una edad entre 14 y 99 años.';
    if (!(p.heightCm >= 120 && p.heightCm <= 230)) return 'Indica tu altura en cm.';
    if (!(p.weightKg >= 35 && p.weightKg <= 250)) return 'Indica tu peso en kg.';
    if (p.bodyFatPct !== null && !(p.bodyFatPct >= 3 && p.bodyFatPct <= 60)) return 'El % de grasa debe estar entre 3 y 60.';
  }
  if (id === 'activity' && weeklySessions(p) > 0 && p.trainingTypes.length === 0) return 'Elige al menos un tipo de entrenamiento.';
  return null;
}

export function defaultProfile(): Profile {
  const now = new Date().toISOString();
  return {
    name: '',
    sex: 'hombre',
    age: NaN,
    heightCm: NaN,
    weightKg: NaN,
    bodyFatPct: null,
    goal: 'mantener',
    pace: 'normal',
    workType: 'sentado',
    sessions: [[], [], [], [], [], [], []],
    trainingTypes: ['fuerza'],
    proteinPowder: false,
    mealsPerDay: [4, 4, 4, 4, 4, 4, 4],
    hasLactoseIntolerance: false,
    hasFructoseIntolerance: false,
    fructose: 'moderada',
    answers: {
      yogur: 'aveces',
      quesoCurado: 'bien',
      vasoLeche: 'no',
      ajoCebolla: 'no',
      trigo: 'no',
      legumbres: 'no',
      sinAzucar: 'nose',
    },
    allergies: [],
    dietStyle: 'omnivoro',
    foodPrefs: {},
    simpleDiet: false,
    budget: 'normal',
    kcalAdjust: 0,
    createdAt: now,
    updatedAt: now,
  };
}
