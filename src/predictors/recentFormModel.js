import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { eloExpectation, outcomeFromExpectation, clamp } from "../probability/probabilityHelper.js";
import { SourceMetadata } from "../domain/sourceMetadata.js";
import { fmtF1 } from "../probability/format.js";

export class RecentFormModel {
  get name() {
    return "Forma reciente";
  }
  get priority() {
    return 3;
  }

  predict(context) {
    if (context.awayElo == null || context.homeElo == null) {
      return {
        predictorName: this.name,
        predictorPriority: this.priority,
        fixtureId: context.fixture.id,
        homeTeamId: context.homeTeam.id,
        awayTeamId: context.awayTeam.id,
        outcome: OutcomeProbabilities.uniform,
        explanation: "Se necesitan ratings Elo para ambos equipos para hacer esta predicción.",
        drivers: [],
        featuresUsed: [],
        featuresMissing: [],
        sources: [],
        degraded: true,
      };
    }

    const homeFormDelta = RecentFormModel.formDelta(context.homeRecentMatchHistory, context.homeTeam.id);
    const awayFormDelta = RecentFormModel.formDelta(context.awayRecentMatchHistory, context.awayTeam.id);
    const home = context.homeElo.value + homeFormDelta;
    const away = context.awayElo.value + awayFormDelta;
    const expectation = eloExpectation(home, away);
    const outcome = outcomeFromExpectation(expectation, home - away);

    const missingRecentHistory =
      context.homeRecentMatchHistory.length === 0 || context.awayRecentMatchHistory.length === 0;

    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome,
      explanation:
        `Usando Elo más forma reciente cuando está disponible: ${context.homeTeam.name} delta ${fmtF1(homeFormDelta)}, ` +
        `${context.awayTeam.name} delta: ${fmtF1(awayFormDelta)}.`,
      drivers: ["Resultados recientes"],
      featuresUsed: ["Resultados recientes", "Ratings Elo"],
      featuresMissing: missingRecentHistory ? ["historial reciente para uno o ambos equipos"] : [],
      sources: [SourceMetadata.eloRatings, SourceMetadata.historicalResultsCsv],
      degraded: missingRecentHistory,
    };
  }

  static formDelta(recentMatches, teamId) {
    let delta = 0;
    let weight = 1.0;
    const ordered = [...recentMatches].sort((a, b) => b.date.getTime() - a.date.getTime());
    for (const match of ordered) {
      const goalsFor = match.homeTeamId === teamId ? match.homeGoals : match.awayGoals;
      const goalsAgainst = match.homeTeamId === teamId ? match.awayGoals : match.homeGoals;
      const points = goalsFor > goalsAgainst ? 3 : goalsFor === goalsAgainst ? 1 : 0;
      delta += weight * ((points - 0.2) * 18 + clamp(goalsFor - goalsAgainst, -3, 3) * 8);
      weight *= 0.8;
    }
    return clamp(delta, -100, 100);
  }
}
