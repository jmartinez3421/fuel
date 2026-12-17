import { FOOD_BY_ID } from '../data/foods';
import type { Meal, PlanItem, Profile } from '../types';

/**
 * Receta con pasos a partir de los alimentos y gramos reales de una comida
 * (incluidas las ediciones del usuario). No añade ingredientes que cuenten:
 * solo sal, pimienta, especias secas y agua. Así los macros de la comida no
 * cambian y no se cuela nada no apto (lactosa, fructosa, fructanos…).
 */

export type Method =
  | 'salteado'
  | 'pasta'
  | 'plancha'
  | 'horno'
  | 'ensalada'
  | 'guiso'
  | 'tortilla'
  | 'porridge'
  | 'tostadas'
  | 'bocadillo'
  | 'huevos_pan'
  | 'bowl'
  | 'tortitas'
  | 'batido'
  | 'paella'
  | 'wok'
  | 'wrap'
  | 'poke'
  | 'montaje';

export interface RecipeIngredient {
  foodId: string;
  name: string;
  qty: string;
}

export interface Recipe {
  method: Method;
  title: string;
  minutes: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  tips: string[];
}

/* ---------------- Clasificación de alimentos ---------------- */

const COOK_PROTEIN = new Set([
  'pollo_pechuga', 'solomillo_pollo', 'pollo_contramuslo', 'pavo_pechuga', 'ternera_magra', 'cerdo_lomo', 'solomillo_cerdo', 'conejo', 'vacuno_picado',
  'salmon', 'merluza', 'bacalao', 'lubina', 'dorada', 'emperador', 'gambas', 'sepia', 'calamar', 'tofu_firme', 'tempeh', 'soja_texturizada',
]);
const READY_PROTEIN = new Set([
  'atun_lata_natural', 'atun_lata_aceite', 'caballa_aceite', 'sardinas_aceite', 'salmon_ahumado', 'langostino_cocido', 'mejillon',
  'jamon_serrano', 'jamon_cocido', 'lomo_embuchado', 'pavo_lonchas', 'pollo_lonchas',
]);
/** proteína ya cocinada que se calienta al final (no se come fría) */
const WARM_UP = new Set(['langostino_cocido', 'mejillon']);
/** proteína que se cocina como carne picada (deshecha en la sartén) */
const MINCE = new Set(['vacuno_picado', 'soja_texturizada']);
const LEGUMES = new Set(['lentejas_cocidas', 'garbanzos_cocidos', 'alubia_blanca_cocida', 'alubia_roja_cocida']);
const EGGS = new Set(['huevo', 'claras_huevo']);
const GRAINS = new Set(['arroz_blanco', 'arroz_basmati', 'arroz_integral', 'quinoa', 'cuscus']);
const NOODLES = new Set(['fideos_arroz']);
const PASTA = new Set(['pasta_trigo', 'pasta_integral', 'pasta_sin_gluten', 'noquis']);
const WRAPS = new Set(['tortilla_trigo']);
const TUBERS = new Set(['patata', 'patata_microondas', 'boniato']);
const BREAD = new Set(['pan_trigo', 'pan_masa_madre_espelta']);
const CRACKERS = new Set(['tortitas_arroz', 'tortitas_maiz']);
const LIQUIDS = new Set(['leche_sin_lactosa', 'leche_entera_sin_lactosa', 'leche_entera', 'bebida_almendra', 'bebida_soja_proteina', 'bebida_avena', 'kefir']);
const SPOONABLE = new Set(['yogur_sin_lactosa', 'yogur_natural', 'yogur_griego', 'skyr', 'queso_batido_0', 'postre_proteinas', 'requeson']);
const POWDER = new Set(['whey_aislada']);
const READY_SHAKE = new Set(['batido_proteina_sin_lactosa']);
const OIL = new Set(['aceite_oliva']);
const BUTTER = new Set(['mantequilla', 'mantequilla_sin_lactosa']);
const CHEESE = new Set([
  'parmesano', 'queso_curado', 'queso_semicurado_sin_lactosa', 'mozzarella', 'queso_fresco', 'queso_burgos_sin_lactosa', 'queso_lonchas_sin_lactosa', 'queso_emmental',
]);
const SPREADS = new Set(['crema_cacahuete']);
const NUTS = new Set(['nueces', 'almendras', 'avellanas', 'cacahuetes', 'anacardos', 'pistachos', 'semillas_chia', 'pipas_calabaza']);
const CHOCOLATE = new Set(['chocolate_negro_85', 'chocolate_negro_72']);
/** salsa: no se corta ni se saltea, se añade y se deja reducir */
const SAUCE = new Set(['tomate_triturado']);
const SWEET = new Set(['miel', 'sirope_arce', 'azucar']);

/** verduras que se comen crudas en una guarnición fresca */
const RAW_VEG = new Set(['lechuga', 'canonigos', 'pepino', 'rucula', 'endivia', 'remolacha']);
/** verduras que van mejor al vapor o cocidas que a la plancha */
const STEAM_VEG = new Set(['brocoli', 'judia_verde', 'zanahoria', 'calabaza', 'alcachofa', 'coliflor', 'guisantes', 'acelga']);
/** hojas que se ablandan en 1–2 min */
const LEAFY = new Set(['espinaca', 'espinaca_congelada', 'kale', 'acelga', 'rucula']);

/** verdura (el edamame se cocina como una verdura más) */
const isVeg = (id: string) => FOOD_BY_ID[id]?.group === 'verduras' || id === 'edamame';
const isFruit = (id: string) => FOOD_BY_ID[id]?.group === 'frutas' && id !== 'aguacate';

/** Nombre corto para usar dentro de una frase. */
const SHORT: Record<string, string> = {
  pollo_pechuga: 'pollo',
  pollo_contramuslo: 'contramuslo de pollo',
  gambas: 'gambas',
  merluza: 'merluza',
  bacalao: 'bacalao',
  pavo_pechuga: 'pavo',
  ternera_magra: 'ternera',
  cerdo_lomo: 'lomo de cerdo',
  vacuno_picado: 'carne picada',
  salmon: 'salmón',
  atun_lata_natural: 'atún',
  caballa_aceite: 'caballa',
  tofu_firme: 'tofu',
  arroz_blanco: 'arroz',
  pasta_trigo: 'macarrones',
  pasta_sin_gluten: 'pasta sin gluten',
  patata_microondas: 'patatas baby',
  pan_trigo: 'pan',
  pan_masa_madre_espelta: 'pan de masa madre',
  aceite_oliva: 'aceite',
  whey_aislada: 'proteína whey',
  batido_proteina_sin_lactosa: 'batido +Proteínas',
  queso_semicurado_sin_lactosa: 'queso semicurado',
  queso_burgos_sin_lactosa: 'queso de Burgos',
  queso_lonchas_sin_lactosa: 'queso en lonchas',
  parmesano: 'Grana Padano',
  yogur_sin_lactosa: 'yogur sin lactosa',
  queso_batido_0: 'queso batido',
  postre_proteinas: 'postre +Proteínas',
  leche_sin_lactosa: 'leche sin lactosa',
  leche_entera_sin_lactosa: 'leche sin lactosa',
  bebida_almendra: 'bebida de almendras',
  bebida_soja_proteina: 'bebida de soja',
  crema_cacahuete: 'crema de cacahuete',
  espinaca_congelada: 'espinacas',
  lentejas_cocidas: 'lentejas',
  garbanzos_cocidos: 'garbanzos',
  claras_huevo: 'claras',
  pavo_lonchas: 'pavo en lonchas',
  pollo_lonchas: 'pollo en lonchas',
  melon_cantalupo: 'melón',
  tortitas_arroz: 'tortitas de arroz',
  tortitas_maiz: 'tortitas de maíz',
  solomillo_pollo: 'solomillo de pollo',
  solomillo_cerdo: 'solomillo de cerdo',
  conejo: 'conejo',
  jamon_cocido: 'jamón cocido',
  lomo_embuchado: 'lomo embuchado',
  lubina: 'lubina',
  dorada: 'dorada',
  sepia: 'sepia',
  calamar: 'calamar',
  mejillon: 'mejillones',
  langostino_cocido: 'langostinos',
  sardinas_aceite: 'sardinas',
  atun_lata_aceite: 'atún en aceite',
  edamame: 'edamame',
  alubia_blanca_cocida: 'alubias blancas',
  alubia_roja_cocida: 'alubias rojas',
  bebida_avena: 'bebida de avena',
  noquis: 'ñoquis',
  pasta_integral: 'macarrones integrales',
  cacahuetes: 'cacahuetes',
  avellanas: 'avellanas',
  pistachos: 'pistachos',
  pipas_calabaza: 'pipas de calabaza',
  aceitunas: 'aceitunas',
  chocolate_negro_72: 'chocolate negro',
  chocolate_negro_85: 'chocolate negro',
  remolacha: 'remolacha',
  tortilla_trigo: 'tortilla',
};

