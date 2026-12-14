/**
 * Platos base del generador. No son recetas fijas: cada plato es una
 * combinación que se puede cocinar de verdad (salteado, pasta, plancha, horno,
 * ensalada, guiso, tortilla…) y cada hueco solo admite los alimentos que tienen
 * sentido en él. Así, junte lo que junte el generador, sale algo cocinable.
 * Los pasos de la receta se generan aparte (src/lib/recipe.ts) a partir de los
 * alimentos y gramos reales de cada comida.
 *
 * - `cocina`: base de cocina (el aceite). Siempre está, con poca cantidad, y
 *   así el aceite del día queda repartido entre los platos cocinados.
 * - `extra`: acompañamiento que solo se añade si con raciones normales no se
 *   llega al objetivo (pan, fruta de postre, un yogur…), en lugar de inflar
 *   los gramos de lo demás.
 */

export interface Hole {
  /** rol orientativo (solo se usa si no hay `solo_ids`) */
  rol?: string | string[];
  grupos?: string[];
  solo_ids?: string[];
  min?: number;
  max?: number;
  obligatorio: boolean;
  cocina?: boolean;
  extra?: boolean;
  /** en este plato, como mucho esta fracción de la ración típica (acompañamientos) */
  escala?: number;
}

export interface MealTemplate {
  id: string;
  nombre: string;
  momentos: string[];
  huecos: Hole[];
}

const need = (solo_ids: string[], extra: Partial<Hole> = {}): Hole => ({ solo_ids, obligatorio: true, ...extra });
const opt = (solo_ids: string[], extra: Partial<Hole> = {}): Hole => ({ solo_ids, obligatorio: false, ...extra });
const extra = (solo_ids: string[], escala = 0.75): Hole => ({ solo_ids, obligatorio: false, extra: true, escala });

const ACEITE = need(['aceite_oliva'], { cocina: true });
const PAN = ['pan_trigo', 'pan_masa_madre_espelta'];
const ARROZ = ['arroz_blanco', 'arroz_basmati', 'arroz_integral'];
const FRUTA_POSTRE = ['platano', 'kiwi', 'mandarina', 'naranja', 'fresas', 'pina', 'uva', 'melon_cantalupo', 'papaya'];
const FRUTA_DESAYUNO = ['platano', 'arandanos', 'fresas', 'frambuesas', 'kiwi', 'mango', 'pina', 'manzana', 'pera', 'melocoton'];
const YOGURES = ['yogur_sin_lactosa', 'yogur_natural', 'yogur_griego', 'skyr', 'queso_batido_0', 'kefir', 'postre_proteinas'];
const FIAMBRES = ['jamon_serrano', 'pavo_lonchas', 'pollo_lonchas'];
/** Postre denso en energía para cuando el día se queda corto (un puñado de frutos secos, unas onzas de chocolate…). */
const POSTRE_DENSO = ['nueces', 'almendras', 'chocolate_negro_85', 'datiles'];

