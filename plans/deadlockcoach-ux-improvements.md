# DeadLockCoach — Plan de Mejoras de UX

## Resumen

14 mejoras organizadas por prioridad: accesibilidad (reduced motion, anuncios screen reader), skeletons por pagina para carga, atajos de teclado, transiciones en modals/drawers, confetti, y tooltips.

---

## CRITICO: Accesibilidad y Reduced Motion

### 1. Anadir `reduceMotion` a `useSidebarPreferences.js`

**Archivo**: `src/hooks/useSidebarPreferences.js`

Seguir el patron exacto de `highContrast`:
- Clave: `deadlockcoach_reduceMotion`
- Estado: `const [reduceMotion, setReduceMotion] = useState(getInitialReduceMotion)`
- Efecto: togglea `document.documentElement.classList.add/remove('reduce-motion')`
- Persistencia en `localStorage`
- Exportar `reduceMotion, setReduceMotion` en el return

### 2. Rehacer `prefers-reduced-motion` en CSS (nuclear option)

**Archivos**:

- **`src/styles/base.css`** — Reemplazar el bloque actual (lineas 85-92) que solo maneja focus outlines por:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  html.reduce-motion *, html.reduce-motion *::before, html.reduce-motion *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  ```

- **`src/styles/animations.css`** — Envolver todo (lineas 7-101) en:
  ```css
  @media (prefers-reduced-motion: no-preference) {
    html:not(.reduce-motion) {
      /* keyframes y animation utilities existentes */
    }
  }
  ```

- **`src/components/common/Toast.css`** — Mover `animation: toastIn` de `.toast` a dentro de un bloque gated igual.

- **`src/components/common/Confetti.css`** — Envolver en `@media (prefers-reduced-motion: no-preference) { html:not(.reduce-motion) { ... } }`

- **`src/pages/Heroes.css`** — Envolver animaciones del drawer movil con el mismo guard.

### 3. Toggle "Reducir animaciones" en SettingsDropdown

**Archivo**: `src/components/layout/SettingsDropdown.jsx`

Anadir despues del checkbox de alto contraste:
```jsx
<div className="settings-section">
  <label className="checkbox-label">
    <input type="checkbox" checked={reduceMotion} onChange={onReduceMotionToggle} />
    <span>Reducir animaciones</span>
  </label>
</div>
```
Anadir props: `reduceMotion`, `onReduceMotionToggle`.

**Archivo**: `src/components/layout/Sidebar.jsx`

- Destructurar `reduceMotion, setReduceMotion` de `useSidebarPreferences()`
- Pasar props a `<SettingsDropdown>`

### 4. Anuncio de cambio de ruta para screen readers

**Archivo**: `src/components/layout/Layout.jsx`

Anadir un `useEffect` que detecte `location.pathname` y actualice un `aria-live` region:
```jsx
const [announcement, setAnnouncement] = useState('');
const pageTitles = {
  '/': 'Dashboard',
  '/heroes': 'Heroes',
  '/items': 'Items',
  '/builds': 'Builds',
  '/counter-pick': 'Counter-Pick',
  '/leaderboard': 'Leaderboard',
  '/profile': 'Perfil',
  '/compare': 'Comparador',
  '/live-game': 'Juego en Directo',
  '/active-matches': 'Partidas Activas',
};

useEffect(() => {
  const base = location.pathname.split('/')[1];
  const title = pageTitles['/' + base] || (base === 'heroes' ? 'Detalle de heroe' : 'Pagina');
  setAnnouncement(`Navegando a: ${title}`);
}, [location.pathname]);
```

Renderizar dentro de `<main>`:
```jsx
<div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
  {announcement}
