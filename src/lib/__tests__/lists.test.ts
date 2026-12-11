import { describe, expect, it } from 'vitest';
import {
  addFood,
  addManual,
  clearCompleted,
  filterFrequent,
  groupItems,
  hasPendingFood,
  listToText,
  MANUAL_SECTION,
  newList,
  parseKestaText,
  recordFrequent,
  stats,
  toggleItem,
} from '../lists';

describe('listas de la compra', () => {
  it('suma cantidades al repetir un artículo a mano, sin importar acentos ni mayúsculas', () => {
    let l = newList('Mercadona');
    l = addManual(l, 'plátanos', 2);
    l = addManual(l, 'PLATANOS', 3);
    expect(l.items).toHaveLength(1);
    expect(l.items[0]).toMatchObject({ name: 'Plátanos', quantity: 5 });
  });

  it('pasa alimentos de la dieta sumando gramos y recalculando envases', () => {
    let l = newList('Compra');
    l = addFood(l, 'pollo_pechuga', 600);
    l = addFood(l, 'pollo_pechuga', 600);
    expect(l.items).toHaveLength(1);
    expect(l.items[0].grams).toBe(1200);
    expect(l.items[0].quantity).toBe(3);
    expect(hasPendingFood(l, 'pollo_pechuga')).toBe(true);
  });

  it('agrupa por sección de Mercadona y deja lo añadido a mano al final', () => {
    let l = newList('Compra');
    l = addManual(l, 'Pilas');
    l = addFood(l, 'pollo_pechuga', 300);
    l = addFood(l, 'platano', 480);
    expect(groupItems(l).map((g) => g.section)).toEqual(['Fruta y verdura', 'Carne', MANUAL_SECTION]);
  });

  it('marca, cuenta y limpia los comprados', () => {
    let l = addManual(addManual(newList('x'), 'Pan'), 'Agua');
    l = toggleItem(l, l.items[0].id);
    expect(stats(l)).toMatchObject({ total: 2, done: 1, pct: 50 });
    expect(clearCompleted(l).items.map((i) => i.name)).toEqual(['Agua']);
    expect(hasPendingFood(l, 'pan')).toBe(false);
  });

  it('recuerda frecuentes y los filtra sin acentos', () => {
    let f = recordFrequent([], 'Plátanos');
    f = recordFrequent(f, 'pan');
    f = recordFrequent(f, 'pan');
    expect(f[0]).toMatchObject({ name: 'Pan', useCount: 2 });
    expect(filterFrequent(f, 'plata').map((x) => x.name)).toEqual(['Plátanos']);
  });

  it('lee el texto que copia Kesta y genera el mismo formato', () => {
    const text = '*Mercadona*\n- Plátanos (6)\n- Arroz (1)\n\n*Farmacia*\n- Crema solar (2)\nLeche sin lactosa';
    const parsed = parseKestaText(text);
    expect(parsed).toEqual([
      { title: 'Mercadona', items: [{ name: 'Plátanos', quantity: 6 }, { name: 'Arroz', quantity: 1 }] },
      { title: 'Farmacia', items: [{ name: 'Crema solar', quantity: 2 }, { name: 'Leche sin lactosa', quantity: 1 }] },
    ]);
    let l = newList('Mercadona');
    for (const it of parsed[0].items) l = addManual(l, it.name, it.quantity);
    expect(listToText(l)).toBe('*Mercadona*\n- Plátanos (6)\n- Arroz (1)');
  });
});
