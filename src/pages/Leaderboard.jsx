import { useState, useMemo, useCallback } from "react";
import { useApi } from "../hooks/useApi";
import {
  getLeaderboard,
  getLeaderboardByHero,
  getHeroes,
  getHeroImageUrl,
} from "../api/deadlockApi";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import { exportLeaderboard } from "../utils/exportData";
import { asArray } from "../utils/shared";
import "./Leaderboard.css";

const REGIONS = [
  { value: "Europe", label: "🇪🇺 Europa" },
  { value: "NorthAmerica", label: "🇺🇸 Norteamérica" },
  { value: "SouthAmerica", label: "🌎 Sudamérica" },
  { value: "Asia", label: "🌏 Asia" },
  { value: "Oceania", label: "🌏 Oceanía" },
];

export default function Leaderboard() {
  const [region, setRegion] = useState("Europe");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState("global"); // 'global' or 'hero'
  const [selectedHero, setSelectedHero] = useState("");
  const PAGE_SIZE = 25;

  const { data: heroes, loading: heroesLoading } = useApi(getHeroes);

  const fetchGlobalLeaderboard = useCallback((opts) => getLeaderboard(region, opts), [region]);

  const {
    data: leaderboard,
    loading: globalLoading,
    error: globalError,
    refetch: refetchGlobal,
  } = useApi(fetchGlobalLeaderboard, [fetchGlobalLeaderboard], { enabled: viewMode === "global" });

  const fetchHeroLeaderboard = useCallback(
    (opts) => (selectedHero ? getLeaderboardByHero(region, selectedHero, opts) : Promise.resolve(null)),
    [region, selectedHero]
  );

  const {
    data: heroLeaderboard,
    loading: heroLoading,
    error: heroError,
    refetch: refetchHero,
  } = useApi(fetchHeroLeaderboard, [fetchHeroLeaderboard], {
    enabled: viewMode === "hero" && !!selectedHero,
  });

  const heroList = useMemo(() => {
    if (!heroes) return [];
    return Object.values(heroes)
      .filter((h) => h.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [heroes]);

  const currentLeaderboard = viewMode === "hero" ? heroLeaderboard : leaderboard;
  const currentLeaderboardData = asArray(currentLeaderboard);
  const loading = viewMode === "hero" ? heroLoading || heroesLoading : globalLoading;
  const error = viewMode === "hero" ? heroError : globalError;
  const refetch = viewMode === "hero" ? refetchHero : refetchGlobal;

  const filteredLeaderboard = currentLeaderboardData
    ? currentLeaderboardData.filter((entry) => {
        if (!search) return true;
        const q = search.toLowerCase();
        const name = (entry.steam_name || entry.name || "").toLowerCase();
        return name.includes(q);
      })
    : [];

  const totalPages = Math.ceil(filteredLeaderboard.length / PAGE_SIZE);
  const paginatedData = filteredLeaderboard.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Leaderboard" }]} />
      <div className="page-header">
        <h1>🏆 Leaderboard</h1>
        <p>Clasificación global de los mejores jugadores de Deadlock.</p>
      </div>

      {/* View Mode Tabs */}
      <div className="tabs" style={{ marginBottom: "var(--space-md)" }}>
        <button
          className={`tab ${viewMode === "global" ? "active" : ""}`}
          onClick={() => {
            setViewMode("global");
            setSelectedHero("");
            setPage(1);
          }}
        >
          🌍 Global
        </button>
        <button
          className={`tab ${viewMode === "hero" ? "active" : ""}`}
          onClick={() => {
            setViewMode("hero");
            setPage(1);
          }}
        >
          🦸 Por Héroe
        </button>
      </div>

      {/* Hero Selector (when in hero mode) */}
      {viewMode === "hero" && (
        <div className="glass-card hero-selector" style={{ marginBottom: "var(--space-md)" }}>
          <label
            style={{
              display: "block",
              marginBottom: "var(--space-sm)",
              color: "var(--text-secondary)",
            }}
          >
            Selecciona un héroe para ver su leaderboard específico:
          </label>
          <div className="hero-select-grid">
            {heroList.map((hero) => (
              <button
                key={hero.id}
                className={`hero-select-btn ${selectedHero === hero.id ? "active" : ""}`}
                onClick={() => setSelectedHero(hero.id)}
              >
                <img
                  src={getHeroImageUrl(hero)}
                  alt={hero.name}
                  className="hero-select-img"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
                <span>{hero.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Region Selector */}
      <div className="leaderboard-controls">
        <div className="tabs">
          {REGIONS.map((r) => (
            <button
              key={r.value}
              className={`tab ${region === r.value ? "active" : ""}`}
               onClick={() => { setRegion(r.value); setPage(1); }}
            >
              {r.label}
            </button>
          ))}
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => exportLeaderboard(currentLeaderboardData, region)}
          disabled={!currentLeaderboardData.length}
          aria-label="Exportar leaderboard a CSV"
        >
          📥 Exportar CSV
        </button>
      </div>

      {error && <ErrorMessage error={error} onRetry={refetch} />}

      {/* Search */}
      {currentLeaderboardData.length > 0 && (
        <div style={{ marginBottom: "var(--space-md)" }}>
          <input
            type="text"
            className="input"
            placeholder="🔍 Buscar jugador..."
            value={search}
            aria-label="Buscar jugador en el leaderboard"
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            style={{ maxWidth: 320 }}
          />
        </div>
      )}

      {/* Leaderboard Table */}
      {loading ? (
        <PageLoader />
      ) : currentLeaderboardData.length > 0 ? (
        <div className="glass-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Jugador</th>
                <th>MMR</th>
                <th>Rango</th>
                <th>Win Rate</th>
                <th>Partidas</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((entry, i) => {
                const wr =
                  entry.matches > 0 ? ((entry.wins / entry.matches) * 100).toFixed(1) : "—";
                return (
                  <tr key={entry.account_id || i} className={i < 3 && page === 1 ? "leaderboard-top" : ""}>
                    <td data-label="#">
                      <span className={`leaderboard-rank ${(page - 1) * PAGE_SIZE + i + 1 <= 3 ? `rank-${(page - 1) * PAGE_SIZE + i + 1}` : ''}`}>{(page - 1) * PAGE_SIZE + i + 1}</span>
                    </td>
                    <td data-label="Jugador" style={{ fontWeight: 600 }}>
                      {entry.steam_name || entry.name || `Jugador #${entry.account_id}`}
                    </td>
                    <td data-label="MMR">
                      <span className="leaderboard-mmr">{entry.mmr || entry.rating || "—"}</span>
                    </td>
                    <td data-label="Rango">
                      {entry.rank_tier !== undefined ? (
                        <span className="badge badge-amber">{entry.rank_tier}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Win Rate">
                      {wr !== "—" ? (
                        <span
                          className={parseFloat(wr) >= 50 ? "positive" : "negative"}
                          style={{ fontWeight: 600 }}
                        >
                          {wr}%
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      data-label="Partidas"
                      style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}
                    >
                      {entry.matches?.toLocaleString() || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">🏆</span>
          <p>No se encontraron datos de leaderboard para esta región</p>
        </div>
      )}
    </div>
  );
}
