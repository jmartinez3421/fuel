import { useState } from 'react';
import { addDays, fromISO, toISO, weekdayIndex } from '../lib/dates';
import { WEEKDAYS } from '../lib/labels';
import { sumItems } from '../lib/planner';
import { buyAmount, shoppingList } from '../lib/shopping';
import { formatEuros, shopPrice, totalsCost } from '../lib/cost';
import { addFood, hasPendingFood, newList, updateList } from '../lib/lists';
import type { DayPlan, ShopList } from '../types';
import { useToast } from '../components/ui/Toast';
import { tap } from '../lib/haptics';
import { BottomSheet } from '../components/ui/BottomSheet';
import { IconCheck, IconChevron, IconLock, IconPlus } from '../components/ui/Icons';

interface Props {
  plans: Record<string, DayPlan>;
  onOpen: (iso: string) => void;
  lists: ShopList[];
  onLists: (next: ShopList[]) => void;
  onOpenList: (id: string) => void;
}

export function WeekView({ plans, onOpen, lists, onLists, onOpenList }: Props) {
  const [shopping, setShopping] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const notify = useToast();
  const target = lists.find((l) => l.id === targetId) ?? lists[0];
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => toISO(addDays(today, i)));

  const totals: Record<string, number> = {};
  for (const iso of days)
    for (const m of plans[iso]?.meals ?? []) for (const it of m.items) totals[it.foodId] = (totals[it.foodId] ?? 0) + it.grams;

  const sections = shoppingList(totals);
  const weekCost = totalsCost(totals);
  const missing = sections.flatMap((s) => s.rows).filter((r) => !hasPendingFood(target, r.food.id));

  /** Devuelve la lista de destino, creando «Compra» si aún no hay ninguna. */
  const withTarget = (fn: (l: ShopList) => ShopList) => {
    if (target) return onLists(updateList(lists, target.id, fn));
    const l = fn(newList('Compra'));
    setTargetId(l.id);
    onLists([l, ...lists]);
  };

  const toggleFood = (foodId: string, grams: number) => {
    tap();
    if (hasPendingFood(target, foodId))
      withTarget((l) => ({ ...l, items: l.items.filter((i) => i.completed || i.foodId !== foodId) }));
    else withTarget((l) => addFood(l, foodId, grams));
  };

  const passAll = () => {
    tap();
    const n = missing.length;
    withTarget((l) => missing.reduce((acc, r) => addFood(acc, r.food.id, r.grams), l));
    const before = lists;
    notify(`${n} producto${n === 1 ? '' : 's'} pasado${n === 1 ? '' : 's'} a «${target?.title ?? 'Compra'}»`, () => onLists(before));
  };

  return (
    <div className="screen week">
      <header className="day-top">
        <p className="eyebrow">Próximos 7 días</p>
        <h1 className="title">Tu semana</h1>
        {weekCost > 0 && (
          <p className="muted week-cost">
            Compra estimada <span className="num">≈ {formatEuros(weekCost)}</span>
          </p>
        )}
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

      <BottomSheet
        open={shopping}
        onClose={() => setShopping(false)}
        title="Lista de la compra · 7 días"
        tall
        footer={
          <div className="row-2">
            <button className="btn secondary pressable" disabled={!target} onClick={() => target && onOpenList(target.id)}>
              Ver lista
            </button>
            <button className="btn primary pressable" disabled={missing.length === 0} onClick={passAll}>
              {missing.length === 0 ? 'Todo pasado' : `Pasar ${missing.length}`}
            </button>
          </div>
        }
      >
        <p className="sheet-text">
          Toca + en lo que te falte para pasarlo a tu lista real. Total estimado <span className="num">≈ {formatEuros(weekCost)}</span>.
        </p>
        {lists.length > 1 && (
          <div className="shop-target" role="radiogroup" aria-label="Lista de destino">
            {lists.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={target?.id === l.id}
                className={`tag pressable ${target?.id === l.id ? 'selected' : ''}`}
                onClick={() => setTargetId(l.id)}
              >
                <span className="list-dot" style={{ background: `var(--list-${l.color})` }} />
                {l.title}
              </button>
            ))}
          </div>
        )}
        {sections.map(({ section, rows }) => (
          <section key={section}>
            <h3 className="section-label">{section}</h3>
            <ul className="plain-list">
              {rows.map(({ food, grams }) => {
                const amt = buyAmount(food, grams);
                const price = shopPrice(food, grams);
                const inList = hasPendingFood(target, food.id);
                return (
                  <li key={food.id} className="shop-row">
                    <span className="shop-name">
                      <span>{food.shop?.product ?? food.name}</span>
                      <small>
                        {amt.detail}
                        {price !== null && <span className="num price-tag"> · {formatEuros(price, 2)}</span>}
                      </small>
                    </span>
                    <span className="food-qty">
                      <span className="num">{amt.amount}</span> <span className="unit">{amt.unit}</span>
                    </span>
                    <button
                      className={`pass-btn pressable ${inList ? 'on' : ''}`}
                      aria-label={inList ? `Quitar ${food.name} de la lista` : `Pasar ${food.name} a la lista`}
                      onClick={() => toggleFood(food.id, grams)}
                    >
                      {inList ? <IconCheck /> : <IconPlus />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="hint shop-hint">Productos y formatos de Mercadona. Fruta, verdura y carne fresca usan valores estimados. Precios de Mercadona por envase entero; pueden variar algo según la tienda y la temporada.</p>
      </BottomSheet>
    </div>
  );
}
