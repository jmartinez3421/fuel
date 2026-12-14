import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { FOOD_BY_ID } from '../../data/foods';
import { consume, ensureWeek, expirePantry, type Pantry } from '../planner';
import { PERISHABLE_DAYS } from '../nutritionConfig';
import { addDays, toISO } from '../dates';
import type { Profile } from '../../types';

describe('envases que caducan pronto', () => {
  it('abre envases al usar, gasta lo que sobra y tira lo caducado', () => {
    const pantry: Pantry = new Map();
    const pack = FOOD_BY_ID['espinaca'].shop!.packG!; // 300 g, 3 días
    consume(pantry, 'espinaca', 100, 10);
    expect(pantry.get('espinaca')).toEqual({ left: pack - 100, until: 10 + PERISHABLE_DAYS.espinaca - 1 });
    consume(pantry, 'espinaca', 150, 11);
    expect(pantry.get('espinaca')?.left).toBe(pack - 250);
    expirePantry(pantry, 10 + PERISHABLE_DAYS.espinaca);
    expect(pantry.has('espinaca')).toBe(false);
    // lo que no caduca pronto (pollo, arroz…) no se apunta
    consume(pantry, 'pollo_pechuga', 200, 10);
    expect(pantry.has('pollo_pechuga')).toBe(false);
  });

  it('en la semana se tira poco de lo perecedero (menos de una cuarta parte de lo que se compra)', () => {
    const p: Profile = {
      ...defaultProfile(),
      age: 30,
      heightCm: 180,
      weightKg: 80,
      goal: 'ganar',
      sessions: [['tarde'], ['tarde'], [], ['tarde'], ['tarde'], [], []],
      hasLactoseIntolerance: true,
      hasFructoseIntolerance: true,
    };
    let waste = 0;
    let bought = 0;
    for (let w = 0; w < 8; w++) {
      const { plans } = ensureWeek(p, {});
      const open: Record<string, { left: number; until: number }> = {};
      for (let i = 0; i < 7; i++) {
        for (const [id, o] of Object.entries(open))
          if (o.until < i) {
            waste += o.left;
            delete open[id];
          }
        for (const m of plans[toISO(addDays(new Date(), i))].meals)
          for (const it of m.items) {
            const shelf = PERISHABLE_DAYS[it.foodId];
            const pack = FOOD_BY_ID[it.foodId].shop?.packG;
            if (!shelf || !pack) continue;
            const o = open[it.foodId] ?? { left: 0, until: i };
            o.left -= it.grams;
            while (o.left < 0) {
              o.left += pack;
              o.until = i + shelf - 1;
              bought += pack;
            }
            open[it.foodId] = o;
          }
      }
    }
    expect(waste / bought).toBeLessThan(0.25);
  });
});
