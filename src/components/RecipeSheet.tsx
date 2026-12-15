import { useMemo, useState } from 'react';
import { SLOT_LABEL } from '../lib/labels';
import { sumItems } from '../lib/planner';
import { buildBatchRecipe } from '../lib/recipe';
import { tap } from '../lib/haptics';
import type { Meal, Profile } from '../types';
import { BottomSheet } from './ui/BottomSheet';
import { IconCheck, IconClock } from './ui/Icons';
import { MacroPills } from './ui/MacroBar';

interface Props {
  profile: Profile;
  meal?: Meal;
  onClose: () => void;
  onToggleDone: () => void;
}

/**
 * Receta de una comida: se genera al vuelo con los alimentos y gramos que
 * tiene ahora (si cambias algo, la receta cambia con ello). Tocar un paso lo
 * tacha, para ir siguiéndolo mientras cocinas.
 */
export function RecipeSheet({ profile, meal, onClose, onToggleDone }: Props) {
  // mantener el contenido durante la animación de cierre
  const [cur, setCur] = useState(meal);
  if (meal && meal !== cur) setCur(meal);

  const recipe = useMemo(() => (cur ? buildBatchRecipe(cur, profile) : null), [cur, profile]);
  const macros = useMemo(() => sumItems(cur?.items ?? []), [cur]);
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const [prevKey, setPrevKey] = useState('');
  const key = recipe ? recipe.steps.join('|') : '';
  if (key !== prevKey) {
    setPrevKey(key);
    setDoneSteps(new Set());
  }

  const toggleStep = (i: number) => {
    tap();
    setDoneSteps((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  };

  return (
    <BottomSheet
      open={!!meal}
      onClose={onClose}
      title={recipe?.title}
      tall
      footer={
        cur && (
          <button className={`btn wide pressable ${cur.done ? 'secondary' : 'primary'}`} onClick={onToggleDone}>
            <IconCheck /> {cur.done ? 'Hecha' : 'Marcar como hecha'}
          </button>
        )
      }
    >
      {cur && recipe && (
        <div className="recipe">
          <div className="recipe-meta">
            <span className="tag">{SLOT_LABEL[cur.slot]}</span>
            <span className="tag">
              <IconClock /> <span className="num">{recipe.minutes}</span> min
            </span>
            <span className="tag">
              <span className="num">{Math.round(macros.kcal)}</span> kcal
            </span>
            {cur.batch && cur.batch.n === 1 && cur.batch.of > 1 && (
              <span className="tag accent">
                <span className="num">{cur.batch.of}</span> tuppers
              </span>
            )}
          </div>
          <MacroPills p={macros.p} c={macros.c} f={macros.f} />

          <h3 className="section-label">Ingredientes</h3>
          <ul className="recipe-ingredients">
            {recipe.ingredients.map((ing, i) => (
              <li key={`${ing.foodId}-${i}`}>
                <span>{ing.name}</span>
                <span className="num">{ing.qty}</span>
              </li>
            ))}
          </ul>

          {recipe.steps.length > 0 && (
            <>
              <h3 className="section-label">Pasos</h3>
              <ol className="recipe-steps">
                {recipe.steps.map((s, i) => (
                  <li key={`${i}-${s}`} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                    <button className={`recipe-step pressable-soft ${doneSteps.has(i) ? 'done' : ''}`} onClick={() => toggleStep(i)} aria-pressed={doneSteps.has(i)}>
                      <span className="step-num num">{doneSteps.has(i) ? <IconCheck /> : i + 1}</span>
                      <span className="step-text">{s}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}

          {recipe.tips.length > 0 && (
            <div className="recipe-tips">
              {recipe.tips.map((t) => (
                <p key={t} className="hint">
                  {t}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
