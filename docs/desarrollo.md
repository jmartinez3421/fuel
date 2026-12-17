# Fuel · Documentación técnica

> La presentación de la app está en el [README](../README.md).

App de dietas personal para mejorar el rendimiento en el gimnasio. React + Vite + TypeScript + Capacitor. Todos los datos se guardan solo en el móvil.

## Cómo funciona por dentro

- **Formulario interactivo** (7 pasos): datos físicos, objetivo y ritmo, actividad y entrenos, comidas por día de la semana, intolerancias (lactosa, fructosa, sorbitol, fructanos, trigo, legumbres) con preguntas sencillas, alergias, estilo de dieta y alimentos favoritos / que no gustan / que sientan mal.
- **Calorías y macros** según la especificación nutricional: Mifflin-St Jeor (o Katch-McArdle con % de grasa), factor de actividad, ritmo semanal, proteína en g/kg, grasa 25 %, hidratos el resto; más hidratos los días de entreno y alrededor de la sesión.
- **Plan de 7 días**: al abrir la app se generan los días que falten (hoy + 6). Cada comida rellena una plantilla de "combinaciones con sentido" (alimentos + gramos, sin recetas) y respeta la lactosa máxima por comida y las raciones limitadas.
- **Edición sencilla**: cambiar gramos, cambiar un alimento por otro del mismo hueco (recalcula cantidades), pedir otra opción, añadir, duplicar, mover o eliminar (con deshacer), arrastrar comidas y alimentos (mantener pulsado hasta que la tarjeta se llena de luz), y bloquear días para que no se rehagan solos.
- **Revisión semanal** de 5 preguntas que ajusta las calorías según la evolución del peso.
- **Lista de la compra** de los 7 días.

## Probar en el ordenador

```bash
npm install
npm run dev          # http://localhost:5173 (usa el modo móvil del navegador)
npm test             # tests del generador y los cálculos
```

Para verla en el móvil sin instalar nada: `npm run dev:mobile` y abre en el móvil la dirección "Network" que aparece (misma wifi).

## Instalar en el móvil

### Android
1. Instala [Android Studio](https://developer.android.com/studio).
2. `npm install && npm run android` (compila, sincroniza y abre Android Studio).
3. Activa las opciones de desarrollador y la depuración USB en el móvil, conéctalo y pulsa ▶️ Run.

### iPhone (necesita un Mac)
1. Instala Xcode.
2. `npm install && npm run ios`.
3. En Xcode, elige tu Apple ID en *Signing & Capabilities* (vale una cuenta gratuita), conecta el iPhone y pulsa ▶️.

Tras cambiar el código web: `npm run cap:sync` y vuelve a ejecutar desde Android Studio o Xcode.

## Estructura

- `src/data/alimentos.json`: base de 87 alimentos y plantillas de comida (de la especificación nutricional).
- `src/lib/nutritionConfig.ts`: todos los parámetros nutricionales en un sitio.
- `src/lib/planner.ts`: generador de comidas y semana.
- `src/lib/foodFilter.ts`, `src/lib/tolerance.ts`: intolerancias, alergias y preferencias.
- `src/components/ui/`: componentes nativos (bottom sheet, swipe, toasts, anillo, skeleton…).
- [`docs/design-system.md`](design-system.md): reglas de diseño obligatorias.

> Estimación orientativa: no sustituye a un dietista-nutricionista.

## Publicar una versión

1. Sube la versión en `package.json` y en `android/app/build.gradle` (`versionName` / `versionCode`).
2. Compila el APK firmado de release desde Android Studio o con Gradle (necesita JBR 21).
3. Crea la etiqueta `vX.Y.Z` y sube `fuel-X.Y.Z.apk` a una nueva *Release* de GitHub.

## Capturas del README

Las imágenes de `docs/img/` salen de la app real con `scripts/capturas.mjs` (Playwright con el Chrome del Mac). Con `npm run dev` en marcha:

```bash
npm run capturas
```

Guarda un perfil de ejemplo en `localStorage`, recorre la app a 390×844 (escala 1,5) en claro y en oscuro y monta `hero.png` con tres móviles. El plan se genera de nuevo en cada pasada, así que las comidas cambian; para revisarlas antes de sustituirlas: `OUT=/tmp/capturas/ npm run capturas`. Si la app no está en el puerto 5173: `npm run capturas -- http://localhost:5174/`. Sin Chrome instalado (p. ej. en Linux con Chromium): `CHROME=/ruta/a/chromium npm run capturas`.

## Icono y splash

Fuentes en `assets/` (icono hoja-llama, splash claro y oscuro). Para regenerar todos los tamaños de Android e iOS:

```bash
npx capacitor-assets generate --android --ios --iconBackgroundColor '#0e7a5f' --iconBackgroundColorDark '#0e7a5f' --splashBackgroundColor '#f4f5f7' --splashBackgroundColorDark '#0b0c0f'
```

Después, deja `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml` sin `inset` (el generador lo añade y encoge el icono) y revisa el diff de `AndroidManifest.xml`.
