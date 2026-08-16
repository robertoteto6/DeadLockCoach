import { useState, useMemo } from "react";
import { useAchievements, ACHIEVEMENTS } from "../hooks/useAchievements";
import { useData } from "../context/DataContext";
import Breadcrumb from "../components/common/Breadcrumb";
import { asArray } from "../utils/shared";
import { TrophyIcon } from "../components/common/Icon";
import "./Achievements.css";

export default function Achievements() {
  const {
    achievements: unlockedIds,
    stats,
    getAchievementProgress,
    getCompletionPercentage,
  } = useAchievements();

  const { heroes, heroesList } = useData();
  const totalHeroCount = useMemo(() => {
    if (Array.isArray(heroesList) && heroesList.length > 0) return heroesList.length;
    if (!heroes) return 0;
    return asArray(heroes).filter((h) => h?.id != null).length;
  }, [heroes, heroesList]);

  const [activeTab, setActiveTab] = useState("all");

  const completionPercentage = getCompletionPercentage();

  // Categorize achievements
  const categorizedAchievements = useMemo(() => {
    return ACHIEVEMENTS.map((def) => {
      const isUnlocked = unlockedIds.includes(def.id);
      const progress = getAchievementProgress(def.id);
      return {
        ...def,
        isUnlocked,
        progress,
      };
    });
  }, [unlockedIds, getAchievementProgress]);

  const filteredAchievements = useMemo(() => {
    if (activeTab === "completed") {
      return categorizedAchievements.filter((a) => a.isUnlocked);
    }
    if (activeTab === "in-progress") {
      return categorizedAchievements.filter((a) => !a.isUnlocked);
    }
    return categorizedAchievements;
  }, [categorizedAchievements, activeTab]);

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Logros" }]} />
      
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <TrophyIcon className="catalog-title-icon" />
            Logros
          </h1>
          <p>Supera desafíos en la app para mejorar tu nivel como entrenador de Deadlock.</p>
        </div>
      </div>

      {/* Progress Header Card */}
      <div className="glass-card achievement-progress-card glow-amber">
        <div className="progress-card-info">
          <div>
            <h3>Nivel de Entrenador</h3>
            <p className="completion-stats">
              Has completado <strong>{unlockedIds.length}</strong> de{" "}
              <strong>{ACHIEVEMENTS.length}</strong> logros disponibles.
            </p>
          </div>
          <div className="progress-percentage-display">
            {completionPercentage.toFixed(0)}%
          </div>
        </div>
        <div className="progress-bar-container" role="progressbar" aria-valuenow={completionPercentage} aria-valuemin="0" aria-valuemax="100">
          <div
            className="progress-bar-fill"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
      </div>

      {/* Main Grid: Left is Achievements grid with tabs, Right is Stats dashboard */}
      <div className="achievements-layout-grid">
        {/* Achievements Section */}
        <div className="achievements-section">
          <div className="tabs-header-row">
            <div className="tabs">
              <button
                className={`tab ${activeTab === "all" ? "active" : ""}`}
                onClick={() => setActiveTab("all")}
                aria-label="Ver todos los logros"
              >
                Todos ({ACHIEVEMENTS.length})
              </button>
              <button
                className={`tab ${activeTab === "completed" ? "active" : ""}`}
                onClick={() => setActiveTab("completed")}
                aria-label="Ver logros completados"
              >
                Completados ({unlockedIds.length})
              </button>
              <button
                className={`tab ${activeTab === "in-progress" ? "active" : ""}`}
                onClick={() => setActiveTab("in-progress")}
                aria-label="Ver logros en progreso"
              >
                En Proceso ({ACHIEVEMENTS.length - unlockedIds.length})
              </button>
            </div>
          </div>

          <div className="achievements-grid">
            {filteredAchievements.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">🏆</span>
                <p>No se encontraron logros en esta categoría</p>
              </div>
            ) : (
              filteredAchievements.map((achievement) => (
                <div
                  key={achievement.id}
                  className={`achievement-card glass-card ${achievement.isUnlocked ? "unlocked glow-cyan" : "locked"}`}
                >
                  <div className="achievement-badge-container">
                    <span className="achievement-badge-icon" role="img" aria-label={achievement.name}>
                      {achievement.icon}
                    </span>
                    {achievement.isUnlocked && (
                      <span className="achievement-unlocked-tick" aria-label="Desbloqueado">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="achievement-card-content">
                    <h4 className="achievement-name">{achievement.name}</h4>
                    <p className="achievement-description">{achievement.description}</p>
                    
                    {/* Progress Bar for Locked Achievements */}
                    {!achievement.isUnlocked && achievement.progress && (
                      <div className="achievement-card-progress">
                        <div className="achievement-progress-labels">
                          <span>Progreso</span>
                          <span>
                            {Math.round(achievement.progress.current)} / {achievement.progress.target}
                          </span>
                        </div>
                        <div className="achievement-mini-bar">
                          <div
                            className="achievement-mini-bar-fill"
                            style={{ width: `${Math.min(100, achievement.progress.percentage)}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {achievement.isUnlocked && (
                      <span className="achievement-status-tag">Completado</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Statistics Dashboard Section */}
        <div className="stats-sidebar-section">
          <div className="glass-card stats-dashboard-card">
            <h3>📈 Estadísticas del Entrenador</h3>
            <p className="stats-dashboard-subtitle">
              Métricas e interacciones registradas a lo largo de tus sesiones.
            </p>
            
            <div className="stats-list">
              <div className="stat-row-item">
                <span className="stat-icon">🔍</span>
                <span className="stat-label">Búsquedas Totales</span>
                <span className="stat-value">{stats.totalSearches}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">⭐</span>
                <span className="stat-label">Favoritos Añadidos</span>
                <span className="stat-value">{stats.totalFavorites}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🗺️</span>
                <span className="stat-label">Héroes Únicos Vistos</span>
                <span className="stat-value">{stats.uniqueHeroesViewed} / {totalHeroCount || '...'}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">📋</span>
                <span className="stat-label">Presets Creados</span>
                <span className="stat-value">{stats.presetsCreated}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">⚖️</span>
                <span className="stat-label">Comparaciones</span>
                <span className="stat-value">{stats.comparisonsMade}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🏷️</span>
                <span className="stat-label">Etiquetas Creadas</span>
                <span className="stat-value">{stats.tagsCreated}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🛡️</span>
                <span className="stat-label">Asesorías Counter-Pick</span>
                <span className="stat-value">{stats.counterPickUses}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">👤</span>
                <span className="stat-label">Perfiles Vistos</span>
                <span className="stat-value">{stats.profilesViewed}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🔧</span>
                <span className="stat-label">Builds Vistos</span>
                <span className="stat-value">{stats.buildsViewed}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🦉</span>
                <span className="stat-label">Uso Nocturno</span>
                <span className="stat-value">{stats.nightUsage ? "Sí 🦉" : "No"}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🔥</span>
                <span className="stat-label">Racha de Sesiones</span>
                <span className="stat-value">{stats.sessionStreak} días</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">💻</span>
                <span className="stat-label">Sesiones Iniciadas</span>
                <span className="stat-value">{stats.sessionsStarted}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
