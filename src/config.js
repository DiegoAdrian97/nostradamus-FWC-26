
try {
  if (typeof process.loadEnvFile === "function") process.loadEnvFile();
} catch {
}

function envNumber(key, fallback) {
  const raw = process.env[key];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function envBool(key, fallback) {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  return raw === "true" || raw === "1";
}

export function loadConfig() {
  return {
    simulationCount: envNumber("SIMULATION_COUNT", 10000),
    simulationSeed: process.env.SIMULATION_SEED ? Number(process.env.SIMULATION_SEED) : 2026,
    recentResultCount: envNumber("RECENT_RESULT_COUNT", 8),
    goalModelYearsWindow: envNumber("GOAL_MODEL_YEARS_WINDOW", 4),

    apiFootballBaseUrl: process.env.APIFOOTBALL_BASE_URL ?? "https://v3.football.api-sports.io/",
    apiFootballApiKey: process.env.APIFOOTBALL_API_KEY ?? null,
    apiFootballLeagueId: envNumber("APIFOOTBALL_LEAGUE_ID", 1),
    apiFootballSeason: envNumber("APIFOOTBALL_SEASON", 2026),

    rankingRefreshOnStartup: envBool("RANKING_REFRESH_ON_STARTUP", false),
    openRouterApiKey: process.env.OPENROUTER_API_KEY ?? null,
    openRouterModel: process.env.OPENROUTER_MODEL ?? "openai/gpt-4o-mini",
  };
}

export const DataFiles = Object.freeze({
  groupsCsv: "wc2026_groups.csv",
  eloCsv: "elo_snapshot.csv",
  fifaRankingsCsv: "fifa_rankings.csv",
  historicalResultsCsv: "historical_results.csv",
  goalscorersCsv: "goalscorers.csv",
});
