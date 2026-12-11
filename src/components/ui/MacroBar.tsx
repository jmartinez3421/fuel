import { AnimatedNumber } from './AnimatedNumber';

type Macro = 'protein' | 'carbs' | 'fat';
const LABEL: Record<Macro, string> = { protein: 'Proteína', carbs: 'Hidratos', fat: 'Grasa' };

export function MacroBar({ macro, value, target }: { macro: Macro; value: number; target: number }) {
  const pct = target > 0 ? Math.min(1, value / target) : 0;
  const done = target > 0 && value >= target * 0.95;
  return (
    <div className={`macro-bar ${done ? 'complete' : ''}`}>
      <div className="macro-bar-top">
        <span className="macro-label">{LABEL[macro]}</span>
        <span className="macro-value">
          <AnimatedNumber value={value} />
          <span className="unit"> / {Math.round(target)} g</span>
        </span>
      </div>
      <div className="bar-track">
        <div className={`bar-fill ${macro}`} style={{ transform: `scaleX(${pct})` }} />
      </div>
    </div>
  );
}

/** Etiquetas compactas de macros (pills). */
export function MacroPills({ p, c, f }: { p: number; c: number; f: number }) {
  return (
    <div className="macro-pills">
      <span className="pill protein">P {Math.round(p)}</span>
      <span className="pill carbs">H {Math.round(c)}</span>
      <span className="pill fat">G {Math.round(f)}</span>
    </div>
  );
}
