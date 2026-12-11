# Diet App

App de dietas personal (solo para Jordi) en React + Vite + TypeScript + Capacitor. Todo se guarda en el dispositivo.

- **Diseño:** sigue estrictamente `docs/design-system.md`. Tokens en `src/styles/tokens.css`; componentes base en `src/components/ui/`.
- **Nutrición:** reglas de la "Especificación nutricional" del proyecto. Parámetros en `src/lib/nutritionConfig.ts`; base de alimentos en `src/data/alimentos.json` (copiada de `nutricion/alimentos.json`).
- **Sin recetas fijas:** el plan son alimentos y gramos que combinen bien. La receta con pasos de cada comida se genera al vuelo desde sus alimentos y gramos (`src/lib/recipe.ts`) y solo añade sal, pimienta, especias secas y agua.
- Todo el texto de la UI en español.
- Comprobar con `npm run build` antes de terminar.
