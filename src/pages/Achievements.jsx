import { useState, useMemo } from "react";
import { useAchievements, ACHIEVEMENTS } from "../hooks/useAchievements";
import { useData } from "../context/DataContext";
import Breadcrumb from "../components/common/Breadcrumb";
import { asArray } from "../utils/shared";
import { StarIcon } from "../components/common/Icon";
import { useI18n } from "../i18n/I18nProvider";
import "./Achievements.css";

export default function Achievements() {
  const { t } = useI18n();
  const { heroes, heroesList } = useData();
  const totalHeroCount = useMemo(() => {
    if (Array.isArray(heroesList) && heroesList.length > 0) return heroesList.length;
    if (!heroes) return 0;
    return asArray(heroes).filter((h) => h?.id != null).length;
  }, [heroes, heroesList]);

  const {
    achievements: unlockedIds,
    stats,
    getAchievementProgress,
    getCompletionPercentage,
  } = useAchievements({ heroCount: totalHeroCount });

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
      <Breadcrumb items={[{ label: t("nav.achievements") }]} />
      
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <StarIcon className="catalog-title-icon" />
            {t("achievements.title")}
          </h1>
          <p>{t("achievements.subtitle")}</p>
        </div>
      </div>

      {/* Progress Header Card */}
      <div className="glass-card achievement-progress-card glow-amber">
        <div className="progress-card-info">
          <div>
            <h3>{t("achievements.coachLevel")}</h3>
            <p className="completion-stats">
              {t("achievements.completedOf", { unlocked: unlockedIds.length, total: ACHIEVEMENTS.length })}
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
            <div className="tabs" role="tablist" aria-label={t("achievements.filter")}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "all"}
                className={`tab ${activeTab === "all" ? "active" : ""}`}
                onClick={() => setActiveTab("all")}
              >
                {t("achievements.all", { count: ACHIEVEMENTS.length })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "completed"}
                className={`tab ${activeTab === "completed" ? "active" : ""}`}
                onClick={() => setActiveTab("completed")}
              >
                {t("achievements.completed", { count: unlockedIds.length })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "in-progress"}
                className={`tab ${activeTab === "in-progress" ? "active" : ""}`}
                onClick={() => setActiveTab("in-progress")}
              >
                {t("achievements.inProgress", { count: ACHIEVEMENTS.length - unlockedIds.length })}
              </button>
            </div>
          </div>

          <div className="achievements-grid">
            {filteredAchievements.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">🏆</span>
                <p>{t("achievements.empty")}</p>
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
                      <span className="achievement-unlocked-tick" aria-label={t("achievements.unlockedAria")}>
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
            <h3>{t("achievements.statsTitle")}</h3>
            <p className="stats-dashboard-subtitle">
              {t("achievements.statsSubtitle")}
            </p>
            
            <div className="stats-list">
              <div className="stat-row-item">
                <span className="stat-icon">🔍</span>
                <span className="stat-label">{t("achievements.totalSearches")}</span>
                <span className="stat-value">{stats.totalSearches}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">⭐</span>
                <span className="stat-label">{t("achievements.favoritesAdded")}</span>
                <span className="stat-value">{stats.totalFavorites}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🗺️</span>
                <span className="stat-label">{t("achievements.uniqueHeroes")}</span>
                <span className="stat-value">{stats.uniqueHeroesViewed} / {totalHeroCount || '...'}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">📋</span>
                <span className="stat-label">{t("achievements.presetsCreated")}</span>
                <span className="stat-value">{stats.presetsCreated}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">⚖️</span>
                <span className="stat-label">{t("achievements.comparisons")}</span>
                <span className="stat-value">{stats.comparisonsMade}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🏷️</span>
                <span className="stat-label">{t("achievements.tagsCreated")}</span>
                <span className="stat-value">{stats.tagsCreated}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🛡️</span>
                <span className="stat-label">{t("achievements.counterUses")}</span>
                <span className="stat-value">{stats.counterPickUses}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">👤</span>
                <span className="stat-label">{t("achievements.profilesViewed")}</span>
                <span className="stat-value">{stats.profilesViewed}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🔧</span>
                <span className="stat-label">{t("achievements.buildsViewed")}</span>
                <span className="stat-value">{stats.buildsViewed}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🦉</span>
                <span className="stat-label">{t("achievements.nightUsage")}</span>
                <span className="stat-value">{stats.nightUsage ? t("achievements.nightYes") : t("common.no")}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">🔥</span>
                <span className="stat-label">{t("achievements.sessionStreak")}</span>
                <span className="stat-value">{t("achievements.days", { count: stats.sessionStreak })}</span>
              </div>
              <div className="stat-row-item">
                <span className="stat-icon">💻</span>
                <span className="stat-label">{t("achievements.sessionsStarted")}</span>
                <span className="stat-value">{stats.sessionsStarted}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
