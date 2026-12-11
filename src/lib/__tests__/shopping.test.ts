import { describe, expect, it } from 'vitest';
import { FOODS, OTHER_SHOPS, SHOP_SECTIONS } from '../../data/foods';
import { TEMPLATES } from '../planner';
import { shoppingList } from '../shopping';

describe('catálogo Mercadona', () => {
  it('cada alimento tiene sección conocida o va a otras tiendas', () => {
    for (const f of FOODS) if (f.shop) expect(SHOP_SECTIONS).toContain(f.shop.section);
  });
  it('las plantillas solo nombran alimentos que existen', () => {
    const ids = new Set(FOODS.map((f) => f.id));
    for (const t of TEMPLATES) for (const h of t.huecos) for (const id of h.solo_ids ?? []) expect(ids.has(id), id).toBe(true);
  });
});

describe('shoppingList', () => {
  it('agrupa por sección en orden de recorrido y calcula envases', () => {
    const list = shoppingList({ pollo_pechuga: 1200, platano: 480, whey_aislada: 210 });
    expect(list.map((s) => s.section)).toEqual(['Fruta y verdura', 'Carne', OTHER_SHOPS]);
    const pollo = list[1].rows[0];
    expect(pollo.packs).toBe(3);
    expect(list[0].rows[0].packs).toBeNull();
  });
});
