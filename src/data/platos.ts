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
const PASTAS = ['pasta_trigo', 'pasta_integral', 'pasta_sin_gluten'];
const FRUTA_POSTRE = ['platano', 'kiwi', 'mandarina', 'naranja', 'fresas', 'pina', 'uva', 'melon_cantalupo', 'papaya'];
const FRUTA_DESAYUNO = ['platano', 'arandanos', 'fresas', 'frambuesas', 'kiwi', 'mango', 'pina', 'manzana', 'pera', 'melocoton'];
const YOGURES = ['yogur_sin_lactosa', 'yogur_natural', 'yogur_griego', 'skyr', 'queso_batido_0', 'kefir', 'postre_proteinas'];
const FIAMBRES = ['jamon_serrano', 'pavo_lonchas', 'pollo_lonchas', 'jamon_cocido', 'lomo_embuchado'];
const SEMILLAS = ['nueces', 'almendras', 'avellanas', 'semillas_chia', 'pipas_calabaza'];
/** Postre denso en energía para cuando el día se queda corto (un puñado de frutos secos, unas onzas de chocolate…). */
const POSTRE_DENSO = ['nueces', 'almendras', 'avellanas', 'cacahuetes', 'chocolate_negro_85', 'chocolate_negro_72', 'datiles'];

/** Carnes magras que valen para casi cualquier plato cocinado. */
const CARNE = ['pollo_pechuga', 'solomillo_pollo', 'pollo_contramuslo', 'pavo_pechuga', 'ternera_magra', 'cerdo_lomo', 'solomillo_cerdo'];
const PESCADO = ['salmon', 'merluza', 'bacalao', 'lubina', 'dorada', 'emperador'];
const MARISCO = ['gambas', 'sepia', 'calamar'];

