import { FOOD_BY_ID, OTHER_SHOPS, SHOP_SECTIONS } from '../data/foods';
import type { FrequentItem, ListColor, ShopItem, ShopList } from '../types';
import { buyAmount } from './shopping';

/**
 * Listas de la compra "reales", portadas de Kesta: varias listas, artículos con
 * cantidad, marcar, borrar, limpiar completados y frecuentes. Funciones puras;
 * el guardado lo hace App con storage.
 */

export const LIST_COLORS: ListColor[] = ['verde', 'azul', 'ambar', 'rosa', 'violeta', 'turquesa'];
export const MANUAL_SECTION = 'Otros';
const MAX_FREQUENT = 50;

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** minúsculas, sin acentos ni espacios sobrantes */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function newList(title: string, color: ListColor = LIST_COLORS[0]): ShopList {
  return { id: uid(), title: title.trim() || 'Nueva lista', color, items: [], createdAt: Date.now() };
}

export function updateList(lists: ShopList[], id: string, fn: (l: ShopList) => ShopList): ShopList[] {
  return lists.map((l) => (l.id === id ? fn(l) : l));
}

/** Añade un artículo a mano. Si ya está pendiente con el mismo nombre, suma la cantidad. */
export function addManual(list: ShopList, name: string, quantity = 1): ShopList {
  const clean = capitalize(name.trim());
  if (!clean) return list;
  const qty = Math.max(1, Math.round(quantity));
  const same = list.items.find((i) => !i.completed && !i.foodId && normalize(i.name) === normalize(clean));
  if (same) return { ...list, items: list.items.map((i) => (i === same ? { ...i, quantity: i.quantity + qty } : i)) };
  const item: ShopItem = { id: uid(), name: clean, quantity: qty, completed: false, createdAt: Date.now() };
  return { ...list, items: [...list.items, item] };
}

/** Pasa un alimento de la dieta. Si ya está pendiente, suma los gramos y recalcula envases. */
export function addFood(list: ShopList, foodId: string, grams: number): ShopList {
  const food = FOOD_BY_ID[foodId];
  if (!food || grams <= 0) return list;
  const same = list.items.find((i) => !i.completed && i.foodId === foodId);
  const total = (same?.grams ?? 0) + grams;
  const quantity = buyAmount(food, total).count;
  if (same) return { ...list, items: list.items.map((i) => (i === same ? { ...i, grams: total, quantity } : i)) };
  const item: ShopItem = {
    id: uid(),
    name: food.shop?.product ?? food.name,
    quantity,
    completed: false,
    createdAt: Date.now(),
    foodId,
    grams: total,
  };
  return { ...list, items: [...list.items, item] };
}

export const hasPendingFood = (list: ShopList | undefined, foodId: string) =>
  !!list?.items.some((i) => !i.completed && i.foodId === foodId);

export const toggleItem = (list: ShopList, itemId: string): ShopList => ({
  ...list,
  items: list.items.map((i) => (i.id === itemId ? { ...i, completed: !i.completed } : i)),
});

export const changeQty = (list: ShopList, itemId: string, delta: number): ShopList => ({
  ...list,
  items: list.items.map((i) => (i.id === itemId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)),
});

export const removeItem = (list: ShopList, itemId: string): ShopList => ({
  ...list,
  items: list.items.filter((i) => i.id !== itemId),
});

export const clearCompleted = (list: ShopList): ShopList => ({
  ...list,
  items: list.items.filter((i) => !i.completed),
});

export function stats(list: ShopList) {
  const total = list.items.length;
  const done = list.items.filter((i) => i.completed).length;
  return { total, done, pending: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function sectionOf(item: ShopItem): string {
  if (!item.foodId) return MANUAL_SECTION;
  return FOOD_BY_ID[item.foodId]?.shop?.section ?? OTHER_SHOPS;
}

/** Agrupa por sección de Mercadona (orden de recorrido); pendientes antes que comprados. */
export function groupItems(list: ShopList): { section: string; items: ShopItem[] }[] {
  const order = [...SHOP_SECTIONS, OTHER_SHOPS, MANUAL_SECTION];
  const by = new Map<string, ShopItem[]>();
  for (const it of list.items) by.set(sectionOf(it), [...(by.get(sectionOf(it)) ?? []), it]);
  return [...by.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([section, items]) => ({
      section,
      items: items.sort((x, y) => Number(x.completed) - Number(y.completed) || x.name.localeCompare(y.name, 'es')),
    }));
}

/** Recuerda lo que se añade a mano para ofrecerlo con un toque (máx. 50). */
export function recordFrequent(frequent: FrequentItem[], name: string): FrequentItem[] {
  const clean = capitalize(name.trim());
  if (!clean) return frequent;
  const existing = frequent.find((f) => normalize(f.name) === normalize(clean));
  const next = existing
    ? frequent.map((f) => (f === existing ? { ...f, useCount: f.useCount + 1, lastUsed: Date.now() } : f))
    : [{ name: clean, useCount: 1, lastUsed: Date.now() }, ...frequent];
  return next.sort((a, b) => b.useCount - a.useCount || b.lastUsed - a.lastUsed).slice(0, MAX_FREQUENT);
}

/** Frecuentes que contienen todas las palabras escritas; primero los que empiezan igual. */
export function filterFrequent(frequent: FrequentItem[], query: string): FrequentItem[] {
  const q = normalize(query);
  if (!q) return frequent;
  const tokens = q.split(/\s+/);
  return frequent
    .filter((f) => tokens.every((t) => normalize(f.name).includes(t)))
    .sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)));
}

/** Texto para compartir, en el mismo formato que el botón "Copiar" de Kesta. */
export function listToText(list: ShopList): string {
  return [`*${list.title}*`, ...list.items.map((i) => `- ${i.name} (${i.quantity})`)].join('\n');
}

/**
 * Lee el texto que copia Kesta ("*Título*" y líneas "- nombre (n)").
 * Acepta varias listas seguidas y líneas sueltas sin cantidad.
 */
export function parseKestaText(text: string): { title: string; items: { name: string; quantity: number }[] }[] {
  const out: { title: string; items: { name: string; quantity: number }[] }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const title = line.match(/^\*(.+)\*$/);
    if (title) {
      out.push({ title: title[1].trim(), items: [] });
      continue;
    }
    const m = line.replace(/^[-•*]\s*/, '').match(/^(.*?)(?:\s*\((\d+)\))?$/);
    const name = m?.[1]?.trim();
    if (!name) continue;
    if (!out.length) out.push({ title: 'Lista importada', items: [] });
    out[out.length - 1].items.push({ name, quantity: m?.[2] ? Number(m[2]) : 1 });
  }
  return out.filter((l) => l.items.length > 0 || l.title);
}