</div>
```

---

## ALTO: Skeletons y Atajos de Teclado

### 5. Reemplazar PageLoader por skeletons por pagina

**Archivo**: `src/App.jsx`

Cambiar los `Suspense fallback` de `<PageLoader />` a skeletons especificos:

| Ruta | Fallback nuevo |
|------|----------------|
| `/` (Dashboard) | `<DashboardSkeleton />` |
| `/heroes` | Grid de 8 `<HeroCardSkeleton />` |
| `/heroes/:heroId` | Layout con `<StatBarSkeleton />` x4 |
| `/items` | Grid de 8 `<ItemCardSkeleton />` |
| `/builds` | `<TableRowSkeleton cols={5} />` x5 |
| `/counter-pick` | `<TableRowSkeleton cols={4} />` x5 |
| `/leaderboard` | `<TableRowSkeleton cols={5} />` x8 |
| `/profile` | Combina `StatBarSkeleton` + `HeroCardSkeleton` |
| `/compare` | Grid de 4 `<HeroCardSkeleton />` |
| `/live-game` | Mantener `<PageLoader />` (layout complejo) |
| `/active-matches` | `<TableRowSkeleton cols={4} />` x5 |
| `*` (NotFound) | Mantener `<PageLoader />` |

Los skeletons ya existen en `LoadingSkeleton.jsx`. Crear wrappers inline en `App.jsx`.

### 6. Anadir tecla `?` para abrir panel de atajos

**Archivo**: `src/hooks/useKeyboardShortcuts.js`

Despues del handler `Ctrl+K` (~linea 47), anadir:
```js
if (e.key === '?' && !isTypingTarget && !searchOpen) {
  e.preventDefault();
  onToggleShortcuts?.();
  return;
}
```

### 7. Anadir categorias de atajos faltantes al display

**Archivo**: `src/components/common/KeyboardShortcuts.jsx`

Anadir al array `shortcuts`:
```js
{ category: 'Atajos de Pagina', keys: [
  { key: '?', action: 'Mostrar / ocultar este panel' },
]},
{ category: 'Juego en Directo', keys: [
  { key: 'R', action: 'Refrescar datos de partida' },
  { key: 'M', action: 'Minimizar / maximizar overlay' },
]},
```

### 8. Anadir atajos de paginacion, orden y vista (hook)

**Archivo**: `src/hooks/useKeyboardShortcuts.js`

Anadir opts callbacks: `onNextPage`, `onPrevPage`, `onCycleSort`, `onToggleView`.

En el `handleKeyDown`, cuando NO esta en search ni typing target:
```js
if (!searchOpen && !isTypingTarget) {
  if (e.key === 'ArrowLeft') { e.preventDefault(); onPrevPage?.(); return; }
  if (e.key === 'ArrowRight') { e.preventDefault(); onNextPage?.(); return; }
  if (e.key === 's' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); onCycleSort?.(); return; }
  if (e.key === 'v' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); onToggleView?.(); return; }
}
```

---

## ALTO: Transiciones en Modals y Drawers

### 9. Crear hook `useModalTransition`

**Archivo nuevo**: `src/hooks/useModalTransition.js`

```js
import { useState, useEffect, useRef } from 'react';

