import { useState } from 'react';
import { MacroLine, STEPS, validStep } from '../components/ProfileSteps';
import { computeTargets } from '../lib/nutrition';
import { WEEKDAYS, WEEKDAYS_SHORT } from '../lib/labels';
import { ensurePermission, reminderAvailable } from '../lib/reminder';
import { tap } from '../lib/haptics';
import { useToast } from '../components/ui/Toast';
import { IconBell } from '../components/ui/Icons';
import type { Profile, WeeklyReminder } from '../types';
import { useBackHandler } from '../lib/backButton';

interface Props {
  profile: Profile;
  reminder: WeeklyReminder;
  onReminder: (r: WeeklyReminder) => void;
  onSave: (p: Profile) => void;
  onReset: () => void;
}

export function ProfileScreen({ profile, reminder, onReminder, onSave, onReset }: Props) {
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
      <ReminderCard reminder={reminder} onChange={onReminder} />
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

const pad = (n: number) => String(n).padStart(2, '0');

/** Aviso semanal para pesarse y hacer la revisión (notificación local del móvil). */
function ReminderCard({ reminder: r, onChange }: { reminder: WeeklyReminder; onChange: (r: WeeklyReminder) => void }) {
  const toast = useToast();
  const available = reminderAvailable();
  const toggle = async () => {
    tap();
    if (r.enabled) {
      onChange({ ...r, enabled: false });
      return;
    }
    if (!(await ensurePermission())) {
      toast(available ? 'Permite las notificaciones de Fuel en los ajustes del móvil' : 'El aviso solo funciona en la app instalada');
      return;
    }
    onChange({ ...r, enabled: true });
    toast(`Te avisaremos los ${WEEKDAYS[r.weekday].toLowerCase()} a las ${pad(r.hour)}:${pad(r.minute)}`);
  };
  return (
    <section className="card reminder">
      <div className="reminder-head">
        <span className="reminder-icon">
          <IconBell />
        </span>
        <div>
          <h3>Aviso de revisión semanal</h3>
          <p className="muted small">Un recordatorio para pesarte en ayunas y hacer la revisión.</p>
        </div>
      </div>
      <div className="options row">
        <button className={`option pressable ${!r.enabled ? 'selected' : ''}`} onClick={() => r.enabled && toggle()}>
          Desactivado
        </button>
        <button className={`option pressable ${r.enabled ? 'selected' : ''}`} onClick={() => !r.enabled && toggle()}>
          Activado
        </button>
      </div>
      {r.enabled && (
        <>
          <div className="weekday-pick" role="radiogroup" aria-label="Día del aviso">
            {WEEKDAYS_SHORT.map((d, i) => (
              <button
                key={d}
                role="radio"
                aria-checked={r.weekday === i}
                aria-label={WEEKDAYS[i]}
                className={r.weekday === i ? 'selected' : ''}
                onClick={() => {
                  tap();
                  onChange({ ...r, weekday: i });
                }}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="input-row">
            <input
              type="time"
              aria-label="Hora del aviso"
              value={`${pad(r.hour)}:${pad(r.minute)}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) onChange({ ...r, hour: h, minute: m });
              }}
            />
          </div>
        </>
      )}
      {!available && <p className="muted small">Solo funciona en la app instalada en el móvil.</p>}
    </section>
  );
}
