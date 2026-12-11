# Design System y reglas UI/UX — App móvil de dietas

> Reglas fijadas por Jordi. Son de obligado cumplimiento al crear, refactorizar o revisar componentes y pantallas.
> Objetivo: una interfaz **limpia, moderna, aireada y con sensación 100 % nativa**.

## 1. Principios visuales (Clean & Modern UI)
- **Menos ruido, más aire:** prioriza el espacio en blanco. Evita cajas anidadas, bordes gruesos o sombras pesadas.
- **Jerarquía de datos nutricionales:** el dato principal (kcal, macros, agua) grande y dominante; etiqueta y unidad sutiles.
- **Números tabulares obligatorios:** `font-variant-numeric: tabular-nums` en todo contador de calorías, gramos, porcentajes o pesos.
- **Consistencia de tokens:** prohibido hardcodear colores hex o espaciados arbitrarios. Solo variables del tema (`src/styles/tokens.css`).

## 2. Sensación 100 % nativa (reglas anti-web)
- **Safe areas:** respeta notch, isla dinámica, barra de estado y barra de gestos (`env(safe-area-inset-*)`).
- **Cero comportamiento de navegador:** `user-select: none` en UI, sin `outline` web, sin desbordamiento horizontal.
- **Teclado inteligente:** la vista se ajusta al abrir el teclado; el botón de guardar/confirmar nunca queda oculto.
- **Navegación nativa:** tab bar inferior (máx. 4–5 secciones) con estado activo evidente; **bottom sheets arrastrables** (cierre deslizando hacia abajo, backdrop difuminado) en lugar de modales centrados.

## 3. Animaciones, gestos y micro-interacciones
- **Física natural:** springs suaves o ease-out. Nunca `linear` en UI.
- **Tiempos:**
  - Feedback táctil de botones/tarjetas: 120–180 ms (`scale(0.97)` al presionar).
  - Bottom sheets y transiciones de pantalla: 250–350 ms.
  - Anillos de calorías, barras de macros, progreso de agua: 500–700 ms con interpolación de números.
- **Gestos:** swipe horizontal en filas de alimentos (eliminar, duplicar, mover de comida); pull-to-refresh en el resumen diario.
- **Refuerzo visual y háptico:** al completar un objetivo diario, micro-animación + háptico ligero si está disponible.

## 4. Color y superficies
- **Capas:** fondo base neutro muy suave (gris ultra claro de día; negro/carbón de noche). Tarjetas blancas (o gris elevado en oscuro) con borde 1 px de baja opacidad o sombra difusa imperceptible.
- **Semántica fija de macros:** mismo color para Proteínas, Carbohidratos, Grasas y Agua en toda la app.
- **Contraste AA** mínimo en todos los textos.

## 5. Espaciado, radios y ergonomía del pulgar
- **Espaciado base 4 px:** solo 4, 8, 12, 16, 20, 24, 32. Margen lateral uniforme (16 o 20 px).
- **Radios:** tarjetas y bottom sheets 20–24 px; botones primarios, inputs y tarjetas internas 12–16 px; chips y etiquetas de macros 9999 px.
- **Zona del pulgar:** acciones frecuentes en el tercio inferior.
- **Área táctil mínima:** 44×44 px.

## 6. Estados de interfaz obligatorios
- **Carga:** nada de spinners centrados; skeletons animados con la silueta de tarjetas y listas.
- **Vacíos:** tarjeta amable con botón directo para añadir el primer alimento.
- **Confirmaciones no intrusivas:** toasts flotantes breves (con "Deshacer" al borrar un alimento), nunca alertas bloqueantes.

## 7. Flujo de trabajo
1. Reutiliza componentes de `src/components/ui` antes de crear otros.
2. Mobile-first real: verifica a 375–430 px de ancho, con una sola mano.
3. Si una pantalla se recarga, agrupa datos secundarios o muévelos a un bottom sheet de detalle.
