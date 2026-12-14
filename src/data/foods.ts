import raw from './alimentos.json';
import type { Food, FoodRole, Level, Moment } from '../types';
import { MEAL_MAX_BY_GROUP, MEAL_MAX_BY_ID } from '../lib/nutritionConfig';

/**
 * Base de alimentos de la especificación nutricional, adaptada al catálogo de Mercadona.
 * Valores por 100 g en crudo; `estimated` marca los que no se han contrastado con la etiqueta.
 */
interface RawFood {
  id: string;
  nombre: string;
  grupo: string;
  rol: string;
  por100g: { kcal: number; proteina_g: number; carbohidratos_g: number; grasa_g: number; fibra_g: number };
  racion_tipica_g: number;
  racion_max_g?: number;
  lactosa: { nivel: string; g_por_100g?: number };
  fructosa: { nivel: string };
  etiquetas: string[];
  alergenos: string[];
  apto_para: string[];
  momentos: string[];
  unidad?: { nombre: string; g: number };
  nota?: string;
  mercadona?: { producto: string; formato: string; envase_g: number | null; seccion: string } | null;
  valores?: 'estimado' | 'etiqueta';
  precio_eur_kg?: number;
  precio_envase_eur?: number;
}

function normalize(r: RawFood): Food {
  const typical = r.racion_tipica_g;
  const maxServing = r.racion_max_g ?? null;
  // tope realista por comida (ver nutritionConfig)
  const max = MEAL_MAX_BY_ID[r.id] ?? MEAL_MAX_BY_GROUP[r.grupo] ?? Math.round(typical * 2);
  const min = r.unidad ? r.unidad.g : Math.max(5, Math.round((typical * 0.4) / 5) * 5);
  return {
    id: r.id,
    name: r.nombre,
    group: r.grupo,
    role: r.rol as FoodRole,
    kcal: r.por100g.kcal,
    p: r.por100g.proteina_g,
    c: r.por100g.carbohidratos_g,
    f: r.por100g.grasa_g,
    fiber: r.por100g.fibra_g,
    typical,
    maxServing,
    lactoseG: r.lactosa.g_por_100g ?? 0,
    lactose: r.lactosa.nivel as Level,
    fructose: r.fructosa.nivel as Level,
    tags: r.etiquetas,
    allergens: r.alergenos,
    styles: r.apto_para,
    moments: r.momentos as Moment[],
    unit: r.unidad ? { name: r.unidad.nombre, g: r.unidad.g } : null,
    note: r.nota ?? null,
    shop: r.mercadona
      ? { product: r.mercadona.producto, format: r.mercadona.formato, packG: r.mercadona.envase_g, section: r.mercadona.seccion }
      : null,
    estimated: r.valores !== 'etiqueta',
    pricePerKg: r.precio_eur_kg ?? null,
    packPrice:
      r.precio_envase_eur ??
      (r.mercadona?.envase_g && r.precio_eur_kg ? Math.round(r.precio_eur_kg * r.mercadona.envase_g) / 1000 : null),
    min,
    max: Math.max(min, max),
  };
}

export const FOODS: Food[] = (raw.alimentos as RawFood[]).map(normalize);
export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]));

export const GROUP_LABEL: Record<string, string> = {
  carnes: 'Carnes',
  pescados: 'Pescados y marisco',
  huevos: 'Huevos',
  lacteos: 'Lácteos',
  bebidas_vegetales: 'Bebidas vegetales',
  proteina_vegetal: 'Proteína vegetal',
  legumbres: 'Legumbres',
  cereales: 'Cereales y pan',
  tuberculos: 'Tubérculos',
  verduras: 'Verduras',
  frutas: 'Frutas',
  frutos_secos: 'Frutos secos',
  grasas: 'Grasas y aceites',
  dulces: 'Dulces',
  endulzantes: 'Endulzantes',
  bebidas: 'Bebidas',
  suplementos: 'Suplementos',
};

export const GROUP_ORDER = Object.keys(GROUP_LABEL);

/** Secciones de Mercadona en el orden de un recorrido típico por la tienda. */
export const SHOP_SECTIONS = [
  'Fruta y verdura',
  'Panadería y pastelería',
  'Carne',
  'Marisco y pescado',
  'Charcutería y quesos',
  'Huevos, leche y mantequilla',
  'Postres y yogures',
  'Pizzas y platos preparados',
  'Cereales y galletas',
  'Arroz, legumbres y pasta',
  'Conservas, caldos y cremas',
  'Aceite, especias y salsas',
  'Aperitivos',
  'Azúcar, caramelos y chocolate',
  'Zumos',
  'Congelados',
];
export const OTHER_SHOPS = 'Otras tiendas';
