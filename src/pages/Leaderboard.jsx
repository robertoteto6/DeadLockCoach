import { useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import useDebounce from "../hooks/useDebounce";
import {
  getLeaderboard,
  getLeaderboardByHero,
  getHeroImageUrl,
} from "../api/deadlockApi";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { exportLeaderboard } from "../utils/exportData";
import { asArray, asNamedEntityList } from "../utils/shared";
import { fuzzySearch } from "../utils/fuzzySearch";
import "./Leaderboard.css";

const REGIONS = [
  { value: "Europe", label: "🇪🇺 Europa" },
  { value: "NorthAmerica", label: "🇺🇸 Norteamérica" },
  { value: "SouthAmerica", label: "🌎 Sudamérica" },
  { value: "Asia", label: "🌏 Asia" },
  { value: "Oceania", label: "🌏 Oceanía" },
];

const PAGE_SIZE = 25;

function getEntryName(entry) {
  return (
    entry?.account_name ||
    entry?.steam_name ||
    entry?.name ||
    entry?.personaname ||
    ""
  );
}

function getEntryAccountId(entry) {
  const id = entry?.account_id ?? entry?.accountId ?? entry?.steam_id;
  return id != null && id !== "" ? String(id) : null;
}

export default function Leaderboard() {
  const [region, setRegion] = useState("Europe");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [heroSearch, setHeroSearch] = useState("");
  const debouncedHeroSearch = useDebounce(heroSearch, 200);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState("global"); // 'global' or 'hero'
  const [selectedHero, setSelectedHero] = useState("");

  const { heroes, heroesList, heroMap, heroesLoading } = useData();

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
    if (Array.isArray(heroesList) && heroesList.length > 0) return heroesList;
    return asNamedEntityList(heroes);
  }, [heroesList, heroes]);

  const filteredHeroList = useMemo(() => {
    if (!debouncedHeroSearch.trim()) return heroList;
    return fuzzySearch(debouncedHeroSearch, heroList, (hero) => hero.name);
  }, [heroList, debouncedHeroSearch]);

  const currentLeaderboard = viewMode === "hero" ? heroLeaderboard : leaderboard;
  const currentLeaderboardData = useMemo(
    () => asArray(currentLeaderboard),
    [currentLeaderboard]
  );
  const loading = viewMode === "hero" ? heroLoading || heroesLoading : globalLoading;
  const error = viewMode === "hero" ? heroError : globalError;
  const refetch = viewMode === "hero" ? refetchHero : refetchGlobal;

  const filteredLeaderboard = useMemo(() => {
    if (!debouncedSearch.trim()) return currentLeaderboardData;
    const q = debouncedSearch.toLowerCase();
    return currentLeaderboardData.filter((entry) => {
      const name = getEntryName(entry).toLowerCase();
      const accountId = getEntryAccountId(entry);
      return name.includes(q) || (accountId && accountId.includes(q));
    });
  }, [currentLeaderboardData, debouncedSearch]);

  const totalPages = Math.ceil(filteredLeaderboard.length / PAGE_SIZE);
  // Clamp page to valid range so filter changes never show an empty page
  const currentPage = Math.min(Math.max(1, page), Math.max(totalPages, 1));
  const paginatedData = useMemo(
    () =>
      filteredLeaderboard.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredLeaderboard, currentPage]
  );

  const selectedHeroData = selectedHero ? heroMap[selectedHero] : null;

  const setViewGlobal = () => {
    setViewMode("global");
    setSelectedHero("");
    setHeroSearch("");
    setPage(1);
  };

  const setViewHero = () => {
    setViewMode("hero");
    setPage(1);
  };

  const handleRegionChange = (value) => {
    setRegion(value);
    setPage(1);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleSelectHero = (heroId) => {
    setSelectedHero(heroId);
    setPage(1);
  };

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Leaderboard" }]} />
      <div className="page-header">
        <h1>🏆 Leaderboard</h1>
        <p>Clasificación global de los mejores jugadores de Deadlock.</p>
      </div>

      <div className="tabs leaderboard-view-tabs">
        <button
          type="button"
          className={`tab ${viewMode === "global" ? "active" : ""}`}
          onClick={setViewGlobal}
        >
          🌍 Global
        </button>
        <button
          type="button"
          className={`tab ${viewMode === "hero" ? "active" : ""}`}
          onClick={setViewHero}
        >
          🦸 Por Héroe
        </button>
      </div>

      {viewMode === "hero" && (
        <div className="glass-card hero-selector">
          <label className="hero-selector-label" htmlFor="leaderboard-hero-search">
            Selecciona un héroe para ver su leaderboard específico:
          </label>
          <input
            id="leaderboard-hero-search"
            type="search"
            className="input leaderboard-hero-search"
            placeholder="🔍 Filtrar héroes..."
            value={heroSearch}
            onChange={(e) => setHeroSearch(e.target.value)}
            aria-label="Filtrar héroes del leaderboard"
          />
          {selectedHeroData && (
            <p className="hero-selector-selected">
              Seleccionado: <strong>{selectedHeroData.name}</strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleSelectHero("")}
              >
                Quitar
              </button>
            </p>
          )}
          <div className="hero-select-grid">
            {filteredHeroList.map((hero) => (
              <button
                key={hero.id}
                type="button"
                className={`hero-select-btn ${String(selectedHero) === String(hero.id) ? "active" : ""}`}
                onClick={() => handleSelectHero(hero.id)}
                aria-pressed={String(selectedHero) === String(hero.id)}
              >
                <ImageWithFallback
                  src={getHeroImageUrl(hero)}
                  alt=""
                  fallbackIcon="⚔️"
                  className="hero-select-img"
                />
                <span>{hero.name}</span>
              </button>
            ))}
          </div>
          {filteredHeroList.length === 0 && (
            <p className="leaderboard-empty-inline">No hay héroes que coincidan con la búsqueda.</p>
          )}
        </div>
      )}

      <div className="leaderboard-controls">
        <div className="tabs">
          {REGIONS.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`tab ${region === r.value ? "active" : ""}`}
              onClick={() => handleRegionChange(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => exportLeaderboard(filteredLeaderboard, region)}
          disabled={!filteredLeaderboard.length}
          aria-label="Exportar leaderboard a CSV"
        >
          📥 Exportar CSV
        </button>
      </div>

      {error && <ErrorMessage error={error} onRetry={refetch} />}

      {viewMode === "hero" && !selectedHero && !loading && (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            🦸
          </span>
          <p>Elige un héroe para ver su ranking regional.</p>
        </div>
      )}

      {currentLeaderboardData.length > 0 && (
        <div className="leaderboard-search-row">
          <input
            type="search"
            className="input leaderboard-search-input"
            placeholder="🔍 Buscar jugador o ID..."
            value={search}
            aria-label="Buscar jugador en el leaderboard"
            onChange={(e) => handleSearchChange(e.target.value)}
          />
          {debouncedSearch && (
            <span className="leaderboard-search-count">
              {filteredLeaderboard.length} resultado
              {filteredLeaderboard.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : currentLeaderboardData.length > 0 && filteredLeaderboard.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            🔍
          </span>
          <p>No hay jugadores que coincidan con “{debouncedSearch}”.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleSearchChange("")}>
            Limpiar búsqueda
          </button>
        </div>
      ) : currentLeaderboardData.length > 0 ? (
        <div className="glass-card">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Jugador</th>
                <th scope="col">Insignia</th>
                <th scope="col">Rango competitivo</th>
                <th scope="col">Héroes destacados</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((entry, i) => {
                const displayedRank =
                  Number(entry.rank) || (currentPage - 1) * PAGE_SIZE + i + 1;
                const topHeroes = Array.isArray(entry.top_hero_ids)
                  ? entry.top_hero_ids.map((id) => heroMap[id]).filter(Boolean).slice(0, 3)
                  : [];
                const competitiveRank =
                  entry.ranked_rank !== null && entry.ranked_rank !== undefined
                    ? `${entry.ranked_rank}${
                        entry.ranked_subrank !== null && entry.ranked_subrank !== undefined
                          ? ` · ${entry.ranked_subrank}`
                          : ""
                      }`
                    : "—";
                const displayName = getEntryName(entry) || "Jugador anónimo";
                const accountId = getEntryAccountId(entry);
                const rowKey = `${accountId || displayName}-${entry.rank ?? "sin-rango"}-${i}`;

                return (
                  <tr
                    key={rowKey}
                    className={displayedRank <= 3 ? "leaderboard-top" : ""}
                  >
                    <td data-label="#">
                      <span
                        className={`leaderboard-rank ${
                          displayedRank <= 3 ? `rank-${displayedRank}` : ""
                        }`}
                      >
                        {displayedRank}
                      </span>
                    </td>
                    <td data-label="Jugador" className="leaderboard-player-cell">
                      {accountId ? (
                        <Link
                          to={`/profile?id=${encodeURIComponent(accountId)}`}
                          className="leaderboard-player-link"
                          title={`Ver perfil de ${displayName}`}
                        >
                          {displayName}
                        </Link>
                      ) : (
                        displayName
                      )}
                    </td>
                    <td data-label="Insignia">
                      {entry.badge_level !== null && entry.badge_level !== undefined ? (
                        <span className="badge badge-amber">Nivel {entry.badge_level}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Rango competitivo">
                      <span className="leaderboard-mmr">{competitiveRank}</span>
                    </td>
                    <td data-label="Héroes destacados">
                      {topHeroes.length > 0 ? (
                        <div className="leaderboard-top-heroes">
                          {topHeroes.map((hero) => (
                            <ImageWithFallback
                              key={hero.id}
                              src={getHeroImageUrl(hero)}
                              alt={hero.name}
                              title={hero.name}
                              fallbackIcon="⚔️"
                              className="leaderboard-top-hero-img"
                            />
                          ))}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      ) : viewMode === "global" || selectedHero ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            🏆
          </span>
          <p>No se encontraron datos de leaderboard para esta región</p>
        </div>
      ) : null}
    </div>
  );
}
