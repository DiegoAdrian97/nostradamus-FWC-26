import { poissonScoreline, clamp } from "../probability/probabilityHelper.js";
import { roundHalfToEven } from "../probability/rounding.js";
import { SourceMetadata } from "../domain/sourceMetadata.js";
import { fmt2 } from "../probability/format.js";

function defaultGoalStrength() {
  return { attack: 1, defenseVulnerability: 1, matches: 0 };
}

function addYears(date, years) {
  const targetYear = date.getUTCFullYear() + years;
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const maxDay = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  const result = new Date(date.getTime());
  result.setUTCFullYear(targetYear, month, clampedDay);
  return result;
}

const DAYS_PER_YEAR = 365.25;
const MS_PER_DAY = 86_400_000;

const DEFAULT_AVERAGE_GOALS = 1.25;
const PRIOR_MATCHES = 2.0;
const GOAL_SCALE = 1.1;
const LOW_SCORE_RHO = 0.0;
const HOME_ADVANTAGE_MULTIPLIER = 1.08;
const GOAL_STRENGTH_MIN = 0.25;
const GOAL_STRENGTH_MAX = 3.5;
const MINIMUM_TEAM_MATCHES = 3;
const ITERATIONS = 8;

export class GoalModel {
  constructor(results, yearsWindow = 8) {
    this.yearsWindow = yearsWindow;
    const fit = GoalModel.fit(results, yearsWindow);
    this.strengths = fit.strengths;
    this.avgGoals = fit.avgGoals;
    this.matchesUsed = fit.matchesUsed;
  }

  get name() {
    return "Modelo de goles (Poisson)";
  }
  get priority() {
    return 4;
  }