export const shortName = (id: string) => SHORT[id] ?? (FOOD_BY_ID[id]?.name ?? id).toLowerCase();

const isMl = (id: string) => LIQUIDS.has(id) || id.startsWith('zumo') || READY_SHAKE.has(id);

/** "150 g de arroz", "2 huevos", "250 ml de leche sin lactosa" */
export function qtyOf(item: PlanItem): string {
  const { foodId: id, grams } = item;
  if (id === 'huevo') {
    const n = Math.round(grams / 50);
    return n === 1 ? '1 huevo' : `${n} huevos`;
  }
  return `${grams} ${isMl(id) ? 'ml' : 'g'} de ${shortName(id)}`;
}

/** Cantidad para la lista de ingredientes (sin el nombre). */
function qtyShort(item: PlanItem): string {
  const f = FOOD_BY_ID[item.foodId];
  if (f?.unit) {
    const n = Math.round((item.grams / f.unit.g) * 10) / 10;
    return `${String(n).replace('.', ',')} ${f.unit.name}${n === 1 ? '' : f.unit.name.endsWith('r') ? 'es' : 's'} · ${item.grams} g`;
  }
  if (OIL.has(item.foodId) || BUTTER.has(item.foodId)) return `${item.grams} g · ${spoons(item.grams)}`;
  return `${item.grams} ${isMl(item.foodId) ? 'ml' : 'g'}`;
}

