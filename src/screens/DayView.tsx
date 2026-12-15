import { useEffect, useMemo, useRef, useState } from 'react';
import { FOOD_BY_ID, GROUP_LABEL, GROUP_ORDER } from '../data/foods';
import { addDays, fromISO, toISO, weekdayIndex } from '../lib/dates';
import { SLOT_LABEL, WEEKDAYS_SHORT } from '../lib/labels';
import {
  addableFoods,
  alternativesFor,
  generateDay,
  itemMacros,
  rateMeal,
  ratingOf,
  regenerateMeal,
  sumItems,
  swapItem,
  TEMPLATE_BY_ID,
} from '../lib/planner';
import { success, tap } from '../lib/haptics';
import { moveFood, reorderMeals } from '../lib/reorder';
import { useDayDrag, type DragView } from './useDayDrag';
import type { DayPlan, Food, Meal, PlanItem, Profile } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { BottomSheet } from '../components/ui/BottomSheet';
import { IconCheck, IconHeart, IconLock, IconPlus, IconRecipe, IconShuffle, IconThumbDown } from '../components/ui/Icons';
import { RecipeSheet } from '../components/RecipeSheet';
import { MacroBar, MacroPills } from '../components/ui/MacroBar';
import { PullToRefresh } from '../components/ui/PullToRefresh';
import { Ring } from '../components/ui/Ring';
import { SwipeRow } from '../components/ui/SwipeRow';
import { useToast } from '../components/ui/Toast';

interface Props {
  profile: Profile;
  plans: Record<string, DayPlan>;
  selected: string;
  onSelect: (iso: string) => void;
  onSaveDay: (d: DayPlan) => void;
  /** guarda el perfil sin rehacer el plan (valoraciones de comidas) */
  onSaveProfile: (p: Profile) => void;
}

/** Nombre corto de una comida para recordarla: sus proteínas e hidratos. */
function mealLabel(meal: Meal): string {
  const tpl = meal.templateId ? TEMPLATE_BY_ID[meal.templateId] : undefined;
  const core = meal.items.filter((it) => !it.extra && (it.role === 'p' || it.role === 'c'));
  const names = (core.length ? core : meal.items).map((it) => FOOD_BY_ID[it.foodId]?.name).filter(Boolean);
  return [tpl?.nombre, names.join(', ')].filter(Boolean).join(' · ');
}

const WEEKDAY_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function gramsLabel(item: PlanItem) {
  const f = FOOD_BY_ID[item.foodId];
  if (f?.unit) {
    const n = Math.round((item.grams / f.unit.g) * 10) / 10;
    return { main: `${n}`, unit: `${f.unit.name}${n === 1 ? '' : 's'} · ${item.grams} g` };
  }
  const ml = f && (f.id.startsWith('leche') || f.id.startsWith('bebida') || f.id === 'kefir' || f.id.startsWith('zumo'));
  return { main: `${item.grams}`, unit: ml ? 'ml' : 'g' };
}

