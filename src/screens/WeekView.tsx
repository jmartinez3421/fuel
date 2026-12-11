import { useState } from 'react';
import { FOOD_BY_ID, GROUP_LABEL, GROUP_ORDER } from '../data/foods';
import { addDays, fromISO, toISO, weekdayIndex } from '../lib/dates';
import { WEEKDAYS } from '../lib/labels';
import { sumItems } from '../lib/planner';
import type { DayPlan } from '../types';
import { BottomSheet } from '../components/ui/BottomSheet';
import { IconChevron, IconLock } from '../components/ui/Icons';

export function WeekView({ plans, onOpen }: { plans: Record<string, DayPlan>; onOpen: (iso: string) => void }) {
  const [shopping, setShopping] = useState(false);
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => toISO(addDays(today, i)));

  const totals: Record<string, number> = {};
  for (const iso of days)
    for (const m of plans[iso]?.meals ?? []) for (const it of m.items) totals[it.foodId] = (totals[it.foodId] ?? 0) + it.grams;

  return (
    <div className="screen week">
      <header className="day-top">
        <p className="eyebrow">Próximos 7 días</p>
        <h1 className="title">Tu semana</h1>
      </header>

      <div className="card list-card">
        {days.map((iso, i) => {
          const d = plans[iso];
          if (!d) return null;
          const t = sumItems(d.meals.flatMap((m) => m.items));
          const date = fromISO(iso);
          return (
            <button key={iso} className="week-row pressable" onClick={() => onOpen(iso)} style={{ animationDelay: `${i * 40}ms` }}>
              <div className="week-date">
                <span className="num big">{date.getDate()}</span>
                <small>{WEEKDAYS[weekdayIndex(date)].slice(0, 3)}</small>
              </div>
              <div className="week-info">
                <span className="week-title">
                  {i === 0 ? 'Hoy' : WEEKDAYS[weekdayIndex(date)]}
                  {d.edited && (
                    <span className="lock-mini">
                      <IconLock />
                    </span>
                  )}
                </span>
                <span className="meal-sub">
                  {d.meals.length} comidas · {(d.sessions ?? 0) >= 2 ? 'doble sesión' : d.training ? 'entreno' : 'descanso'}
                </span>
              </div>
              <div className="week-kcal">
                <span className="num">{Math.round(t.kcal)}</span>
                <small>kcal</small>
              </div>
              <IconChevron />
            </button>
          );
        })}
      </div>

      <div className="thumb-zone">
        <button className="btn primary wide pressable" onClick={() => setShopping(true)}>
          Lista de la compra
        </button>
      </div>

      <BottomSheet open={shopping} onClose={() => setShopping(false)} title="Lista de la compra · 7 días" tall>
        {GROUP_ORDER.map((g) => {
          const items = Object.entries(totals).filter(([id]) => FOOD_BY_ID[id]?.group === g);
          if (!items.length) return null;
          return (
            <section key={g}>
              <h3 className="section-label">{GROUP_LABEL[g]}</h3>
              <ul className="plain-list">
                {items.map(([id, grams]) => (
                  <li key={id}>
                    <span>{FOOD_BY_ID[id].name}</span>
                    <span className="food-qty">
                      <span className="num">{grams >= 1000 ? (grams / 1000).toFixed(1) : Math.round(grams)}</span>{' '}
                      <span className="unit">{grams >= 1000 ? 'kg' : 'g'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </BottomSheet>
    </div>
  );
}