  predict(context) {
    const { home: homeGoals, away: awayGoals, degraded } = this.expectedGoals(context);
    const scoreline = this.buildScoreline(homeGoals, awayGoals);
    const mostLikely = scoreline.mostLikelyScoreline();

    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome: scoreline.toOutcome(),
      expectedHomeGoals: roundHalfToEven(homeGoals, 2),
      expectedAwayGoals: roundHalfToEven(awayGoals, 2),
      scoreline,
      mostLikelyScore: mostLikely,
      explanation: `Goles esperados: ${context.homeTeam.name} ${fmt2(homeGoals)} - ${fmt2(awayGoals)} ${context.awayTeam.name}, ajustado con ${this.matchesUsed} resultados históricos en una ventana de ${this.yearsWindow} años.`,
      drivers: [`Marcador más probable: ${mostLikely.home}-${mostLikely.away}`],
      featuresUsed: [
        "Fuerza de ataque ajustada por rival",
        "Vulnerabilidad defensiva ajustada por rival",
        "Grilla de marcadores Dixon-Coles",
      ],
      featuresMissing: degraded ? ["historial de goles suficiente para ambos equipos"] : [],
      sources: [SourceMetadata.historicalResultsCsv],
      degraded,
    };
  }

  expectedGoals(context) {
    const home = this.strengths.get(context.homeTeam.id);
    const away = this.strengths.get(context.awayTeam.id);
    const hasHome = home !== undefined;
    const hasAway = away !== undefined;
    const h = home ?? defaultGoalStrength();
    const a = away ?? defaultGoalStrength();

    const degraded =
      !hasHome || !hasAway || h.matches < MINIMUM_TEAM_MATCHES || a.matches < MINIMUM_TEAM_MATCHES;

    let homeGoals = this.avgGoals * h.attack * a.defenseVulnerability * GOAL_SCALE;
    const awayGoals = this.avgGoals * a.attack * h.defenseVulnerability * GOAL_SCALE;
    if (!context.fixture.neutralVenue) {
      homeGoals *= HOME_ADVANTAGE_MULTIPLIER;
    }

    return {
      home: clamp(homeGoals, 0.1, 5.5),
      away: clamp(awayGoals, 0.1, 5.5),
      degraded,
    };
  }

  buildScoreline(homeGoals, awayGoals) {
    return poissonScoreline(homeGoals, awayGoals, 8, LOW_SCORE_RHO);
  }

  static shrinkToNeutral(value, weight) {
    return clamp(
      (value * weight + PRIOR_MATCHES) / (weight + PRIOR_MATCHES),
      GOAL_STRENGTH_MIN,
      GOAL_STRENGTH_MAX
    );
  }

  static normalizeMean(values) {
    if (values.size === 0) return;
    let sum = 0;
    for (const v of values.values()) sum += v;
    const mean = sum / values.size;
    if (mean <= 0) return;
    for (const key of [...values.keys()]) values.set(key, values.get(key) / mean);
  }

  static fit(results, yearsWindow) {
    if (results.length === 0) {
      return { strengths: new Map(), avgGoals: DEFAULT_AVERAGE_GOALS, matchesUsed: 0 };
    }

    let latest = results[0].date;
    for (const r of results) if (r.date.getTime() > latest.getTime()) latest = r.date;

    const cutoff = yearsWindow > 0 ? addYears(latest, -yearsWindow) : new Date(-8.64e15);
    let window = results.filter((r) => r.date.getTime() >= cutoff.getTime());
    if (window.length === 0) window = [...results];

    const teams = [];
    const teamSeen = new Set();
    for (const r of window) {
      for (const t of [r.homeTeamId, r.awayTeamId]) {
        if (!teamSeen.has(t)) {
          teamSeen.add(t);
          teams.push(t);
        }
      }
    }

    let attacks = new Map(teams.map((t) => [t, 1.0]));
    let vulnerabilities = new Map(teams.map((t) => [t, 1.0]));
    const matches = new Map(teams.map((t) => [t, 0]));

    for (const result of window) {
      matches.set(result.homeTeamId, matches.get(result.homeTeamId) + 1);
      matches.set(result.awayTeamId, matches.get(result.awayTeamId) + 1);
    }

    const weighted = window.map((r) => {
      const yearsAgo = Math.max(0, (latest.getTime() - r.date.getTime()) / MS_PER_DAY / DAYS_PER_YEAR);
      return { result: r, weight: Math.pow(0.75, yearsAgo) };
    });

    let totalWeight = 0;
    for (const w of weighted) totalWeight += w.weight;
    let avg;
    if (totalWeight <= 0) {
      avg = DEFAULT_AVERAGE_GOALS;
    } else {
      let acc = 0;
      for (const w of weighted) acc += w.weight * (w.result.homeGoals + w.result.awayGoals);
      avg = acc / (2.0 * totalWeight);
    }
    avg = clamp(avg, 0.6, 2.4);

    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const nextAttacks = new Map();
      const nextVulnerabilities = new Map();

      for (const team of teams) {
        let goalsFor = 0;
        let attackExpected = 0;
        let goalsAgainst = 0;
        let defenseExpected = 0;
        let teamWeight = 0;

        for (const { result, weight } of weighted) {
          if (result.homeTeamId === team) {
            goalsFor += weight * result.homeGoals;
            attackExpected += weight * avg * vulnerabilities.get(result.awayTeamId);
            goalsAgainst += weight * result.awayGoals;
            defenseExpected += weight * avg * attacks.get(result.awayTeamId);
            teamWeight += weight;
          } else if (result.awayTeamId === team) {
            goalsFor += weight * result.awayGoals;
            attackExpected += weight * avg * vulnerabilities.get(result.homeTeamId);
            goalsAgainst += weight * result.homeGoals;
            defenseExpected += weight * avg * attacks.get(result.homeTeamId);
            teamWeight += weight;
          }
        }

        const rawAttack = attackExpected <= 0 ? 1.0 : goalsFor / attackExpected;
        const rawVulnerability = defenseExpected <= 0 ? 1.0 : goalsAgainst / defenseExpected;
        nextAttacks.set(team, GoalModel.shrinkToNeutral(rawAttack, teamWeight));
        nextVulnerabilities.set(team, GoalModel.shrinkToNeutral(rawVulnerability, teamWeight));
      }

      GoalModel.normalizeMean(nextAttacks);
      GoalModel.normalizeMean(nextVulnerabilities);
      attacks = nextAttacks;
      vulnerabilities = nextVulnerabilities;
    }

    const map = new Map();
    for (const team of teams) {
      map.set(team, {
        attack: clamp(attacks.get(team), GOAL_STRENGTH_MIN, GOAL_STRENGTH_MAX),
        defenseVulnerability: clamp(vulnerabilities.get(team), GOAL_STRENGTH_MIN, GOAL_STRENGTH_MAX),
        matches: matches.get(team),
      });
    }

    return { strengths: map, avgGoals: avg, matchesUsed: window.length };
  }
}