export function DayView({ profile, plans, selected, onSelect, onSaveDay, onSaveProfile }: Props) {
  const day = plans[selected];
  const toast = useToast();
  const [editing, setEditing] = useState<{ meal: number; item: number } | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [moving, setMoving] = useState<{ meal: number; item: number } | null>(null);
  const [detail, setDetail] = useState(false);
  const [recipeOf, setRecipeOf] = useState<number | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const drag = useDayDrag(screenRef, {
    onDropMeal: (from, to) => {
      if (!day) return;
      const before = day;
      onSaveDay({ ...day, meals: reorderMeals(day.meals, from, to), edited: true });
      toast(`${SLOT_LABEL[day.meals[from].slot]} pasa a ${SLOT_LABEL[day.meals[to].slot].toLowerCase()}`, () => onSaveDay(before));
    },
    onDropFood: (from, toMeal, toIndex) => {
      if (!day) return;
      const before = day;
      onSaveDay({ ...day, meals: moveFood(day.meals, from, toMeal, toIndex), edited: true });
      if (toMeal !== from.meal) {
        const name = FOOD_BY_ID[day.meals[from.meal].items[from.item].foodId]?.name ?? 'Alimento';
        toast(`${name} movido a ${SLOT_LABEL[day.meals[toMeal].slot].toLowerCase()}`, () => onSaveDay(before));
      }
    },
  });
  const dv = drag.view;
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => toISO(addDays(today, i)));

  const planned = useMemo(() => sumItems(day?.meals.flatMap((m) => m.items) ?? []), [day]);
  const eaten = useMemo(() => sumItems(day?.meals.filter((m) => m.done).flatMap((m) => m.items) ?? []), [day]);
  const anyDone = day?.meals.some((m) => m.done) ?? false;
  const shown = anyDone ? eaten : planned;

  // Refuerzo al completar objetivos del día
  const prevDone = useRef({ kcal: false, p: false });
  useEffect(() => {
    if (!day) return;
    const kcal = anyDone && eaten.kcal >= day.target.kcal * 0.95;
    const p = anyDone && eaten.p >= day.target.p * 0.95;
    if ((kcal && !prevDone.current.kcal) || (p && !prevDone.current.p)) {
      success();
      toast(kcal ? '🎉 ¡Objetivo de calorías del día completado!' : '💪 ¡Objetivo de proteína completado!');
    }
    prevDone.current = { kcal, p };
  }, [eaten, anyDone, day, toast]);

  if (!day) return <div className="screen" />;

  const date = fromISO(day.date);
  const isToday = day.date === toISO(today);

  const saveMeals = (meals: Meal[], edited = true) => onSaveDay({ ...day, meals, edited: edited || day.edited });
  const updateItems = (mealIdx: number, items: PlanItem[]) => {
    const meals = day.meals.slice();
    meals[mealIdx] = { ...meals[mealIdx], items };
    saveMeals(meals);
  };

  const removeItem = (mi: number, ii: number) => {
    const before = day;
    const items = day.meals[mi].items.slice();
    const [removed] = items.splice(ii, 1);
    updateItems(mi, items);
    toast(`${FOOD_BY_ID[removed.foodId]?.name ?? 'Alimento'} eliminado`, () => onSaveDay(before));
  };
  const duplicateItem = (mi: number, ii: number) => {
    const items = day.meals[mi].items.slice();
    items.splice(ii + 1, 0, { ...items[ii], role: 'fixed' });
    updateItems(mi, items);
    toast('Duplicado');
  };
  const moveItem = (from: { meal: number; item: number }, toMeal: number) => {
    const before = day;
    const meals = day.meals.map((m) => ({ ...m, items: m.items.slice() }));
    const [it] = meals[from.meal].items.splice(from.item, 1);
    meals[toMeal].items.push({ ...it, role: 'fixed', hole: undefined });
    saveMeals(meals);
    toast(`Movido a ${SLOT_LABEL[meals[toMeal].slot].toLowerCase()}`, () => onSaveDay(before));
  };
  const toggleDone = (mi: number) => {
    tap();
    const meals = day.meals.slice();
    meals[mi] = { ...meals[mi], done: !meals[mi].done };
    saveMeals(meals, false);
  };

  const toggleFavorite = (mi: number) => {
    tap();
    const meal = day.meals[mi];
    const before = profile;
    const on = ratingOf(profile, meal)?.rating === 'favorita';
    onSaveProfile(rateMeal(profile, meal, on ? null : 'favorita', mealLabel(meal)));
    toast(on ? 'Quitada de favoritas' : 'Favorita: volverá a salir en tus planes', () => onSaveProfile(before));
  };
  const dislike = (mi: number) => {
    tap();
    const beforeDay = day;
    const beforeProfile = profile;
    const p = rateMeal(profile, day.meals[mi], 'no_gusta', mealLabel(day.meals[mi]));
    onSaveProfile(p);
    onSaveDay(regenerateMeal(p, day, mi));
    toast('No volverá a salir. Aquí tienes otra', () => {
      onSaveProfile(beforeProfile);
      onSaveDay(beforeDay);
    });
  };

  const kcalProgress = shown.kcal / day.target.kcal;
  const kcalComplete = anyDone && eaten.kcal >= day.target.kcal * 0.95;

  return (
    <PullToRefresh
      label={day.edited ? 'comprobar' : 'otra propuesta'}
      onRefresh={() => {
        if (day.edited) {
          toast('Este día está editado: desbloquéalo para rehacerlo');
          return;
        }
        const before = day;
        onSaveDay(generateDay(profile, date, undefined, undefined, undefined, undefined, plans[toISO(addDays(date, -1))]));
        toast('Nueva propuesta para el día', () => onSaveDay(before));
      }}
    >
      <div
        ref={screenRef}
        className="screen day"
        onPointerDown={drag.onPointerDown}
        onContextMenu={(e) => dv && e.preventDefault()}
      >
        <header className="day-top">
          <p className="eyebrow">{isToday ? 'Hoy' : WEEKDAY_LONG[weekdayIndex(date)]}</p>
          <h1 className="title">
            {date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}
          </h1>
          <div className="tags">
            <span className={`tag ${day.training ? 'accent' : ''}`}>{(day.sessions ?? (day.training ? 1 : 0)) >= 2 ? 'Doble sesión' : day.training ? 'Día de entreno' : 'Descanso'}</span>
            <button
              className={`tag pressable ${day.edited ? 'locked' : ''}`}
              onClick={() => {
                tap();
                onSaveDay({ ...day, edited: !day.edited });
                toast(day.edited ? 'Día desbloqueado: se puede rehacer solo' : 'Día bloqueado: no se rehará solo');
              }}
            >
              <IconLock open={!day.edited} /> {day.edited ? 'Bloqueado' : 'Bloquear'}
            </button>
          </div>
        </header>

        <section className="card summary pressable-soft" onClick={() => setDetail(true)}>
          <Ring progress={kcalProgress} complete={kcalComplete}>
            <span className="hero-num">
              <AnimatedNumber value={shown.kcal} />
            </span>
            <span className="hero-unit">de {day.target.kcal} kcal</span>
            <span className="hero-caption">{anyDone ? 'comido' : 'planificado'}</span>
          </Ring>
          <div className="macro-bars">
            <MacroBar macro="protein" value={shown.p} target={day.target.p} />
            <MacroBar macro="carbs" value={shown.c} target={day.target.c} />
            <MacroBar macro="fat" value={shown.f} target={day.target.f} />
          </div>
        </section>

        {day.meals.map((meal, mi) => {
          const mt = sumItems(meal.items);
          const tpl = meal.templateId ? TEMPLATE_BY_ID[meal.templateId] : undefined;
          const fav = ratingOf(profile, meal)?.rating === 'favorita';
          const batch = meal.batch && meal.batch.of > 1 ? meal.batch : undefined;
          const pos = previewPosition(dv, mi);
          return (
            <section
              key={mi}
              data-meal-card={mi}
              className={`card meal ${meal.done ? 'done' : ''} ${mealDragClass(dv, mi)}`}
              style={{ animationDelay: `${mi * 40}ms`, translate: shiftOf(dv, mi) }}
            >
              <div className="meal-head">
                <div className="meal-title">
                  <h2>{SLOT_LABEL[day.meals[pos].slot]}</h2>
                  <p className="meal-sub">
                    {tpl ? tpl.nombre : 'Personalizada'} · <span className="num">{Math.round(mt.kcal)}</span> kcal
                  </p>
                  {batch && (
                    <span className="tag accent meal-batch">
                      {batch.n === 1 ? (
                        <>
                          Cocina <span className="num">{batch.of}</span> tuppers
                        </>
                      ) : (
                        <>
                          Tupper <span className="num">{batch.n}</span> de <span className="num">{batch.of}</span>
                        </>
                      )}
                    </span>
                  )}
                </div>
                <div className="meal-head-actions">
                  {meal.items.length > 0 && (
                    <button
                      className={`check fav pressable ${fav ? 'on' : ''}`}
                      aria-label={fav ? 'Quitar de favoritas' : 'Marcar como favorita'}
                      aria-pressed={fav}
                      onClick={() => toggleFavorite(mi)}
                    >
                      <IconHeart filled={fav} />
                    </button>
                  )}
                  {meal.items.length > 0 && (
                    <button className="check pressable" aria-label="No me gusta: no volver a proponerla" onClick={() => dislike(mi)}>
                      <IconThumbDown />
                    </button>
                  )}
                  <button
                    className={`check pressable ${meal.done ? 'on' : ''}`}
                    aria-label={meal.done ? 'Marcar como no hecha' : 'Marcar como hecha'}
                    onClick={() => toggleDone(mi)}
                  >
                    <IconCheck />
                  </button>
                </div>
              </div>

              {meal.items.length === 0 ? (
                <div className="empty">
                  <p>Esta comida está vacía.</p>
                  <button className="btn secondary pressable" onClick={() => setAdding(mi)}>
                    <IconPlus /> Añadir el primer alimento
                  </button>
                </div>
              ) : (
                <ul className="food-list">
                  {meal.items.map((it, ii) => {
                    const g = gramsLabel(it);
                    return (
                      <li key={`${it.foodId}-${ii}`} data-food data-meal={mi} data-item={ii} className={foodDragClass(dv, mi, ii, meal.items.length)}>
                        <SwipeRow
                          onTap={() => setEditing({ meal: mi, item: ii })}
                          actions={[
                            { label: 'Duplicar', onAction: () => duplicateItem(mi, ii) },
                            { label: 'Mover', tone: 'accent', onAction: () => setMoving({ meal: mi, item: ii }) },
                            { label: 'Eliminar', tone: 'danger', onAction: () => removeItem(mi, ii) },
                          ]}
                        >
                          <div className="food-row">
                            <span className="food-name">{FOOD_BY_ID[it.foodId]?.name ?? it.foodId}</span>
                            <span className="food-qty">
                              <span className="num">{g.main}</span> <span className="unit">{g.unit}</span>
                            </span>
                          </div>
                        </SwipeRow>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="meal-actions">
                {meal.items.length > 0 && (
                  <button
                    className="btn ghost pressable recipe-btn"
                    onClick={() => {
                      tap();
                      setRecipeOf(mi);
                    }}
                  >
                    <IconRecipe /> Receta
                  </button>
                )}
                <button
                  className="btn ghost pressable"
                  onClick={() => {
                    tap();
                    const before = day;
                    onSaveDay(regenerateMeal(profile, day, mi));
                    toast('Otra opción', () => onSaveDay(before));
                  }}
                >
                  <IconShuffle /> Otra opción
                </button>
                <button className="btn ghost pressable" onClick={() => setAdding(mi)}>
                  <IconPlus /> Añadir
                </button>
              </div>
            </section>
          );
        })}

        <p className="hint center">Mantén pulsada una comida o un alimento para arrastrarlo. Desliza un alimento a la izquierda para duplicarlo, moverlo o eliminarlo.</p>
      </div>

      {/* Selector de día en la zona del pulgar */}
      <div className="day-strip-dock">
        <div className="day-strip">
          {days.map((iso) => {
            const d = fromISO(iso);
            return (
              <button
                key={iso}
                className={`day-chip pressable ${iso === selected ? 'selected' : ''}`}
                onClick={() => {
                  tap();
                  onSelect(iso);
                }}
              >
                <small>{WEEKDAYS_SHORT[weekdayIndex(d)]}</small>
                <b className="num">{d.getDate()}</b>
                <span className="dots">
                  <i className={`dot ${plans[iso]?.training ? 'on' : ''}`} />
                  {(plans[iso]?.sessions ?? 0) >= 2 && <i className="dot on" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <ItemSheet
        profile={profile}
        meal={editing ? day.meals[editing.meal] : undefined}
        item={editing ? day.meals[editing.meal]?.items[editing.item] : undefined}
        onClose={() => setEditing(null)}
        onChange={(it) => editing && it && updateItems(editing.meal, day.meals[editing.meal].items.map((x, i) => (i === editing.item ? it : x)))}
        onRemove={() => {
          if (!editing) return;
          removeItem(editing.meal, editing.item);
          setEditing(null);
        }}
      />

      <RecipeSheet
        profile={profile}
        meal={recipeOf !== null ? day.meals[recipeOf] : undefined}
        onClose={() => setRecipeOf(null)}
        onToggleDone={() => recipeOf !== null && toggleDone(recipeOf)}
      />

      <AddSheet
        open={adding !== null}
        profile={profile}
        onClose={() => setAdding(null)}
        onAdd={(f) => {
          if (adding === null) return;
          tap();
          updateItems(adding, [...day.meals[adding].items, { foodId: f.id, grams: f.unit?.g ?? f.typical, role: 'fixed' }]);
          toast(`${f.name} añadido`);
          setAdding(null);
        }}
      />

      <BottomSheet open={moving !== null} onClose={() => setMoving(null)} title="Mover a…">
        <div className="list">
          {day.meals.map((m, i) =>
            moving && i !== moving.meal ? (
              <button
                key={i}
                className="list-item pressable"
                onClick={() => {
                  moveItem(moving, i);
                  setMoving(null);
                }}
              >
                {SLOT_LABEL[m.slot]}
              </button>
            ) : null,
          )}
        </div>
      </BottomSheet>

      <BottomSheet open={detail} onClose={() => setDetail(false)} title="Detalle del día">
        <div className="detail-grid">
          <div>
            <p className="eyebrow">Objetivo</p>
            <p className="big num">{day.target.kcal}</p>
            <MacroPills p={day.target.p} c={day.target.c} f={day.target.f} />
          </div>
          <div>
            <p className="eyebrow">Planificado</p>
            <p className="big num">{Math.round(planned.kcal)}</p>
            <MacroPills p={planned.p} c={planned.c} f={planned.f} />
          </div>
          <div>
            <p className="eyebrow">Comido</p>
            <p className="big num">{Math.round(eaten.kcal)}</p>
            <MacroPills p={eaten.p} c={eaten.c} f={eaten.f} />
          </div>
        </div>
        <p className="hint">
          {day.training ? 'Día de entreno: más hidratos antes y después de cada sesión.' : 'Día de descanso: algo menos de hidratos.'} Marca
          cada comida con ✓ al hacerla para ver tu progreso.
        </p>
      </BottomSheet>
    </PullToRefresh>
  );
}

/* ---------- Arrastrar: clases y desplazamientos según el gesto ---------- */

/** Posición en la que quedaría la comida `mi` si se soltara ahora (para su título). */
function previewPosition(v: DragView | null, mi: number): number {
  if (v?.phase !== 'dragging' || v.source.kind !== 'meal' || v.target?.kind !== 'meal') return mi;
  const from = v.source.meal;
  const to = v.target.index;
  if (mi === from) return to;
  if (from < to && mi > from && mi <= to) return mi - 1;
  if (to < from && mi >= to && mi < from) return mi + 1;
  return mi;
}

/** Las demás tarjetas se apartan para dejar hueco a la que se arrastra. */
function shiftOf(v: DragView | null, mi: number): string | undefined {
  if (v?.phase !== 'dragging' || v.source.kind !== 'meal' || mi === v.source.meal) return undefined;
  const d = previewPosition(v, mi) - mi;
  return d ? `0 ${d * (v.shift ?? 0)}px` : undefined;
}

function mealDragClass(v: DragView | null, mi: number): string {
  if (!v) return '';
  const own = v.source.meal === mi;
  if (v.source.kind === 'meal') {
    if (own) return v.phase === 'dragging' ? 'lifted' : 'charging';
    return v.phase === 'dragging' ? 'shiftable' : '';
  }
  if (v.phase !== 'dragging') return '';
  const cls = own ? 'holds-drag' : '';
  return v.target?.kind === 'food' && v.target.meal === mi ? `${cls} drop-target` : cls;
}

function foodDragClass(v: DragView | null, mi: number, ii: number, count: number): string | undefined {
  if (v?.source.kind !== 'food') return undefined;
  const src = v.source;
  if (src.meal === mi && src.item === ii) return v.phase === 'dragging' ? 'lifted' : 'charging';
  const t = v.target;
  if (v.phase !== 'dragging' || t?.kind !== 'food' || t.meal !== mi) return undefined;
  // índice de esta fila contando sin la arrastrada
  const k = src.meal === mi && ii > src.item ? ii - 1 : ii;
  const n = src.meal === mi ? count - 1 : count;
  if (t.index === src.item && t.meal === src.meal) return undefined;
  if (k === t.index) return 'drop-before';
  if (t.index === n && k === n - 1) return 'drop-after';
  return undefined;
}

function ItemSheet({
  profile,
  meal,
  item,
  onChange,
  onRemove,
  onClose,
}: {
  profile: Profile;
  meal?: Meal;
  item?: PlanItem;
  onChange: (i: PlanItem) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const last = useRef<{ meal: Meal; item: PlanItem } | null>(null);
  if (meal && item) last.current = { meal, item };
  const cur = last.current;
  const f = cur ? FOOD_BY_ID[cur.item.foodId] : undefined;
  const step = f?.unit?.g ?? 5;
  const m = cur ? itemMacros(cur.item) : null;
  const alts = cur ? alternativesFor(profile, cur.meal, cur.item) : [];
  const g = cur ? gramsLabel(cur.item) : null;

  return (
    <BottomSheet
      open={!!item}
      onClose={onClose}
      title={f?.name}
      footer={
        <div className="row-2">
          <button className="btn danger-ghost pressable" onClick={onRemove}>
            Quitar
          </button>
          <button className="btn primary pressable" onClick={onClose}>
            Hecho
          </button>
        </div>
      }
    >
      {cur && f && m && g && (
        <>
          <div className="qty-editor">
            <button className="round pressable" aria-label="Menos" onClick={() => { tap(); onChange({ ...cur.item, grams: Math.max(step, cur.item.grams - step) }); }}>
              −
            </button>
            <div className="qty-value">
              <span className="hero-num num">{g.main}</span>
              <span className="unit">{g.unit}</span>
            </div>
            <button className="round pressable" aria-label="Más" onClick={() => { tap(); onChange({ ...cur.item, grams: cur.item.grams + step }); }}>
              +
            </button>
          </div>
          <div className="kcal-line">
            <span className="num">{Math.round(m.kcal)}</span> kcal
            <MacroPills p={m.p} c={m.c} f={m.f} />
          </div>
          {f.shop ? (
            <p className="hint">
              Mercadona: {f.shop.product} · {f.shop.format}
            </p>
          ) : (
            <p className="hint">No se vende en Mercadona</p>
          )}
          {f.note && <p className="hint">{f.note}</p>}
          {f.estimated && <p className="hint">Valores estimados: este producto no tiene etiqueta nutricional en la web de Mercadona.</p>}
          {alts.length > 0 && (
            <>
              <h3 className="section-label">Cambiar por</h3>
              <div className="chips">
                {alts.map((a) => (
                  <button key={a.id} className="chip pressable" onClick={() => { tap(); onChange(swapItem(profile, cur.item, a.id)); }}>
                    {a.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </BottomSheet>
  );
}

function AddSheet({ open, profile, onAdd, onClose }: { open: boolean; profile: Profile; onAdd: (f: Food) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const foods = addableFoods(profile).filter(
    (f) => f.name.toLowerCase().includes(needle) || (f.shop?.product.toLowerCase().includes(needle) ?? false),
  );
  return (
    <BottomSheet open={open} onClose={onClose} title="Añadir alimento" tall>
      <input className="search" placeholder="Buscar alimento" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
      {GROUP_ORDER.map((g) => {
        const list = foods.filter((f) => f.group === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <h3 className="section-label">{GROUP_LABEL[g]}</h3>
            <div className="chips">
              {list.map((f) => (
                <button key={f.id} className="chip pressable" onClick={() => onAdd(f)}>
                  {f.name}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {foods.length === 0 && <p className="hint center">No hay alimentos que coincidan.</p>}
    </BottomSheet>
  );
}