/** 1 cucharada sopera de aceite ≈ 10 g */
function spoons(g: number): string {
  const n = Math.round(g / 5) / 2;
  if (n <= 0.5) return '½ cucharada';
  const txt = Number.isInteger(n) ? `${n}` : `${Math.floor(n) || ''}½`;
  return `${txt} cucharada${n > 1 ? 's' : ''}`;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------- Tiempos por alimento ---------------- */

const GRAIN_MIN: Record<string, number> = { arroz_blanco: 18, arroz_basmati: 12, arroz_integral: 35, quinoa: 15, cuscus: 5 };
const PASTA_MIN: Record<string, string> = { pasta_trigo: '10–11', pasta_integral: '11–12', pasta_sin_gluten: '8–9' };

/** Plancha: minutos por cada lado */
const GRILL: Record<string, string> = {
  pollo_pechuga: '4–5', pollo_contramuslo: '6–7', pavo_pechuga: '3–4', ternera_magra: '1–2', cerdo_lomo: '3',
  salmon: '4 min por la piel y 2–3 por el otro', merluza: '3', bacalao: '4', gambas: '1', tofu_firme: '3–4', tempeh: '3–4',
  vacuno_picado: '3–4',
  solomillo_pollo: '3–4', solomillo_cerdo: '3', conejo: '6–7', lubina: '3 min por la piel y 1–2 por el otro',
  dorada: '3 min por la piel y 1–2 por el otro', emperador: '2–3', sepia: '3', calamar: '2', soja_texturizada: '3–4',
};
const grillTime = (id: string) => {
  const t = GRILL[id] ?? '3–4';
  return t.includes('min') ? t : `${t} min por lado`;
};
/** Salteado en tiras o dados: minutos totales */
const SAUTE: Record<string, number> = {
  pollo_pechuga: 6, pollo_contramuslo: 8, pavo_pechuga: 5, ternera_magra: 3, cerdo_lomo: 5, vacuno_picado: 7,
  salmon: 4, merluza: 4, bacalao: 4, gambas: 3, tofu_firme: 7, tempeh: 5,
  solomillo_pollo: 5, solomillo_cerdo: 5, conejo: 12, lubina: 4, dorada: 4, emperador: 4, sepia: 5, calamar: 4, soja_texturizada: 6,
};
/** Horno a 200 °C: minutos */
const OVEN: Record<string, number> = {
  pollo_pechuga: 20, pollo_contramuslo: 30, pavo_pechuga: 20, cerdo_lomo: 22, ternera_magra: 12, vacuno_picado: 15,
  salmon: 14, merluza: 12, bacalao: 14, gambas: 7, tofu_firme: 20, tempeh: 15,
  solomillo_pollo: 15, solomillo_cerdo: 20, conejo: 30, lubina: 12, dorada: 15, emperador: 12,
};
const STEAM_MIN: Record<string, number> = {
  brocoli: 5, judia_verde: 8, zanahoria: 8, calabaza: 10, alcachofa: 15, coliflor: 8, guisantes: 5, acelga: 6, edamame: 4,
};

const CUT: Record<string, string> = {
  pollo_pechuga: 'en tiras', pollo_contramuslo: 'en trozos', pavo_pechuga: 'en tiras', ternera_magra: 'en tiras finas',
  cerdo_lomo: 'en tiras', salmon: 'en dados', merluza: 'en trozos grandes', bacalao: 'en trozos grandes',
  tofu_firme: 'en dados (sécalo antes con papel)', tempeh: 'en dados', gambas: '',
  solomillo_pollo: 'en trozos', solomillo_cerdo: 'en medallones', conejo: '', lubina: 'en trozos', dorada: 'en trozos',
  emperador: 'en dados', sepia: 'en tiras', calamar: '',
};
/** "Corta 150 g de pollo en tiras" o, si no hace falta cortar, "Salpimienta 200 g de gambas" */
const cutPhrase = (it: PlanItem) => {
  if (it.foodId === 'soja_texturizada') return `Hidrata ${qtyOf(it)} 10 min en agua caliente, escúrrela apretando bien y salpimiéntala`;
  const c = CUT[it.foodId];
  return c === '' ? `Salpimienta ${qtyOf(it)}` : `Corta ${qtyOf(it)} ${c ?? 'en trozos'} y salpimienta`;
};
const hydrateSoy = (it: PlanItem) => `Hidrata ${qtyOf(it)} 10 min en agua caliente y escúrrela apretando bien.`;

/* ---------------- Elegir método ---------------- */

const TEMPLATE_METHOD: Record<string, Method> = {
  salteado_arroz: 'salteado',
  pasta: 'pasta',
  plancha_guarnicion: 'plancha',
  horno: 'horno',
  ensalada: 'ensalada',
  guiso_legumbres: 'guiso',
  tortilla: 'tortilla',
  porridge: 'porridge',
  tostadas: 'tostadas',
  huevos_pan: 'huevos_pan',
  bowl_yogur_fruta: 'bowl',
  tortitas_crema: 'tortitas',
  bocadillo: 'bocadillo',
  batido: 'batido',
  paella: 'paella',
  wok_fideos: 'wok',
  fajitas: 'wrap',
  wrap: 'wrap',
  cuscus: 'salteado',
  poke: 'poke',
  chili: 'guiso',
  // plantillas antiguas
  desayuno_avena: 'porridge',
  desayuno_salado: 'tostadas',
  bowl_yogur: 'bowl',
  plato_sarten: 'salteado',
  plato_horno: 'horno',
  ensalada_completa: 'ensalada',
  snack_rapido: 'montaje',
};

const has = (ids: string[], set: Set<string>) => ids.some((id) => set.has(id));

/** ¿Sigue teniendo la comida lo que define al plato? (si se ha editado mucho, se infiere otro) */
function fits(m: Method, ids: string[]): boolean {
  switch (m) {
    case 'salteado': return has(ids, GRAINS);
    case 'pasta': return has(ids, PASTA);
    case 'plancha': return has(ids, COOK_PROTEIN);
    case 'horno': return has(ids, TUBERS) || has(ids, COOK_PROTEIN);
    case 'ensalada': return ids.some((id) => isVeg(id));
    case 'guiso': return has(ids, LEGUMES);
    case 'tortilla': return ids.includes('huevo') || ids.includes('claras_huevo');
    case 'porridge': return ids.includes('avena');
    case 'tostadas':
    case 'bocadillo': return has(ids, BREAD);
    case 'huevos_pan': return has(ids, EGGS);
    case 'bowl': return has(ids, SPOONABLE);
    case 'tortitas': return has(ids, CRACKERS);
    case 'batido': return has(ids, POWDER) || has(ids, READY_SHAKE);
    case 'paella': return has(ids, GRAINS);
    case 'wok': return has(ids, NOODLES);
    case 'wrap': return has(ids, WRAPS);
    case 'poke': return has(ids, GRAINS);
    case 'montaje': return true;
  }
}

export function inferMethod(meal: Meal): Method {
  const ids = meal.items.map((i) => i.foodId);
  const fromTpl = meal.templateId ? TEMPLATE_METHOD[meal.templateId] : undefined;
  if (fromTpl && fits(fromTpl, ids)) return fromTpl;
  const breakfast = meal.slot === 'desayuno' || meal.slot === 'media_manana' || meal.slot === 'merienda';
  if (has(ids, PASTA)) return 'pasta';
  if (has(ids, NOODLES)) return 'wok';
  if (has(ids, WRAPS)) return 'wrap';
  if (has(ids, LEGUMES) && ids.some((id) => isVeg(id) && !RAW_VEG.has(id))) return 'guiso';
  if (has(ids, GRAINS) && has(ids, COOK_PROTEIN)) return 'salteado';
  if (has(ids, COOK_PROTEIN)) return 'plancha';
  if (ids.includes('avena') && has(ids, LIQUIDS)) return 'porridge';
  if (has(ids, EGGS) && has(ids, TUBERS)) return 'tortilla';
  if (has(ids, BREAD)) return has(ids, EGGS) && breakfast ? 'huevos_pan' : breakfast ? 'tostadas' : 'bocadillo';
  if (has(ids, EGGS)) return 'tortilla';
  if (has(ids, POWDER)) return 'batido';
  if (has(ids, SPOONABLE)) return 'bowl';
  if (has(ids, CRACKERS)) return 'tortitas';
  if (ids.filter(isVeg).length >= 1 && (has(ids, LEGUMES) || has(ids, READY_PROTEIN) || has(ids, GRAINS))) return 'ensalada';
  return 'montaje';
}

/* ---------------- Constructor de pasos ---------------- */

const OIL_TOKEN = '§aceite§';

class Builder {
  steps: string[] = [];
  used = new Set<number>();
  minutes = 0;
  /** se ha cocido un hidrato aparte (arroz, pasta, patata…) */
  carbCooked = false;
  items: PlanItem[];
  constructor(items: PlanItem[]) {
    this.items = items;
  }

  take(pred: (id: string) => boolean): PlanItem[] {
    const out: PlanItem[] = [];
    this.items.forEach((it, i) => {
      if (!this.used.has(i) && pred(it.foodId)) {
        this.used.add(i);
        out.push(it);
      }
    });
    return out;
  }
  peek(pred: (id: string) => boolean): PlanItem[] {
    return this.items.filter((it, i) => !this.used.has(i) && pred(it.foodId));
  }
  step(s: string | false | null | undefined) {
    if (s) this.steps.push(s);
  }
  time(min: number) {
    this.minutes = Math.max(this.minutes, min);
  }
}

const names = (xs: PlanItem[]) => list(xs.map((x) => shortName(x.foodId)));
const qtys = (xs: PlanItem[]) => list(xs.map(qtyOf));

/** Pasos para el hidrato que se cuece aparte (arroz, quinoa, pasta, patata, boniato). */
function carbSteps(b: Builder, method: Method) {
  for (const it of b.take((id) => GRAINS.has(id))) {
    b.carbCooked = true;
    const min = GRAIN_MIN[it.foodId] ?? 18;
    b.time(min + 5);
    if (it.foodId === 'quinoa')
      b.step(`Lava ${qtyOf(it)} bajo el grifo y cuécela en el doble de agua con sal, tapada y a fuego bajo, unos ${min} min. Déjala reposar tapada.`);
    else if (it.foodId === 'cuscus')
      b.step(`Hierve ${Math.round((it.grams * 1.2) / 10) * 10} ml de agua con sal, apaga el fuego, echa ${qtyOf(it)}, tapa y deja 5 min. Suéltalo con un tenedor.`);
    else
      b.step(
        `Cuece ${qtyOf(it)} en abundante agua con sal ${it.foodId === 'arroz_integral' ? 'unos 35 min' : `${min} min`} y escúrrelo.${method === 'salteado' ? ' Si lo haces el día antes, mejor: suelto queda más rico al saltearlo.' : ''}`,
      );
  }
  for (const it of b.take((id) => PASTA.has(id))) {
    b.carbCooked = true;
    b.time(15);
    if (it.foodId === 'noquis')
      b.step(`Cuece ${qtyOf(it)} en agua hirviendo con sal hasta que suban a la superficie (2–3 min). Guarda medio vaso del agua y escúrrelos.`);
    else
      b.step(`Pon a hervir agua con sal (1 l por cada 100 g) y cuece ${qtyOf(it)} ${PASTA_MIN[it.foodId]} min, o lo que diga el paquete. Guarda medio vaso del agua de cocción y escúrrela.`);
  }
  for (const it of b.take((id) => NOODLES.has(id))) {
    b.carbCooked = true;
    b.time(15);
    b.step(`Pon ${qtyOf(it)} en un bol, cúbrelos con agua hirviendo y déjalos 5–8 min (mira el paquete), hasta que estén tiernos. Escúrrelos y pásalos por agua fría para que no se peguen.`);
  }
  for (const it of b.peek((id) => TUBERS.has(id))) {
    if (method === 'horno' || method === 'tortilla' || method === 'guiso') continue;
    b.take((id) => id === it.foodId);
    b.carbCooked = true;
    if (it.foodId === 'patata_microondas') {
      b.time(10);
      b.step(`Haz ${qtyOf(it)} en el microondas en su bolsa (unos 8 min, mira el envase).`);
    } else if (it.foodId === 'boniato') {
      b.time(15);
      b.step(`Pela ${qtyOf(it)}, córtalo en dados y cuécelo en agua con sal 12–15 min (o 8 min en el microondas, tapado y con un chorrito de agua).`);
    } else {
      b.time(20);
      b.step(`Pela ${qtyOf(it)}, córtala en dados y cuécela en agua con sal 15 min hasta que se pinche fácil (o 7–8 min en el microondas, tapada y con un chorrito de agua).`);
    }
  }
}

/** Huevos cocidos (para ensalada, guiso o plancha) */
function boiledEggs(b: Builder) {
  const eggs = b.take((id) => id === 'huevo');
  if (!eggs.length) return null;
  b.time(12);
  b.step(`Cuece ${qtyOf(eggs[0])} 10 min desde que hierva el agua, enfríalos en agua fría y pélalos.`);
  return eggs;
}

function grill(b: Builder, prots: PlanItem[]) {
  for (const it of prots) {
    b.time(12);
    b.step(
      it.foodId === 'vacuno_picado'
        ? `Forma 1 o 2 hamburguesas con ${qtyOf(it)} y hazlas a la plancha con ${OIL_TOKEN}, ${grillTime('vacuno_picado')}.`
        : it.foodId === 'soja_texturizada'
          ? `${hydrateSoy(it)} Dórala en la sartén con ${OIL_TOKEN}, sal y pimentón, 5–6 min.`
          : `Seca ${qtyOf(it)} con papel, salpimienta y hazlo a la plancha bien caliente con ${OIL_TOKEN}: ${grillTime(it.foodId)}. Déjalo reposar 1–2 min antes de cortarlo.`,
    );
  }
}

/** Tomate triturado: se añade al sofrito y se deja reducir. */
function sauceStep(b: Builder) {
  const sauce = b.take((id) => SAUCE.has(id));
  if (sauce.length) b.step(`Añade ${qtys(sauce)} con sal y una pizca de orégano y deja que reduzca 5–6 min a fuego medio.`);
}

function vegByStyle(b: Builder, style: 'saute' | 'side') {
  const veg = b.take((id) => isVeg(id) && !SAUCE.has(id));
  if (!veg.length) {
    if (style === 'saute') sauceStep(b);
    return;
  }
  if (style === 'saute') {
    const slow = veg.filter((v) => (STEAM_VEG.has(v.foodId) && !LEAFY.has(v.foodId)) || v.foodId === 'cebolla' || v.foodId === 'puerro');
    const fast = veg.filter((v) => !slow.includes(v));
    const leafy = fast.filter((v) => LEAFY.has(v.foodId) || RAW_VEG.has(v.foodId));
    const mid = fast.filter((v) => !leafy.includes(v));
    b.step(`Lava y corta en trozos pequeños ${qtys(veg)}.`);
    if (slow.length) b.step(`Saltea ${names(slow)} con ${OIL_TOKEN} a fuego medio 5–6 min.`);
    if (mid.length)
      b.step(slow.length ? `Añade ${names(mid)} y sigue 4–5 min, que quede al dente.` : `Saltea ${names(mid)} con ${OIL_TOKEN} 4–5 min, que quede al dente.`);
    sauceStep(b);
    if (leafy.length) b.step(`Incorpora ${names(leafy)} al final y deja 1–2 min hasta que ${leafy.length > 1 ? 'se ablanden' : 'se ablande'}.`);
    return;
  }
  const raw = veg.filter((v) => RAW_VEG.has(v.foodId) || v.foodId === 'tomate' || v.foodId === 'tomate_cherry');
  const steam = veg.filter((v) => STEAM_VEG.has(v.foodId));
  const pan = veg.filter((v) => !raw.includes(v) && !steam.includes(v));
  if (steam.length) {
    const m = Math.max(...steam.map((v) => STEAM_MIN[v.foodId] ?? 6));
    b.time(m + 5);
    b.step(`Cuece al vapor ${qtys(steam)} unos ${m} min (o en el microondas, tapado y con un chorrito de agua). Sal y listo.`);
  }
  if (pan.length) {
    const spin = pan.filter((v) => LEAFY.has(v.foodId));
    const rest = pan.filter((v) => !spin.includes(v));
    if (rest.length) b.step(`Corta ${qtys(rest)} en láminas o tiras y hazlo a la plancha con ${OIL_TOKEN} 4–5 min, con un poco de sal.`);
    if (spin.length) b.step(`Saltea ${qtys(spin)} con ${OIL_TOKEN} 2–3 min.`);
  }
  if (raw.length) b.step(`Lava y corta ${qtys(raw)} y alíñalo con sal${b.peek((id) => OIL.has(id)).length ? ` y ${OIL_TOKEN}` : ''} como ensalada de acompañamiento.`);
}

/** Lo que sobra (pan, fruta de postre, un yogur…) acaba como acompañamiento. */
function leftovers(b: Builder) {
  const fruit = b.take((id) => isFruit(id) || NUTS.has(id) || CHOCOLATE.has(id));
  const bread = b.take((id) => BREAD.has(id) || CRACKERS.has(id));
  const fat = b.take((id) => OIL.has(id));
  const rest = b.take(() => true);
  if (fat.length && b.steps.every((s) => !s.includes(OIL_TOKEN))) b.step(`Riega el plato con ${OIL_TOKEN} en crudo.`);
  if (bread.length) b.step(`Acompaña con ${qtys(bread)}.`);
  if (rest.length) b.step(`Acompaña con ${qtys(rest)}.`);
  if (fruit.length) b.step(`De postre, ${qtys(fruit)}.`);
}

function savoryMain(b: Builder, method: Method) {
  const prots = () => b.take((id) => COOK_PROTEIN.has(id));
  // Mercadona vende el edamame en vaina: primero se cuece y se desgrana
  const eda = b.peek((id) => id === 'edamame');
  if (eda.length) b.step(`Cuece las vainas de edamame 4–5 min en agua hirviendo con sal y desgránalas: necesitas ${eda[0].grams} g de habitas.`);
  switch (method) {
    case 'salteado': {
      carbSteps(b, method);
      for (const it of prots()) {
        b.time((SAUTE[it.foodId] ?? 6) + 15);
        b.step(`${cutPhrase(it)}; saltéalo a fuego fuerte con ${OIL_TOKEN} ${SAUTE[it.foodId] ?? 6} min, hasta que se dore. Sácalo y resérvalo.`);
      }
      vegByStyle(b, 'saute');
      const eggs = b.take((id) => EGGS.has(id));
      if (eggs.length) b.step(`Haz un hueco en la sartén, echa ${qtys(eggs)} batido y remueve hasta que cuaje.`);
      const legumes = b.take((id) => LEGUMES.has(id));
      if (legumes.length) b.step(`Añade ${qtys(legumes)}, escurridos y aclarados, y saltea 2 min.`);
      const warm = b.take((id) => WARM_UP.has(id));
      if (warm.length) b.step(`Añade ${qtys(warm)} solo para que se calienten, 1–2 min.`);
      b.step('Vuelve a echar todo a la sartén con el hidrato, saltea 1–2 min a fuego fuerte para que se mezcle y sirve.');
      break;
    }
    case 'pasta': {
      carbSteps(b, method);
      for (const it of prots()) {
        b.time((SAUTE[it.foodId] ?? 6) + 15);
        b.step(
          it.foodId === 'vacuno_picado'
            ? `Dora ${qtyOf(it)} en una sartén con ${OIL_TOKEN} 6–7 min, deshaciéndola con la cuchara.`
            : it.foodId === 'soja_texturizada'
              ? `${hydrateSoy(it)} Dórala en una sartén con ${OIL_TOKEN} 5–6 min, como si fuera carne picada.`
              : `${cutPhrase(it)}; dóralo en una sartén con ${OIL_TOKEN} ${SAUTE[it.foodId] ?? 6} min.`,
        );
      }
      vegByStyle(b, 'saute');
      const warm = b.take((id) => WARM_UP.has(id));
      if (warm.length) b.step(`Añade ${qtys(warm)} y deja 1–2 min, solo para que se calienten.`);
      const tuna = b.take((id) => READY_PROTEIN.has(id));
      b.step(`Echa la pasta a la sartén${tuna.length ? ` con ${qtys(tuna)} escurrido` : ''}, añade un chorrito del agua de cocción y mezcla 1 min a fuego fuerte para que ligue.`);
      const cheese = b.take((id) => CHEESE.has(id));
      if (cheese.length) b.step(`Sirve con ${qtys(cheese)} ${cheese.some((c) => c.foodId === 'mozzarella') ? 'en trocitos' : 'rallado'} por encima.`);
      break;
    }
    case 'plancha': {
      carbSteps(b, method);
      boiledEggs(b);
      vegByStyle(b, 'side');
      grill(b, prots());
      b.step('Emplata la proteína con la guarnición y el hidrato.');
      break;
    }
    case 'horno': {
      b.time(45);
      b.step('Precalienta el horno a 200 °C.');
      const tubers = b.take((id) => TUBERS.has(id));
      const ovenVeg = b.take((id) => isVeg(id) && !RAW_VEG.has(id) && !id.startsWith('espinaca'));
      if (tubers.length)
        b.step(`Corta ${qtys(tubers)} en rodajas de medio dedo, ponlas en la bandeja con ${OIL_TOKEN} y sal, y hornéalas 20 min.`);
      if (ovenVeg.length)
        b.step(`Corta ${qtys(ovenVeg)} en trozos medianos y añádelos a la bandeja${tubers.length ? ' (remueve las patatas)' : ` con ${OIL_TOKEN}`}.`);
      const ps = prots();
      for (const it of ps)
        b.step(`Coloca encima ${qtyOf(it)} salpimentado, con orégano o tomillo si te gusta, y hornea todo ${OVEN[it.foodId] ?? 20} min más.`);
      if (!ps.length && (tubers.length || ovenVeg.length)) b.step('Hornea 20 min más, hasta que esté dorado.');
      carbSteps(b, method);
      vegByStyle(b, 'side');
      break;
    }
    case 'guiso': {
      // chili: alubias rojas o picada; el arroz va aparte
      const chili = b.peek((id) => MINCE.has(id) || id === 'alubia_roja_cocida').length > 0;
      if (chili) carbSteps(b, method);
      const veg = b.take((id) => isVeg(id) && !SAUCE.has(id));
      const sauce = b.take((id) => SAUCE.has(id));
      const legumes = b.take((id) => LEGUMES.has(id));
      const tubers = b.take((id) => TUBERS.has(id));
      const grains = b.take((id) => GRAINS.has(id));
      const eggs = boiledEggs(b);
      const ps = prots();
      // la sepia y el calamar se guisan como la carne: necesitan más tiempo
      const fish = ps.filter((p) => FOOD_BY_ID[p.foodId]?.group === 'pescados' && p.foodId !== 'sepia' && p.foodId !== 'calamar');
      const meat = ps.filter((p) => !fish.includes(p));
      b.time(35);
      if (veg.length) b.step(`Pica ${qtys(veg)} y pocha la verdura en una olla con ${OIL_TOKEN} a fuego medio 8 min. Añade una pizca de pimentón dulce${chili ? ' y otra de comino' : ''}.`);
      for (const m of meat) {
        if (m.foodId === 'soja_texturizada') b.step(`${hydrateSoy(m)} Añádela a la olla y rehógala 3–4 min.`);
        else if (m.foodId === 'vacuno_picado') b.step(`Añade ${qtyOf(m)} y dórala 5–6 min, deshaciéndola con la cuchara.`);
        else b.step(`Añade ${qtyOf(m)} en dados, salpimentado, y dóralo 4–5 min.`);
      }
      if (sauce.length) b.step(`Incorpora ${qtys(sauce)} y deja que reduzca 5 min.`);
      if (tubers.length || grains.length)
        b.step(`Incorpora ${qtys([...tubers, ...grains])}${tubers.length ? ' (la patata, cascada en trozos)' : ''}, cubre con agua y cuece 15–18 min a fuego medio.`);
      b.step(`Escurre y aclara ${qtys(legumes)} y añádelos ${tubers.length || grains.length ? 'los últimos 5 min' : `con un vaso de agua; cuece 10 min`}. Ajusta de sal.`);
      if (fish.length) b.step(`Añade ${qtys(fish)} en trozos los últimos 4–5 min, sin remover mucho para que no se deshaga.`);
      if (eggs) b.step('Sirve con los huevos cocidos en cuartos por encima.');
      if (chili && b.carbCooked) b.step('Sirve el chili con el arroz al lado.');
      break;
    }
    case 'ensalada':
    case 'poke': {
      carbSteps(b, method);
      const eggs = boiledEggs(b);
      const ps = prots();
      const cookVeg = b.take((id) => isVeg(id) && !RAW_VEG.has(id) && !SAUCE.has(id) && !['tomate', 'tomate_cherry', 'zanahoria', 'espinaca', 'kale', 'edamame'].includes(id));
      if (cookVeg.length) b.step(`Haz ${qtys(cookVeg)} a la plancha o al vapor y déjalo templar.`);
      for (const it of ps) {
        b.time(15);
        b.step(`Haz ${qtyOf(it)} a la plancha (${grillTime(it.foodId)}), salpimentado${CUT[it.foodId] === '' ? '' : ', y córtalo en tiras'}.`);
      }
      const ready = b.take((id) => READY_PROTEIN.has(id) || LEGUMES.has(id));
      const leaves = b.take((id) => isVeg(id) && !SAUCE.has(id));
      if (leaves.length)
        b.step(
          `Lava y corta ${qtys(leaves)}${leaves.some((l) => l.foodId === 'zanahoria') ? ' (la zanahoria, rallada)' : ''}${leaves.some((l) => l.foodId === 'kale') ? ' (el kale, sin el tallo y masajeado 1 min con una pizca de sal)' : ''}, y ponlo de base en un ${method === 'poke' ? 'bol' : 'bol grande'}.`,
        );
      const prep = ready.map((r) =>
        LEGUMES.has(r.foodId)
          ? `${qtyOf(r)} escurridos y aclarados`
          : FOOD_BY_ID[r.foodId]?.tags.includes('conserva') || r.foodId.startsWith('atun')
            ? `${qtyOf(r)} escurrido`
            : WARM_UP.has(r.foodId)
              ? `${qtyOf(r)} descongelados`
              : qtyOf(r),
      );
      const top = [
        ...prep,
        ...(ps.length ? ['la proteína'] : []),
        ...(eggs ? ['los huevos en cuartos'] : []),
        ...(b.carbCooked ? ['el hidrato ya templado'] : []),
      ];
      const extras = b.take((id) => id === 'aguacate' || id === 'aceitunas' || NUTS.has(id) || CHEESE.has(id));
      if (extras.length) top.push(...extras.map(qtyOf));
      if (top.length) b.step(method === 'poke' ? `Coloca por encima, cada cosa en su montoncito, ${list(top)}.` : `Añade por encima ${list(top)}.`);
      b.step(`Aliña con ${OIL_TOKEN}, sal y, si quieres, un poco de vinagre o zumo de limón.`);
      break;
    }
    case 'wok': {
      carbSteps(b, method);
      const ps = prots();
      for (const it of ps) {
        b.time((SAUTE[it.foodId] ?? 6) + 15);
        b.step(`${cutPhrase(it)}; saltéalo en un wok o sartén grande a fuego fuerte con ${OIL_TOKEN} ${SAUTE[it.foodId] ?? 6} min. Sácalo y resérvalo.`);
      }
      vegByStyle(b, 'saute');
      const warm = b.take((id) => WARM_UP.has(id) || READY_PROTEIN.has(id));
      b.step(
        `Echa los fideos${ps.length ? ', la proteína' : ''}${warm.length ? ` y ${qtys(warm)}` : ''}, con un chorrito de agua, una pizca de jengibre en polvo y pimienta, y saltea 2 min a fuego fuerte removiendo.`,
      );
      const nuts = b.take((id) => NUTS.has(id));
      if (nuts.length) b.step(`Sirve con ${qtys(nuts)} troceados por encima.`);
      break;
    }
    case 'wrap': {
      const wraps = b.take((id) => WRAPS.has(id));
      const ps = prots();
      const cookVeg = b.take((id) => isVeg(id) && !RAW_VEG.has(id) && !SAUCE.has(id) && !['tomate', 'tomate_cherry', 'lechuga'].includes(id));
      const eggs = b.take((id) => EGGS.has(id));
      const ready = b.take((id) => READY_PROTEIN.has(id));
      const rawVeg = b.take((id) => isVeg(id));
      const cheese = b.take((id) => CHEESE.has(id));
      const avocado = b.take((id) => id === 'aguacate');
      const nWraps = Math.max(1, Math.round(wraps.reduce((a, w) => a + w.grams, 0) / 45));
      b.time(ps.length ? 20 : eggs.length ? 10 : 5);
      for (const it of ps) {
        if (it.foodId === 'soja_texturizada') b.step(`${hydrateSoy(it)} Dórala en una sartén con ${OIL_TOKEN}, pimentón y comino, 5–6 min.`);
        else if (it.foodId === 'vacuno_picado') b.step(`Dora ${qtyOf(it)} en una sartén con ${OIL_TOKEN}, pimentón y comino, 6–7 min, deshaciéndola con la cuchara.`);
        else b.step(`Corta ${qtyOf(it)} en tiras finas, salpimienta y añade pimentón y comino. Saltéalo a fuego fuerte con ${OIL_TOKEN} ${SAUTE[it.foodId] ?? 6} min.`);
      }
      if (cookVeg.length) b.step(`Corta ${qtys(cookVeg)} en tiras y saltéalo ${ps.length ? 'en la misma sartén' : `con ${OIL_TOKEN}`} 4–5 min, que quede al dente.`);
      if (eggs.length) b.step(`Bate ${qtys(eggs)} con sal y haz una tortilla francesa fina con unas gotas de aceite. Córtala en tiras.`);
      if (wraps.length)
        b.step(`Calienta ${nWraps === 1 ? '1 tortilla de trigo' : `${nWraps} tortillas de trigo`} en una sartén sin aceite, 20 s por cada lado (o 15 s en el microondas).`);
      if (rawVeg.length) b.step(`Lava y corta ${qtys(rawVeg)}${rawVeg.some((v) => v.foodId === 'tomate_cherry') ? ' (los cherry, por la mitad)' : ''}.`);
      if (avocado.length) b.step(`Chafa ${qtys(avocado)} con sal y úntalo sobre ${nWraps === 1 ? 'la tortilla' : 'las tortillas'}.`);
      const fill = [
        ...(ps.length ? ['la proteína'] : []),
        ...(cookVeg.length ? ['la verdura salteada'] : []),
        ...(eggs.length ? ['la tortilla en tiras'] : []),
        ...ready.map((r) => (r.foodId.startsWith('atun') ? `${qtyOf(r)} escurrido` : qtyOf(r))),
        ...(rawVeg.length ? ['la verdura fresca'] : []),
        ...cheese.map(qtyOf),
      ];
      b.step(`Reparte en ${nWraps === 1 ? 'la tortilla' : 'las tortillas'} ${list(fill)}, y enróllala${nWraps === 1 ? '' : 's'} bien apretada${nWraps === 1 ? '' : 's'}.`);
      break;
    }
    case 'paella': {
      const ps = prots();
      const warm = b.take((id) => WARM_UP.has(id) || READY_PROTEIN.has(id));
      const veg = b.take((id) => isVeg(id) && !SAUCE.has(id));
      const sauce = b.take((id) => SAUCE.has(id));
      const rice = b.take((id) => GRAINS.has(id));
      const riceG = rice.reduce((a, r) => a + r.grams, 0);
      const brown = rice.some((r) => r.foodId === 'arroz_integral');
      b.time(brown ? 55 : 40);
      if (ps.length) b.step(`Calienta ${OIL_TOKEN} en una paella o sartén ancha y dora ${qtys(ps)} en trozos, salpimentado, a fuego medio 6–8 min.`);
      if (veg.length) b.step(`Añade ${qtys(veg)} en trozos y sofríe 4–5 min${ps.length ? '' : ` con ${OIL_TOKEN}`}.`);
      if (sauce.length) b.step(`Incorpora ${qtys(sauce)} y una cucharadita de pimentón dulce, y sofríe 3 min.`);
      if (rice.length)
        b.step(
          `Echa ${qtys(rice)}, remueve 1 min y añade ${Math.round((riceG * 3) / 50) * 50} ml de agua caliente con sal y una pizca de azafrán o colorante. Cuece ${brown ? '35' : '18'} min sin remover: fuerte los primeros 8 min y suave el resto.`,
        );
      if (warm.length) b.step(`Reparte ${qtys(warm)} por encima los últimos 5 min.`);
      b.step('Apaga el fuego y deja reposar 5 min tapado con un paño antes de servir.');
      break;
    }
    case 'tortilla': {
      const tubers = b.take((id) => TUBERS.has(id));
      const veg = b.take((id) => isVeg(id) && !RAW_VEG.has(id));
      const eggs = b.take((id) => EGGS.has(id));
      const add = b.take((id) => READY_PROTEIN.has(id) || CHEESE.has(id));
      b.time(tubers.length ? 30 : 12);
      if (tubers.length) b.step(`Pela ${qtys(tubers)} y córtala en láminas finas. Póchala${tubers.length > 1 ? 's' : ''} en una sartén con ${OIL_TOKEN} a fuego medio-bajo, tapada, 15 min, hasta que esté tierna.`);
      if (veg.length) b.step(`Pica ${qtys(veg)} y ${tubers.length ? 'añádelo a la sartén los últimos 5 min' : `saltéalo con ${OIL_TOKEN} 4–5 min`}.`);
      b.step(`Bate ${qtys(eggs)} con una pizca de sal${add.length ? ` y ${qtys(add)} en trocitos` : ''}, y mézclalo con lo de la sartén.`);
      b.step(`Cuaja a fuego medio con ${OIL_TOKEN} 2–3 min, dale la vuelta con un plato y deja 1–2 min más. Si lo prefieres, hazlo en revuelto.`);
      vegByStyle(b, 'side');
      break;
    }
  }
  leftovers(b);
}

function sweetOrQuick(b: Builder, method: Method) {
  switch (method) {
    case 'porridge': {
      const liquid = b.take((id) => LIQUIDS.has(id));
      const oats = b.take((id) => id === 'avena');
      const powder = b.take((id) => POWDER.has(id));
      const spoon = b.take((id) => SPOONABLE.has(id));
      const fruit = b.take(isFruit);
      const top = b.take((id) => NUTS.has(id) || SPREADS.has(id) || SWEET.has(id));
      b.time(10);
      b.step(`Calienta ${qtys(liquid)} en un cazo, añade ${qtys(oats)} y una pizca de canela, y cuece a fuego medio 4–5 min removiendo hasta que espese. En microondas: 2–3 min en un bol grande, parando a mitad.`);
      if (powder.length) b.step(`Aparta del fuego, deja templar 1 min y mezcla ${qtys(powder)} (si hierve, se apelmaza).`);
      if (fruit.length) b.step(`Trocea ${qtys(fruit)} y ponlo por encima.`);
      if (spoon.length) b.step(`Añade ${qtys(spoon)} por encima o al lado.`);
      if (top.length) b.step(`Termina con ${qtys(top)}${top.some((t) => NUTS.has(t.foodId)) ? ' (los frutos secos, troceados)' : ''}.`);
      break;
    }
    case 'tostadas':
    case 'bocadillo':
    case 'huevos_pan': {
      const bread = b.take((id) => BREAD.has(id));
      const tomato = b.take((id) => id === 'tomate');
      const eggs = b.take((id) => EGGS.has(id));
      const fat = b.take((id) => OIL.has(id) || BUTTER.has(id));
      const avocado = b.take((id) => id === 'aguacate');
      const fill = b.take((id) => READY_PROTEIN.has(id) || CHEESE.has(id));
      const greens = b.take((id) => isVeg(id));
      const fatTxt = fat.length ? qtys(fat) : '';
      b.time(eggs.length ? 10 : 5);
      b.step(method === 'bocadillo' ? `Abre ${qtys(bread)}${bread.some((x) => x.grams >= 80) ? ' (unos 2 dedos de barra por cada 40 g)' : ''} y tuéstalo un poco si te gusta.` : `Corta ${qtys(bread)} en rebanadas y tuéstalas.`);
      if (eggs.length) {
        const butter = fat.find((f) => BUTTER.has(f.foodId));
        b.step(`Bate ${qtys(eggs)} con sal y haz un revuelto en una sartén con ${butter ? qtyOf(butter) : fat.length ? 'parte del aceite' : 'unas gotas de aceite'} a fuego medio-bajo, removiendo, 2–3 min. Que quede jugoso.`);
      }
      if (greens.length && method === 'huevos_pan') b.step(`Saltea ${qtys(greens)} 1–2 min en la misma sartén.`);
      const butter = fat.some((f) => BUTTER.has(f.foodId));
      const fatLeft = fat.length > 0 && !(eggs.length && butter);
      if (fatLeft && butter) b.step(`Unta ${fatTxt} sobre el pan.`);
      if (tomato.length) b.step(`Ralla ${qtys(tomato)} y extiéndelo sobre el pan.`);
      if (avocado.length) b.step(`Chafa ${qtys(avocado)} con un tenedor, sal y pimienta, y úntalo.`);
      if (fatLeft && !butter) b.step(`Riega con ${eggs.length ? 'el resto del aceite' : fatTxt}.`);
      const fillTxt = list(fill.map((x) => (FOOD_BY_ID[x.foodId]?.group === 'pescados' ? `${qtyOf(x)} escurrido` : qtyOf(x))));
      if (fill.length && eggs.length) b.step(`Añade ${fillTxt} en trocitos al revuelto el último minuto.`);
      else if (fill.length) b.step(`Pon encima ${fillTxt}.`);
      if (eggs.length) b.step(method === 'huevos_pan' ? 'Sirve el revuelto encima o al lado del pan.' : 'Pon el revuelto encima.');
      if (greens.length && method !== 'huevos_pan') b.step(`Añade ${qtys(greens)} en hojas o rodajas.`);
      break;
    }
    case 'bowl': {
      const spoon = b.take((id) => SPOONABLE.has(id) || LIQUIDS.has(id));
      const powder = b.take((id) => POWDER.has(id));
      const fruit = b.take(isFruit);
      const crunch = b.take((id) => id === 'avena' || NUTS.has(id) || SPREADS.has(id) || CRACKERS.has(id) || SWEET.has(id));
      b.time(5);
      b.step(`Pon ${qtys(spoon)} en un bol${powder.length ? ` y mezcla bien ${qtys(powder)} (con un chorrito de agua si queda muy espeso)` : ''}.`);
      if (fruit.length) b.step(`Lava y trocea ${qtys(fruit)} y ponlo encima.`);
      if (crunch.length) b.step(`Termina con ${qtys(crunch)}${crunch.some((c) => NUTS.has(c.foodId)) ? ' (los frutos secos, troceados)' : ''}.`);
      break;
    }
    case 'tortitas': {
      const base = b.take((id) => CRACKERS.has(id));
      const spread = b.take((id) => SPREADS.has(id) || id === 'aguacate');
      const fruit = b.take(isFruit);
      const side = b.take((id) => SPOONABLE.has(id) || READY_SHAKE.has(id));
      b.time(5);
      b.step(`Unta ${qtys(spread)} sobre ${qtys(base)}.`);
      if (fruit.length) b.step(`Corta ${qtys(fruit)} en rodajas finas y ponlo encima.`);
      if (side.length) b.step(`Acompaña con ${qtys(side)}.`);
      break;
    }
    case 'batido': {
      const ready = b.take((id) => READY_SHAKE.has(id) || LIQUIDS.has(id));
      const powder = b.take((id) => POWDER.has(id));
      const fruit = b.take(isFruit);
      const blend = b.take((id) => id === 'avena' || NUTS.has(id) || SPREADS.has(id));
      const crackers = b.take((id) => CRACKERS.has(id));
      b.time(5);
      const parts = [...ready, ...powder, ...fruit, ...blend];
      b.step(`Pon en la batidora ${qtys(parts)}${ready.length ? '' : ', con 250–300 ml de agua fría'} y unos cubitos de hielo.`);
      b.step(`Bate 30–40 s hasta que quede liso.${ready.length ? ' Con la fruta congelada queda más espeso.' : ' Si lo quieres más espeso, menos agua o la fruta congelada.'}`);
      if (crackers.length) b.step(`Acompaña con ${qtys(crackers)}.`);
      break;
    }
    case 'montaje':
      b.time(5);
      break;
  }
  leftovers(b);
}

const SAVORY: Method[] = ['salteado', 'pasta', 'plancha', 'horno', 'guiso', 'ensalada', 'tortilla', 'paella', 'wok', 'wrap', 'poke'];

const METHOD_NAME: Record<Method, string> = {
  salteado: 'Salteado',
  pasta: 'Pasta',
  plancha: 'A la plancha',
  horno: 'Al horno',
  ensalada: 'Ensalada',
  guiso: 'Guiso',
  tortilla: 'Tortilla',
  porridge: 'Porridge',
  tostadas: 'Tostadas',
  bocadillo: 'Bocadillo',
  huevos_pan: 'Huevos revueltos',
  bowl: 'Bowl',
  tortitas: 'Tortitas',
  batido: 'Batido',
  paella: 'Paella',
  wok: 'Wok',
  wrap: 'Wrap',
  poke: 'Poke',
  montaje: 'Para montar',
};

function title(method: Method, items: PlanItem[]): string {
  const ids = items.map((i) => i.foodId);
  const pick = (set: Set<string> | ((id: string) => boolean)) => {
    const id = ids.find((x) => (typeof set === 'function' ? set(x) : set.has(x)));
    return id ? shortName(id) : undefined;
  };
  const prot = pick((id) => COOK_PROTEIN.has(id) || READY_PROTEIN.has(id) || LEGUMES.has(id) || id === 'huevo');
  const carb = pick((id) => GRAINS.has(id) || PASTA.has(id) || TUBERS.has(id) || NOODLES.has(id));
  const veg = pick((id) => isVeg(id));
  const fruit = pick(isFruit);
  const parts = (xs: (string | undefined)[]) => list(xs.filter((x): x is string => !!x));
  switch (method) {
    case 'salteado': return `Salteado de ${parts([prot, veg])}${carb ? ` con ${carb}` : ''}`;
    case 'pasta': return `${cap(carb ?? 'pasta')}${prot || veg ? ` con ${parts([prot, veg])}` : ''}`;
    case 'plancha': return `${cap(prot ?? 'plancha')} a la plancha${carb || veg ? ` con ${parts([carb, veg])}` : ''}`;
    case 'horno': return `${cap(prot ?? 'verduras')} al horno${carb ? ` con ${carb}` : ''}`;
    case 'ensalada': return `Ensalada de ${parts([carb, prot])}` .replace(/ de $/, '');
    case 'guiso': {
      const extra = pick((id) => COOK_PROTEIN.has(id) || id === 'huevo');
      return `Guiso de ${pick(LEGUMES) ?? 'legumbres'}${extra ? ` con ${extra}` : ''}`;
    }
    case 'tortilla': return `Tortilla de ${parts([carb, veg]) || 'huevo'}`;
    case 'porridge': return `Porridge de avena${fruit ? ` con ${fruit}` : ''}`;
    case 'tostadas': return `Tostadas${prot ? ` con ${prot}` : ''}`;
    case 'bocadillo': return `Bocadillo${prot ? ` de ${prot}` : ''}`;
    case 'huevos_pan': return 'Huevos revueltos con pan';
    case 'bowl': return `Bowl de ${shortName(ids.find((x) => SPOONABLE.has(x)) ?? 'yogur')}${fruit ? ` con ${fruit}` : ''}`;
    case 'tortitas': return `Tortitas${fruit ? ` con ${fruit}` : ''}`;
    case 'batido': return `Batido de proteína${fruit ? ` con ${fruit}` : ''}`;
    case 'paella': {
      const ps = ids.filter((id) => COOK_PROTEIN.has(id) || READY_PROTEIN.has(id)).slice(0, 2).map(shortName);
      return ps.length ? `Paella de ${list(ps)}` : 'Paella de verduras';
    }
    case 'wok': return `Wok de fideos${prot || veg ? ` con ${parts([prot, veg])}` : ''}`;
    case 'wrap': {
      const cooked = pick((id) => COOK_PROTEIN.has(id));
      return cooked ? `Fajitas de ${cooked}` : `Wrap${prot ? ` de ${prot}` : ''}`;
    }
    case 'poke': return `Poke${prot ? ` de ${prot}` : ''}${carb ? ` con ${carb}` : ''}`;
    case 'montaje': return 'Para montar';
  }
}

/** Reparte el aceite entre los pasos que lo usan: "la mitad", "el resto"… */
function placeOil(steps: string[], items: PlanItem[]): string[] {
  const oil = items.filter((i) => OIL.has(i.foodId));
  const g = oil.reduce((s, i) => s + i.grams, 0);
  const n = steps.filter((s) => s.includes(OIL_TOKEN)).length;
  if (!n) return steps;
  const whole = g ? `${g} g de aceite (${spoons(g)})` : 'unas gotas de aceite';
  const parts = !g || n === 1 ? [whole] : n === 2 ? ['la mitad del aceite', 'el resto del aceite'] : ['un poco del aceite', ...Array(n - 2).fill('otro poco de aceite'), 'el resto del aceite'];
  let k = 0;
  return steps.map((s) => (s.includes(OIL_TOKEN) ? s.replace(OIL_TOKEN, parts[Math.min(k++, parts.length - 1)]) : s));
}

export function buildRecipe(meal: Meal, profile: Profile): Recipe {
  const items = meal.items.filter((i) => FOOD_BY_ID[i.foodId]);
  const method = inferMethod({ ...meal, items });
  const b = new Builder(items);
  if (SAVORY.includes(method)) savoryMain(b, method);
  else sweetOrQuick(b, method);

  const tips: string[] = [];
  const ids = items.map((i) => i.foodId);
  if (SAVORY.includes(method) || method === 'tostadas' || method === 'bocadillo' || method === 'huevos_pan')
    tips.push('Sal, pimienta y especias secas al gusto (pimentón, orégano, comino, tomillo…): no cambian los macros.');
  if (SAVORY.includes(method) && method !== 'ensalada' && !ids.includes('ajo')) {
    if (profile.answers.ajoCebolla === 'no')
      tips.push('Si te apetece, dora un diente de ajo laminado en el aceite antes de empezar.');
    else
      tips.push('Para dar sabor a ajo sin que te siente mal: calienta un diente de ajo en el aceite 2 min y sácalo antes de seguir. Los fructanos no pasan al aceite.');
  }
  if (method === 'porridge' || method === 'bowl' || method === 'batido')
    tips.push('Canela o vainilla para dar sabor sin añadir azúcar.');
  if (items.some((i) => GRAINS.has(i.foodId) || PASTA.has(i.foodId)))
    tips.push('Los gramos de arroz y pasta son en crudo; los de carne y pescado, también.');
  if (items.some((i) => LEGUMES.has(i.foodId)))
    tips.push('Las legumbres de bote, siempre escurridas y aclaradas: el líquido concentra lo que sienta mal.');

  const minutes = Math.max(5, Math.ceil((b.minutes + (SAVORY.includes(method) ? 5 : 0)) / 5) * 5);
  return {
    method,
    title: !items.length
      ? METHOD_NAME[method]
      : meal.templateId === 'chili' && method === 'guiso'
        ? title(method, items).replace(/^Guiso de /, 'Chili de ')
        : title(method, items),
    minutes,
    ingredients: items.map((i) => ({ foodId: i.foodId, name: FOOD_BY_ID[i.foodId].name, qty: qtyShort(i) })),
    steps: placeOil(b.steps, items).map(cap),
    tips,
  };
}

const WEEKDAY_NAME = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0] ?? '');

