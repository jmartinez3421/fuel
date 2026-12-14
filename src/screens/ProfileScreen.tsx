import { useState } from 'react';
import { MacroLine, STEPS, validStep } from '../components/ProfileSteps';
import { computeTargets } from '../lib/nutrition';
import type { Profile } from '../types';
import { useBackHandler } from '../lib/backButton';

interface Props {
  profile: Profile;
  onSave: (p: Profile) => void;
  onReset: () => void;
}

export function ProfileScreen({ profile, onSave, onReset }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<Profile>(profile);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const t = computeTargets(profile);

  // Atrás cancela la edición o la confirmación de borrado
  useBackHandler(editing !== null, 'screen', () => setEditing(null));
  useBackHandler(confirmReset, 'screen', () => setConfirmReset(false));

  if (editing !== null) {
    const step = STEPS[editing];
    return (
      <div className="screen">
        <div className="step-body">
          <step.C value={draft} onChange={setDraft} />
        </div>
        {error && <p className="hint-box warn">{error}</p>}
        <div className="step-nav">
          <button className="btn secondary pressable" onClick={() => setEditing(null)}>
            Cancelar
          </button>
          <button
            className="btn primary pressable"
            onClick={() => {
              const err = validStep(step.id, draft);
              setError(err);
              if (err) return;
              onSave({ ...draft, updatedAt: new Date().toISOString() });
              setEditing(null);
            }}
          >
            Guardar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen profile">
      <h1>{profile.name ? `Hola, ${profile.name}` : 'Tu perfil'}</h1>
      <div className="card highlight">
        <h3>Objetivo diario medio</h3>
        <MacroLine m={t.avg} />
        {profile.kcalAdjust !== 0 && (
          <p className="muted small">
            Incluye {profile.kcalAdjust > 0 ? '+' : ''}
            {profile.kcalAdjust} kcal de ajustes.
          </p>
        )}
      </div>
      <p className="muted small">Cambia cualquier respuesta. Al guardar te preguntaremos si rehacer los días no editados.</p>
      <div className="list">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            className="list-item pressable"
            onClick={() => {
              setDraft(profile);
              setError(null);
              setEditing(i);
            }}
          >
            <span>
              {s.icon} {s.title}
            </span>
            <span className="muted">›</span>
          </button>
        ))}
      </div>
      <p className="muted small disclaimer">
        Esta app da una estimación orientativa y no sustituye a un dietista-nutricionista.
      </p>
      {confirmReset ? (
        <div className="hint-box warn">
          <p>Se borrarán tu perfil, tus planes y tus revisiones de este móvil.</p>
          <div className="step-nav">
            <button className="btn secondary pressable" onClick={() => setConfirmReset(false)}>
              Cancelar
            </button>
            <button className="btn danger pressable" onClick={onReset}>
              Borrar todo
            </button>
          </div>
        </div>
      ) : (
        <button className="btn text danger-text pressable" onClick={() => setConfirmReset(true)}>
          Borrar todos mis datos
        </button>
      )}
    </div>
  );
}