export const PLATOS: MealTemplate[] = [
  /* ---------------- Comida y cena ---------------- */
  {
    id: 'salteado_arroz',
    nombre: 'Salteado con arroz',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['pollo_pechuga', 'pollo_contramuslo', 'pavo_pechuga', 'ternera_magra', 'cerdo_lomo', 'gambas', 'tofu_firme', 'tempeh']),
      need([...ARROZ, 'quinoa']),
      need(['pimiento_rojo', 'pimiento_verde', 'calabacin', 'zanahoria', 'brocoli', 'judia_verde', 'cebolla', 'esparrago'], { min: 1, max: 2 }),
      ACEITE,
      extra(FRUTA_POSTRE),
      extra(PAN, 1),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'pasta',
    nombre: 'Plato de pasta',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['pasta_trigo', 'pasta_sin_gluten']),
      need(['pollo_pechuga', 'atun_lata_natural', 'gambas', 'vacuno_picado', 'salmon', 'pavo_pechuga', 'tofu_firme']),
      need(['tomate', 'calabacin', 'espinaca', 'brocoli', 'pimiento_rojo', 'cebolla', 'berenjena'], { min: 1, max: 2 }),
      ACEITE,
      opt(['parmesano', 'queso_semicurado_sin_lactosa', 'mozzarella']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'plancha_guarnicion',
    nombre: 'A la plancha con guarnición',
    momentos: ['comida', 'cena'],
    huecos: [
      need([
        'pollo_pechuga', 'pollo_contramuslo', 'pavo_pechuga', 'ternera_magra', 'cerdo_lomo',
        'salmon', 'merluza', 'bacalao', 'gambas', 'tofu_firme',
      ]),
      need(['patata', 'patata_microondas', 'boniato', ...ARROZ, 'quinoa']),
      need(['judia_verde', 'brocoli', 'calabacin', 'pimiento_verde', 'esparrago', 'espinaca', 'berenjena', 'lechuga', 'tomate']),
      ACEITE,
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'horno',
    nombre: 'Al horno con patata',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['pollo_pechuga', 'pollo_contramuslo', 'pavo_pechuga', 'cerdo_lomo', 'salmon', 'merluza', 'bacalao']),
      need(['patata', 'boniato', 'patata_microondas']),
      need(['calabacin', 'berenjena', 'pimiento_verde', 'pimiento_rojo', 'zanahoria', 'calabaza', 'tomate', 'cebolla'], { min: 1, max: 2 }),
      ACEITE,
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'ensalada',
    nombre: 'Ensalada completa',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['lechuga', 'espinaca', 'tomate', 'pepino', 'zanahoria', 'canonigos'], { min: 1, max: 3 }),
      need(['pollo_pechuga', 'atun_lata_natural', 'huevo', 'salmon', 'gambas', 'tofu_firme', 'garbanzos_cocidos', 'lentejas_cocidas', 'caballa_aceite', 'pollo_contramuslo']),
      need([...ARROZ, 'quinoa', 'patata', 'pasta_trigo', 'pasta_sin_gluten']),
      need(['aceite_oliva'], { cocina: true }),
      opt(['aguacate', 'nueces', 'queso_semicurado_sin_lactosa', 'mozzarella']),
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'guiso_legumbres',
    nombre: 'Guiso de legumbres',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['lentejas_cocidas', 'garbanzos_cocidos']),
      need(['pollo_contramuslo', 'ternera_magra', 'bacalao', 'huevo']),
      opt(['patata', 'arroz_blanco', 'arroz_integral'], { escala: 0.75 }),
      need(['zanahoria', 'pimiento_verde', 'pimiento_rojo', 'cebolla', 'calabaza', 'espinaca', 'espinaca_congelada', 'tomate'], { min: 1, max: 2 }),
      ACEITE,
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'tortilla',
    nombre: 'Tortilla o revuelto',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['huevo']),
      opt(['claras_huevo']),
      need(['patata', 'patata_microondas', ...PAN]),
      need(['espinaca', 'calabacin', 'pimiento_verde', 'cebolla', 'tomate', 'esparrago', 'lechuga', 'canonigos']),
      ACEITE,
      opt(['queso_semicurado_sin_lactosa', 'jamon_serrano', 'pavo_lonchas']),
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },

  /* ---------------- Desayuno y tentempiés ---------------- */
  {
    id: 'porridge',
    nombre: 'Porridge de avena',
    momentos: ['desayuno'],
    huecos: [
      need(['leche_sin_lactosa', 'leche_entera_sin_lactosa', 'bebida_almendra', 'bebida_soja_proteina', 'leche_entera', 'kefir']),
      need(['avena']),
      need(FRUTA_DESAYUNO),
      opt(['nueces', 'almendras', 'crema_cacahuete']),
      extra(['whey_aislada', 'skyr', 'queso_batido_0']),
      extra(['crema_cacahuete', 'nueces', 'almendras'], 1.5),
      extra(['sirope_arce']),
    ],
  },
  {
    id: 'tostadas',
    nombre: 'Tostadas',
    momentos: ['desayuno', 'snack'],
    huecos: [
      need(PAN),
      need([...FIAMBRES, 'huevo', 'atun_lata_natural', 'queso_burgos_sin_lactosa']),
      need(['aceite_oliva', 'aguacate', 'mantequilla_sin_lactosa', 'mantequilla']),
      opt(['tomate']),
      extra(FRUTA_DESAYUNO),
      extra(YOGURES),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'huevos_pan',
    nombre: 'Huevos revueltos con pan',
    momentos: ['desayuno'],
    huecos: [
      need(['huevo']),
      opt(['claras_huevo', 'pavo_lonchas', 'jamon_serrano']),
      need(PAN),
      need(['aceite_oliva', 'mantequilla_sin_lactosa', 'mantequilla'], { cocina: true }),
      opt(['tomate', 'espinaca']),
      extra(FRUTA_DESAYUNO),
      extra(['aguacate'], 2),
      extra(YOGURES),
    ],
  },
  {
    id: 'bowl_yogur_fruta',
    nombre: 'Bowl de yogur con fruta',
    momentos: ['desayuno', 'snack'],
    huecos: [
      need(YOGURES),
      need(FRUTA_DESAYUNO),
      opt(['avena', 'nueces', 'almendras', 'crema_cacahuete']),
      extra(['avena']),
      extra(['whey_aislada']),
      extra(['nueces', 'almendras', 'crema_cacahuete'], 1.5),
    ],
  },
  {
    id: 'tortitas_crema',
    nombre: 'Tortitas con crema de cacahuete',
    momentos: ['desayuno', 'snack'],
    huecos: [
      need(['tortitas_arroz', 'tortitas_maiz']),
      need(['crema_cacahuete']),
      need(['platano', 'fresas', 'arandanos', 'frambuesas']),
      opt(['skyr', 'queso_batido_0', 'yogur_sin_lactosa', 'postre_proteinas', 'batido_proteina_sin_lactosa']),
    ],
  },
  {
    id: 'bocadillo',
    nombre: 'Bocadillo',
    momentos: ['snack'],
    huecos: [
      need(PAN),
      need([...FIAMBRES, 'atun_lata_natural', 'queso_burgos_sin_lactosa', 'huevo']),
      opt(['tomate']),
      opt(['aceite_oliva', 'queso_lonchas_sin_lactosa']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'batido',
    nombre: 'Batido de proteína con fruta',
    momentos: ['snack', 'desayuno'],
    huecos: [
      need(['whey_aislada', 'batido_proteina_sin_lactosa']),
      need(['platano', 'kiwi', 'mandarina', 'naranja', 'arandanos', 'fresas']),
      opt(['avena', 'tortitas_arroz', 'tortitas_maiz']),
      opt(['crema_cacahuete', 'almendras', 'nueces']),
    ],
  },
];