export default function useModalTransition(isOpen, duration = 200) {
  const [visible, setVisible] = useState(false);
  const [animating, setAnimating] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setVisible(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setAnimating(true));
      });
    } else if (visible) {
      setAnimating(false);
      timeoutRef.current = setTimeout(() => setVisible(false), duration);
    }
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, [isOpen, duration, visible]);

  return { visible, animating };
}
```

### 10. Anadir transiciones a SearchModal

**Archivo**: `src/components/layout/SearchModal.jsx`

- Usar `const { visible, animating } = useModalTransition(!!isOpen, 200)`
- `if (!visible) return null`
- Div raiz: `className={animating ? 'modal-enter' : 'modal-exit'}`

**Archivo**: `src/components/layout/Sidebar.jsx`

- Eliminar `searchOpen && <SearchModal>` condicional
- Siempre renderizar `<SearchModal isOpen={searchOpen}>`

**CSS** (anadir a `Sidebar.css`):
```css
.sidebar-search-modal { opacity: 0; transition: opacity 200ms ease-out; }
.sidebar-search-modal.modal-enter { opacity: 1; }
.sidebar-search-modal.modal-exit { opacity: 0; }
```

### 11. Anadir transiciones, focus trap y escape a CategoryModal

**Archivo**: `src/components/layout/CategoryModal.jsx`

- Importar `useModalTransition` y `useFocusTrap`
- Usar ambos hooks
- Anadir `useEffect` para escape key
- Togglear clase CSS para fade enter/exit

### 12. Anadir slide transition a mobile filter drawer

**Archivo**: `src/pages/Heroes.jsx`

- Usar `const mobileTransition = useModalTransition(mobileFiltersOpen, 300)`
- Renderizar condicionalmente con `mobileTransition.visible`
- Anadir clases `drawer-enter` / `drawer-exit`

**Archivo**: `src/pages/Heroes.css`

Reemplazar animaciones CSS por transiciones:
```css
.mobile-filters-overlay { opacity: 0; transition: opacity 0.3s ease-out; }
.mobile-filters-overlay.drawer-enter { opacity: 1; }
.mobile-filters-drawer { transform: translateX(100%); transition: transform 0.3s ease-out; }
.mobile-filters-drawer.drawer-enter { transform: translateX(0); }
```

---

## MEDIO: Confetti

### 13. Aumentar particulas del Confetti

**Archivo**: `src/components/common/Confetti.jsx`

- `[...Array(10)]` -> `[...Array(60)]`
- Anadir estilos inline aleatorios: `left`, `animationDelay`, `width`, `height`, `background`, `animationDuration`

**Archivo**: `src/components/common/Confetti.css`

- Eliminar reglas `.confetti:nth-child(...)` hardcodeadas
- Mantener solo estilos base de `.confetti`
- Envolver `animation` en guard de reduced motion

---

## BAJO: KeyboardTooltip (Stretch)

### 14. Usar KeyboardTooltip en el trigger de busqueda

**Archivo**: `src/components/layout/Sidebar.jsx`

Envolver el boton de busqueda: `<KeyboardTooltip shortcut="/">`

---

## Orden de implementacion

```
1. useSidebarPreferences.js — reduceMotion                     (1 archivo)
2. base.css + animations.css + Toast.css + Confetti.css + Heroes.css (5 archivos CSS)
3. SettingsDropdown.jsx + Sidebar.jsx — toggle reduceMotion    (2 archivos)
4. Layout.jsx — aria-live route announcement                   (1 archivo)
5. useKeyboardShortcuts.js — tecla ? + paginacion              (1 archivo)
6. KeyboardShortcuts.jsx — nuevas categorias                   (1 archivo)
7. Sidebar.jsx — ? handler wiring + always-render SearchModal   (1 archivo)
8. useModalTransition.js — nuevo hook                          (1 archivo nuevo)
9. SearchModal.jsx + CSS — transicion                         (2 archivos)
10. CategoryModal.jsx — transicion, focus trap, escape         (1 archivo)
11. Heroes.jsx + Heroes.css — drawer transition                (2 archivos)
12. App.jsx — skeletons por pagina                             (1 archivo)
13. Confetti.jsx + Confetti.css — 60 particulas                (2 archivos)
14. Sidebar.jsx — KeyboardTooltip (stretch)                    (1 archivo)
```

## Verificacion

- **Reduced motion**: Toggle "Reducir animaciones" -> sin animaciones. `prefers-reduced-motion: reduce` en DevTools -> mismo efecto.
- **Skeletons**: Navegar entre rutas -> skeletons especificos, no spinner.
- **Tecla `?`**: Pulsa `?` -> abre panel atajos. Dentro de input -> escribe `?`.
- **Transiciones**: Abrir/cerrar SearchModal -> fade. Abrir CategoryModal -> fade + Escape cierra.
- **Mobile drawer**: Filtros en movil -> slide desde derecha, slide al cerrar.
- **Confetti**: Guardar preset -> 60 particulas coloridas variadas.
- **Screen reader**: Navegar -> anuncia "Navegando a: [pagina]".