export const PLATOS: MealTemplate[] = [
  /* ---------------- Comida y cena ---------------- */
  {
    id: 'salteado_arroz',
    nombre: 'Salteado con arroz',
    momentos: ['comida', 'cena'],
    huecos: [
      need([...CARNE, 'gambas', 'calamar', 'sepia', 'tofu_firme', 'tempeh']),
      need([...ARROZ, 'quinoa']),
      need(
        ['pimiento_rojo', 'pimiento_verde', 'calabacin', 'zanahoria', 'brocoli', 'judia_verde', 'cebolla', 'esparrago', 'champinon', 'puerro', 'guisantes', 'kale', 'coliflor'],
        { min: 1, max: 2 },
      ),
      ACEITE,
      opt(['edamame']),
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
      need([...PASTAS, 'noquis']),
      need([
        'pollo_pechuga', 'solomillo_pollo', 'atun_lata_natural', 'atun_lata_aceite', 'gambas', 'langostino_cocido', 'mejillon', 'calamar',
        'vacuno_picado', 'salmon', 'pavo_pechuga', 'tofu_firme', 'soja_texturizada',
      ]),
      need(['tomate', 'tomate_triturado', 'tomate_cherry', 'calabacin', 'espinaca', 'brocoli', 'pimiento_rojo', 'cebolla', 'berenjena', 'champinon', 'puerro', 'rucula'], { min: 1, max: 2 }),
      ACEITE,
      opt(['parmesano', 'queso_semicurado_sin_lactosa', 'mozzarella', 'queso_emmental']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'plancha_guarnicion',
    nombre: 'A la plancha con guarnición',
    momentos: ['comida', 'cena'],
    huecos: [
      need([...CARNE, 'conejo', ...PESCADO, ...MARISCO, 'tofu_firme']),
      need(['patata', 'patata_microondas', 'boniato', ...ARROZ, 'quinoa', 'cuscus']),
      need([
        'judia_verde', 'brocoli', 'calabacin', 'pimiento_verde', 'esparrago', 'espinaca', 'berenjena', 'lechuga', 'tomate',
        'champinon', 'coliflor', 'acelga', 'rucula', 'tomate_cherry', 'endivia',
      ]),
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
      need(['pollo_pechuga', 'solomillo_pollo', 'pollo_contramuslo', 'pavo_pechuga', 'cerdo_lomo', 'solomillo_cerdo', 'conejo', ...PESCADO]),
      need(['patata', 'boniato', 'patata_microondas']),
      need(
        ['calabacin', 'berenjena', 'pimiento_verde', 'pimiento_rojo', 'zanahoria', 'calabaza', 'tomate', 'cebolla', 'champinon', 'coliflor', 'puerro', 'tomate_cherry'],
        { min: 1, max: 2 },
      ),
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
      need(['lechuga', 'espinaca', 'tomate', 'pepino', 'zanahoria', 'canonigos', 'rucula', 'endivia', 'tomate_cherry', 'remolacha', 'kale'], { min: 1, max: 3 }),
      need([
        'pollo_pechuga', 'atun_lata_natural', 'atun_lata_aceite', 'huevo', 'salmon', 'salmon_ahumado', 'gambas', 'langostino_cocido', 'tofu_firme',
        'garbanzos_cocidos', 'lentejas_cocidas', 'alubia_blanca_cocida', 'caballa_aceite', 'sardinas_aceite', 'pollo_contramuslo',
      ]),
      need([...ARROZ, 'quinoa', 'cuscus', 'patata', 'pasta_trigo', 'pasta_integral', 'pasta_sin_gluten']),
      need(['aceite_oliva'], { cocina: true }),
      opt(['aguacate', 'nueces', 'queso_semicurado_sin_lactosa', 'mozzarella', 'queso_emmental', 'aceitunas', 'pipas_calabaza']),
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
      need(['lentejas_cocidas', 'garbanzos_cocidos', 'alubia_blanca_cocida']),
      need(['pollo_contramuslo', 'ternera_magra', 'conejo', 'bacalao', 'sepia', 'calamar', 'huevo']),
      opt(['patata', 'arroz_blanco', 'arroz_integral'], { escala: 0.75 }),
      need(
        ['zanahoria', 'pimiento_verde', 'pimiento_rojo', 'cebolla', 'calabaza', 'espinaca', 'espinaca_congelada', 'tomate', 'tomate_triturado', 'puerro', 'acelga'],
        { min: 1, max: 2 },
      ),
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
      need(['espinaca', 'calabacin', 'pimiento_verde', 'cebolla', 'tomate', 'esparrago', 'lechuga', 'canonigos', 'champinon', 'puerro', 'acelga', 'rucula']),
      ACEITE,
      opt(['queso_semicurado_sin_lactosa', 'queso_emmental', 'jamon_serrano', 'jamon_cocido', 'pavo_lonchas']),
      extra(PAN, 1),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'paella',
    nombre: 'Arroz en paella',
    momentos: ['comida'],
    huecos: [
      need(['arroz_blanco', 'arroz_integral']),
      need(['pollo_contramuslo', 'pollo_pechuga', 'conejo', 'sepia', 'calamar', 'gambas', 'mejillon']),
      need(['tomate_triturado']),
      need(['pimiento_rojo', 'judia_verde', 'alcachofa', 'guisantes', 'pimiento_verde', 'calabacin'], { min: 1, max: 2 }),
      ACEITE,
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'wok_fideos',
    nombre: 'Wok de fideos de arroz',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['fideos_arroz']),
      need(['pollo_pechuga', 'solomillo_pollo', 'ternera_magra', 'cerdo_lomo', 'gambas', 'calamar', 'langostino_cocido', 'tofu_firme']),
      need(['pimiento_rojo', 'pimiento_verde', 'calabacin', 'zanahoria', 'brocoli', 'champinon', 'judia_verde', 'kale', 'cebolla'], { min: 1, max: 2 }),
      ACEITE,
      opt(['edamame']),
      opt(['cacahuetes', 'anacardos', 'pipas_calabaza']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'fajitas',
    nombre: 'Fajitas',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['tortilla_trigo']),
      need(['pollo_pechuga', 'solomillo_pollo', 'pavo_pechuga', 'ternera_magra', 'vacuno_picado', 'gambas', 'tofu_firme', 'soja_texturizada']),
      need(['pimiento_rojo', 'pimiento_verde', 'cebolla', 'calabacin', 'champinon'], { min: 1, max: 2 }),
      opt(['lechuga', 'tomate', 'tomate_cherry', 'rucula']),
      ACEITE,
      opt(['aguacate', 'queso_emmental', 'queso_semicurado_sin_lactosa']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'cuscus',
    nombre: 'Cuscús con verduras',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['cuscus']),
      need(['pollo_pechuga', 'solomillo_pollo', 'pollo_contramuslo', 'pavo_pechuga', 'ternera_magra', 'gambas', 'langostino_cocido', 'garbanzos_cocidos', 'tofu_firme']),
      need(['calabacin', 'zanahoria', 'pimiento_rojo', 'pimiento_verde', 'berenjena', 'calabaza', 'tomate', 'cebolla', 'guisantes'], { min: 1, max: 2 }),
      ACEITE,
      opt(['almendras', 'pipas_calabaza']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'poke',
    nombre: 'Poke',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['arroz_blanco', 'arroz_basmati', 'arroz_integral', 'quinoa']),
      need(['salmon', 'salmon_ahumado', 'atun_lata_natural', 'langostino_cocido', 'gambas', 'tofu_firme', 'pollo_pechuga']),
      need(['pepino', 'zanahoria', 'tomate_cherry', 'lechuga', 'rucula', 'kale', 'remolacha', 'canonigos'], { min: 1, max: 3 }),
      opt(['edamame']),
      need(['aceite_oliva'], { cocina: true }),
      opt(['aguacate', 'semillas_chia', 'pipas_calabaza', 'cacahuetes']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'chili',
    nombre: 'Chili',
    momentos: ['comida', 'cena'],
    huecos: [
      need(['alubia_roja_cocida']),
      need(['vacuno_picado', 'soja_texturizada', 'pavo_pechuga']),
      need(['tomate_triturado']),
      need(['pimiento_rojo', 'pimiento_verde', 'cebolla', 'zanahoria'], { min: 1, max: 2 }),
      need(['arroz_blanco', 'arroz_basmati']),
      ACEITE,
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
      need(['leche_sin_lactosa', 'leche_entera_sin_lactosa', 'bebida_almendra', 'bebida_soja_proteina', 'bebida_avena', 'leche_entera', 'kefir']),
      need(['avena']),
      need(FRUTA_DESAYUNO),
      opt([...SEMILLAS, 'crema_cacahuete']),
      extra(['whey_aislada', 'skyr', 'queso_batido_0']),
      extra(['crema_cacahuete', 'nueces', 'almendras', 'avellanas'], 1.5),
      extra(['sirope_arce']),
    ],
  },
  {
    id: 'tostadas',
    nombre: 'Tostadas',
    momentos: ['desayuno', 'snack'],
    huecos: [
      need(PAN),
      need([...FIAMBRES, 'huevo', 'atun_lata_natural', 'salmon_ahumado', 'queso_burgos_sin_lactosa']),
      need(['aceite_oliva', 'aguacate', 'mantequilla_sin_lactosa', 'mantequilla']),
      opt(['tomate', 'rucula']),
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
      opt(['claras_huevo', 'pavo_lonchas', 'jamon_serrano', 'jamon_cocido', 'salmon_ahumado']),
      need(PAN),
      need(['aceite_oliva', 'mantequilla_sin_lactosa', 'mantequilla'], { cocina: true }),
      opt(['tomate', 'espinaca', 'champinon']),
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
      opt(['avena', ...SEMILLAS, 'crema_cacahuete']),
      extra(['avena']),
      extra(['whey_aislada']),
      extra(['nueces', 'almendras', 'avellanas', 'crema_cacahuete'], 1.5),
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
      need([...FIAMBRES, 'atun_lata_natural', 'atun_lata_aceite', 'sardinas_aceite', 'salmon_ahumado', 'queso_burgos_sin_lactosa', 'huevo']),
      opt(['tomate', 'rucula']),
      opt(['aceite_oliva', 'queso_lonchas_sin_lactosa', 'queso_emmental']),
      extra(FRUTA_POSTRE),
      extra(POSTRE_DENSO, 1.5),
    ],
  },
  {
    id: 'wrap',
    nombre: 'Wrap',
    momentos: ['snack'],
    huecos: [
      need(['tortilla_trigo']),
      need([...FIAMBRES, 'salmon_ahumado', 'atun_lata_natural', 'huevo']),
      need(['lechuga', 'rucula', 'tomate', 'canonigos', 'tomate_cherry']),
      opt(['queso_emmental', 'queso_lonchas_sin_lactosa', 'aguacate']),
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
      opt(['crema_cacahuete', 'almendras', 'nueces', 'avellanas']),
    ],
  },
];