/**
 * Receta de una comida cocinada por tandas. El día que se cocina, la receta
 * es para todos los tuppers (gramos × tuppers) y termina repartiéndolos; los
 * acompañamientos (pan, fruta, yogur…) van aparte cada día. Los días
 * siguientes solo hay que calentar el tupper.
 */
export function buildBatchRecipe(meal: Meal, profile: Profile): Recipe {
  const b = meal.batch;
  if (!b || b.of < 2) return buildRecipe(meal, profile);
  const main = meal.items.filter((i) => !i.extra);
  const side = meal.items.filter((i) => i.extra && FOOD_BY_ID[i.foodId]);
  const sideText = side.length ? listOf(side.map(qtyOf)) : '';

  if (b.n === 1) {
    const r = buildRecipe({ ...meal, items: main.map((i) => ({ ...i, grams: i.grams * b.of })) }, profile);
    const cold = r.method === 'ensalada';
    const steps = [
      ...r.steps,
      `Reparte en ${b.of} tuppers iguales: uno para hoy y ${b.of - 1 === 1 ? 'otro para mañana' : `${b.of - 1} para los próximos días`}.${
        cold ? ' Guárdalos en la nevera y aliña cada uno al comerlo.' : ' Deja que se templen y guárdalos en la nevera.'
      }`,
    ];
    const tips = sideText ? [`Cada día, aparte: ${sideText}.`, ...r.tips] : r.tips;
    return { ...r, steps, tips };
  }

  const r = buildRecipe({ ...meal, items: main }, profile);
  const day = WEEKDAY_NAME[(new Date(`${b.cookedOn}T12:00:00`).getDay() + 6) % 7];
  const cold = r.method === 'ensalada';
  const steps = [
    `Es el tupper ${b.n} de ${b.of}: lo cocinaste el ${day}.`,
    cold
      ? 'Sácalo de la nevera 10 minutos antes y remuévelo.'
      : 'Caliéntalo en el microondas 2–3 minutos, removiendo a mitad, hasta que esté bien caliente por dentro.',
  ];
  if (sideText) steps.push(`Acompáñalo con ${sideText}.`);
  return {
    ...r,
    minutes: 5,
    ingredients: meal.items.filter((i) => FOOD_BY_ID[i.foodId]).map((i) => ({ foodId: i.foodId, name: FOOD_BY_ID[i.foodId].name, qty: qtyShort(i) })),
    steps,
    tips: [],
  };
}
