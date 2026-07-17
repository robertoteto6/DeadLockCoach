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
- **Logros** — Seguimiento local del progreso y los hitos de uso

## Stack Tecnológico

- **React 19** + **React Router 7**
- **Vite 8** como bundler
- **Electron 41** para aplicación de escritorio
- API de [deadlock-api.com](https://api.deadlock-api.com) (datos en tiempo real)
- Sistema de caché persistente en `localStorage`, versionado y con TTL de 5 minutos
- Coaching engine propio con análisis de win rate, counter-picks y ability order
- **Vitest** para testing
- **ESLint + Prettier** para calidad de código

## Estructura del Proyecto

```
src/
  api/
    client.ts               # Cliente HTTP con reintentos, deduplicación y caché
    deadlockApi.ts          # Endpoints tipados de la API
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
    useApi.js               # Hooks de fetching (useApi y useLazyApi)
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
    Achievements.jsx        # Logros y progreso local
    NotFound.jsx            # Página 404
  styles/
    variables.css           # Variables CSS globales
    base.css                # Estilos base
    components.css          # Estilos de componentes
  utils/
    coachingEngine.js       # Motor de coaching y análisis
    fuzzySearch.js          # Búsqueda difusa
  test/
    setup.js               # Configuración de tests
  App.jsx                   # Componente raíz
  main.jsx                  # Punto de entrada
  index.css                 # Estilos globales
electron/
  main.cjs                  # Proceso principal, seguridad IPC y actualizaciones
  preload.cjs               # Puente mínimo y aislado hacia el renderer
  builder.json              # Empaquetado con electron-builder
```

## Instalación

**Recomendado:** Node.js **24** (Active LTS) y npm **11+**.

También soportado: Node.js **22.13+** (Maintenance LTS) con npm **10.9+**.

Las versiones se fijan en `.nvmrc` / `.node-version` (`24`). Con [nvm](https://github.com/nvm-sh/nvm), [fnm](https://github.com/Schniz/fnm) o [nvm-windows](https://github.com/coreybutler/nvm-windows):

```bash
nvm install
nvm use
# o: fnm use
```

```bash
npm install
npm run dev
```

La aplicación estará disponible en `http://127.0.0.1:5173`.

## Scripts

| Comando                             | Descripción                                           |
| ----------------------------------- | ----------------------------------------------------- |
| `npm run dev`                       | Servidor de desarrollo con HMR                        |
| `npm run build`                     | Build de producción                                   |
| `npm run preview`                   | Preview del build de producción                       |
| `npm run lint`                      | Linting con ESLint                                    |
| `npm run typecheck`                 | Comprobación de tipos TypeScript sin generar archivos |
| `npm run format`                    | Formateo con Prettier                                 |
| `npm run format:check`              | Verificar formato sin modificar archivos              |
| `npm run test`                      | Ejecutar tests con Vitest                             |
| `npm run test:run`                  | Ejecutar los tests una sola vez                       |
| `npm run test:ui`                   | Abrir la interfaz de Vitest                           |
| `npm run test:coverage`             | Ejecutar tests con cobertura                          |
| `npm run check`                     | Ejecutar lint, typecheck y tests                      |
| `npm run icons`                     | Regenerar los iconos de escritorio desde el SVG       |
| `npm run electron:dev`              | Desarrollo con Electron + Vite                        |
| `npm run electron:preview`          | Compilar y abrir localmente el renderer de producción |
| `npm run electron:pack`             | Crear una aplicación Electron sin instalador          |
| `npm run electron:build`            | Crear los artefactos Electron de la plataforma actual |
| `npm run dist` / `npm run dist:win` | Crear instalador y versión portable para Windows      |

## Configuración

Crea un archivo `.env` basado en `.env.example` si necesitas sustituir las URLs de la API. En
desarrollo, dejarlas vacías activa el proxy local de Vite; el build de producción usa directamente
los servicios públicos de Deadlock API.

Todas las variables `VITE_*` quedan visibles en el código del navegador. No guardes claves de API,
tokens ni otros secretos en `.env`.

## Aplicación de escritorio

La ventana de Electron usa aislamiento de contexto, sandbox, una política CSP restrictiva y una
lista cerrada de operaciones IPC. Las actualizaciones automáticas se ofrecen únicamente en la
instalación NSIS de Windows; la versión portable debe actualizarse manualmente reemplazando el
ejecutable.

Los artefactos se generan en `dist-electron/`. Para publicar actualizaciones mediante GitHub
Releases también deben publicarse el instalador NSIS y el archivo `latest.yml` generados en la misma
compilación.
