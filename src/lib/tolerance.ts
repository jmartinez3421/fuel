import type { Freq, Grade, Profile } from '../types';

/** Grado de lactosa derivado de las respuestas (null si no hay intolerancia). */
export function lactoseGrade(p: Profile): Grade | null {
  if (!p.hasLactoseIntolerance) return null;
  const a = p.answers;
  if (a.quesoCurado === 'mal' || a.yogur === 'mal') return 'estricta';
  if (a.vasoLeche === 'si' || a.yogur === 'bien') return 'leve';
  return 'moderada';
}

export function fructoseGrade(p: Profile): Grade | null {
  return p.hasFructoseIntolerance ? p.fructose : null;
}

/** Filtro de sorbitol: "no lo sé" → activo si hay intolerancia a la fructosa. */
export function sorbitolFilter(p: Profile): Freq {
  if (p.answers.sinAzucar === 'si') return 'si';
  if (p.answers.sinAzucar === 'nose' && p.hasFructoseIntolerance) return 'si';
  return 'no';
}

/** Filtros por etiqueta. "aveces" = permitido en ración pequeña. */
export function tagFilters(p: Profile): Record<string, Freq> {
  return {
    fructanos: p.answers.ajoCebolla,
    trigo: p.answers.trigo,
    gos: p.answers.legumbres,
    sorbitol: sorbitolFilter(p),
  };
}
