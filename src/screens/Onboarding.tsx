import { useState } from 'react';
import { STEPS, defaultProfile, validStep } from '../components/ProfileSteps';
import type { Profile } from '../types';
import { useBackHandler } from '../lib/backButton';

export function Onboarding({ onDone }: { onDone: (p: Profile) => void }) {
  const [p, setP] = useState<Profile>(defaultProfile);
  const [i, setI] = useState(-1);
  const [error, setError] = useState<string | null>(null);

  // Atrás vuelve al paso anterior (en la bienvenida, pregunta si salir)
  useBackHandler(i >= 0, 'screen', () => {
    setError(null);
    setI(i - 1);
  });

  if (i === -1)
    return (
      <div className="screen welcome">
        <div className="logo">🥗💪</div>
        <h1>Tu dieta para el gym</h1>
        <p>
          Responde unas preguntas rápidas y te preparamos un plan de comidas para los próximos 7 días, adaptado a tus
          intolerancias, gustos y entrenamientos.
        </p>
        <p className="muted">Todo se guarda solo en tu móvil. Puedes cambiar cualquier respuesta después.</p>
        <button className="btn primary pressable" onClick={() => setI(0)}>
          Empezar
        </button>
      </div>
    );

  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const next = () => {
    const err = validStep(step.id, p);
    setError(err);
    if (err) return;
    if (last) onDone({ ...p, updatedAt: new Date().toISOString() });
    else {
      setI(i + 1);
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="screen onboarding">
      <div className="progress">
        <div style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
      </div>
      <p className="step-count muted small">
        Paso {i + 1} de {STEPS.length}
      </p>
      <div className="step-body">
        <step.C value={p} onChange={setP} />
      </div>
      {error && <p className="hint-box warn">{error}</p>}
      <div className="step-nav">
        <button className="btn secondary pressable" onClick={() => setI(i - 1)}>
          Atrás
        </button>
        <button className="btn primary pressable" onClick={next}>
          {last ? 'Generar mi plan' : 'Siguiente'}
        </button>
      </div>
    </div>
  );
}
