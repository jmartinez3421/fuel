import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { suggestAdjustment, trendAt, weightTrend } from '../checkin';
import type { CheckIn, Profile } from '../../types';

const ci = (date: string, weightKg: number): CheckIn => ({
  date,
  weightKg,
  adherence: 'mayoria',
  energy: 3,
  hunger: 3,
  badFoods: [],
  kcalChange: 0,
});

describe('tendencia de peso', () => {
  it('sin una semana de datos, la tendencia es el propio pesaje', () => {
    const t = trendAt([{ date: '2026-12-01', weightKg: 80 }], 0);
    expect(t.trend).toBe(80);
    expect(t.weeklyKg).toBeNull();
  });

  it('una bajada constante de 0,5 kg/semana sale igual aunque un pesaje tenga agua de más', () => {
    const pts = [
      { date: '2026-11-03', weightKg: 82 },
      { date: '2026-11-10', weightKg: 81.5 },
      { date: '2026-11-17', weightKg: 81.6 }, // +0,6 kg de agua
      { date: '2026-11-24', weightKg: 80.5 },
      { date: '2026-12-01', weightKg: 80 },
    ];
    const last = weightTrend(pts).at(-1)!;
    expect(last.weeklyKg!).toBeCloseTo(-0.5, 1);
    expect(Math.abs(last.trend - 80)).toBeLessThan(0.3);
  });

  it('la revisión usa la tendencia: al ritmo previsto no cambia las calorías', () => {
    const p: Profile = { ...defaultProfile(), weightKg: 80, goal: 'perder', pace: 'normal', createdAt: '2026-11-10T08:00:00Z' };
    // ~0,6 %/semana de bajada (objetivo 0,75 % ± 0,25) con un pesaje ruidoso
    const history = [ci('2026-11-10', 80), ci('2026-11-17', 79.7), ci('2026-11-24', 78.8)];
    const s = suggestAdjustment(p, history, { date: '2026-12-01', weightKg: 78.3, adherence: 'mayoria', energy: 3, hunger: 3, badFoods: [] });
    expect(s.reasons[0]).toMatch(/tendencia.*ritmo previsto/);
    expect(s.kcalChange).toBe(0);
  });
});
