# DeadlockCoach

Aplicación de coaching para **Deadlock** que proporciona estadísticas, builds, counter-picks y consejos basados en datos del meta actual. Disponible como aplicación web y aplicación de escritorio (Electron).

## Funcionalidades

- **Dashboard** — Tier list del meta, tips de coaching y últimos parches
- **Héroes** — Listado completo con estadísticas de win rate, KDA y pick rate
- **Detalle de Héroe** — Estadísticas detalladas, counter-picks, sinergias, ítems óptimos, ability order y builds populares
- **Ítems** — Catálogo de ítems con win rate, filtrado por categoría (Weapon/Vitality/Spirit)
- **Builds** — Explorador de builds creados por la comunidad con filtrado por héroe y ordenación
- **Counter-Pick** — Asesor que recomienda los mejores héroes contra una composición enemiga
- **Leaderboard** — Clasificación global por regiones
- **Perfil** — Búsqueda de jugadores por Steam, estadísticas por héroe, historial de partidas y evolución de MMR
- **Live Game** — Overlay en tiempo real, predicción de victoria y notificaciones para partidas en curso
- **Active Matches** — Monitoreo de partidas activas
- **Compare** — Comparación de estadísticas entre jugadores

## Stack Tecnológico

- **React 19** + **React Router 7**
- **Vite 8** como bundler
- **Electron 41** para aplicación de escritorio
- API de [deadlock-api.com](https://api.deadlock-api.com) (datos en tiempo real)
- Sistema de caché en memoria con TTL de 5 minutos
- Coaching engine propio con análisis de win rate, counter-picks y ability order
- **Vitest** para testing
- **ESLint + Prettier** para calidad de código

## Estructura del Proyecto

```
src/
  api/
    deadlockApi.js          # Wrapper de la API con caché
  assets/                   # Imágenes e iconos estáticos
  components/
    common/
      ErrorBoundary.jsx     # Error boundary global
      HeroCard.jsx          # Tarjeta de héroe reutilizable
      LoadingSkeleton.jsx   # Skeletons y spinners
      StatBar.jsx           # Barras de estadísticas
    layout/
      Layout.jsx            # Layout con sidebar
      Sidebar.jsx           # Navegación lateral
    livegame/               # Componentes para overlay de partida en vivo
  hooks/
    useApi.js               # Hooks de fetching (useApi, useLazyApi)
    useLiveGame.js          # Hook para partidas en vivo
  pages/
    Dashboard.jsx           # Panel principal
    Heroes.jsx              # Listado de héroes
    HeroDetail.jsx          # Detalle de héroe (6 tabs)
    Items.jsx               # Catálogo de ítems
    Builds.jsx              # Explorador de builds
    CounterPick.jsx         # Asesor de counter-picks
    Leaderboard.jsx         # Clasificación global
    Profile.jsx             # Perfil de jugador
    ActiveMatches.jsx       # Partidas activas
    Compare.jsx             # Comparación de jugadores
    LiveGame.jsx            # Overlay de partida en vivo
    NotFound.jsx            # Página 404
  styles/
    variables.css           # Variables CSS globales
    base.css               # Estilos base
    components.css          # Estilos de componentes
  utils/
    coachingEngine.js       # Motor de coaching y análisis
    fuzzySearch.js          # Búsqueda difusa
  test/
    setup.js               # Configuración de tests
  App.jsx                   # Componente raíz
  main.jsx                  # Punto de entrada
  index.css                 # Estilos globales
```

## Instalación

```bash
npm install
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

## Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run build` | Build de producción |
| `npm run preview` | Preview del build de producción |
| `npm run lint` | Linting con ESLint |
| `npm run format` | Formateo con Prettier |
| `npm run test` | Ejecutar tests con Vitest |
| `npm run test:coverage` | Ejecutar tests con cobertura |
| `npm run electron:dev` | Desarrollo con Electron + Vite |
| `npm run electron:preview` | Preview de Electron con build actual |
| `npm run electron:build` | Build del instalador Electron |
| `npm run dist` | Build del instalador Windows (.exe) |

## Configuración

Crea un archivo `.env` basado en `.env.example` si es necesario para configurar variables de entorno.
