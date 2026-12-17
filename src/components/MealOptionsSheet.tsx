import { useEffect, useState } from 'react';
import { FOOD_BY_ID } from '../data/foods';
import { formatEuros, itemsCost } from '../lib/cost';
import { tap } from '../lib/haptics';
import { SLOT_LABEL } from '../lib/labels';
import { mealOptions, ratingOf, sumItems, TEMPLATE_BY_ID } from '../lib/planner';
import { gramsLabel } from '../lib/portions';
import type { DayPlan, Meal, Profile } from '../types';
import { BottomSheet } from './ui/BottomSheet';
import { IconHeart, IconShuffle } from './ui/Icons';
import { MacroPills } from './ui/MacroBar';

interface Props {
  profile: Profile;
  day: DayPlan;
  /** toma para la que se buscan alternativas (`null` = cerrado) */
  index: number | null;
  onClose: () => void;
  /** comida elegida; `null` = una al azar */
  onPick: (meal: Meal | null) => void;
}

/**
 * «Otra opción»: varias alternativas para una comida, con sus alimentos,
 * gramos y macros, para elegir una o dejar que salga una al azar.
 */
export function MealOptionsSheet({ profile, day, index, onClose, onPick }: Props) {
  // mantener el contenido durante la animación de cierre
  const [cur, setCur] = useState(index);
  if (index !== null && index !== cur) setCur(index);
  const [options, setOptions] = useState<Meal[] | null>(null);
  const [round, setRound] = useState(0);

  // se calculan al abrir (y con «Ver otras»), tras pintar el skeleton
  useEffect(() => {
    if (index === null) return;
    setOptions(null);
    const t = setTimeout(() => setOptions(mealOptions(profile, day, index)), 60);
    return () => clearTimeout(t);
    // el día cambia al elegir: no hace falta recalcular por eso
  }, [index, round]);

  const meal = cur !== null ? day.meals[cur] : undefined;
  const budget = profile.budget && profile.budget !== 'libre';

  return (
    <BottomSheet
      open={index !== null}
      onClose={onClose}
      title={meal ? `Otra opción para ${SLOT_LABEL[meal.slot].toLowerCase()}` : undefined}
      tall
      footer={
        <button
          className="btn secondary wide pressable"
          onClick={() => {
            tap();
            onPick(null);
          }}
        >
          <IconShuffle /> Elegir una al azar
        </button>
      }
    >
      {meal && (
        <p className="sheet-text options-intro">
          Objetivo <span className="num">{Math.round(meal.target.kcal)}</span> kcal
          {profile.simpleDiet ? ' · dieta básica: se mantiene el hidrato' : ''}. Toca una para cambiarla.
        </p>
      )}

      {options === null ? (
        <div className="options-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="option-card sk-option">
              <div className="sk sk-line short" />
              <div className="sk sk-line" />
            </div>
          ))}
        </div>
      ) : options.length === 0 ? (
        <p className="hint center">No hay más alternativas para esta comida con tus alimentos.</p>
      ) : (
        <div className="options-list">
          {options.map((m, i) => {
            const t = sumItems(m.items);
            const tpl = m.templateId ? TEMPLATE_BY_ID[m.templateId] : undefined;
            const fav = ratingOf(profile, m)?.rating === 'favorita';
            const cost = budget ? itemsCost(m.items) : 0;
            return (
              <button
                key={`${round}-${i}`}
                className="option-card pressable"
                style={{ animationDelay: `${i * 40}ms` }}
                onClick={() => {
                  tap();
                  onPick(m);
                }}
              >
                <span className="option-head">
                  <span className="option-name">
                    {tpl?.nombre ?? 'Comida'}
                    {fav && (
                      <span className="option-fav" aria-label="Favorita">
                        <IconHeart filled />
                      </span>
                    )}
                  </span>
                  <span className="option-kcal">
                    <span className="num">{Math.round(t.kcal)}</span> <span className="unit">kcal</span>
                  </span>
                </span>
                <span className="option-foods">
                  {m.items.map((it, j) => {
                    const g = gramsLabel(it);
                    return (
                      <span key={j} className="option-food">
                        {FOOD_BY_ID[it.foodId]?.name ?? it.foodId}{' '}
                        <span className="num">{g.main}</span> {g.unit}
                      </span>
                    );
                  })}
                </span>
                <span className="option-foot">
                  <MacroPills p={t.p} c={t.c} f={t.f} />
                  {cost > 0 && <span className="num price-tag">≈ {formatEuros(cost, 2)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {options !== null && options.length > 0 && (
        <button
          className="btn ghost pressable options-more"
          onClick={() => {
            tap();
            setRound((r) => r + 1);
          }}
        >
          Ver otras
        </button>
      )}
    </BottomSheet>
  );
}
