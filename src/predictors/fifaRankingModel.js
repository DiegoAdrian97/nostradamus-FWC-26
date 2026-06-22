import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { eloExpectation, outcomeFromExpectation } from "../probability/probabilityHelper.js";
import { SourceMetadata } from "../domain/sourceMetadata.js";
import { fmt0, fmtSigned } from "../probability/format.js";

export class FifaRankingModel {
  get name() {
    return "Ranking FIFA";
  }
  get priority() {
    return 1;
  }

  predict(context) {
    const home = context.homeFifaRank;
    const away = context.awayFifaRank;
    if (home == null || away == null) {
      return {
        predictorName: this.name,
        predictorPriority: this.priority,
        fixtureId: context.fixture.id,
        homeTeamId: context.homeTeam.id,
        awayTeamId: context.awayTeam.id,
        outcome: OutcomeProbabilities.uniform,
        explanation: "Faltan datos de ranking FIFA para uno o ambos equipos.",
        drivers: [],
        featuresUsed: [],
        featuresMissing: [],
        sources: [],
        degraded: true,
      };
    }

    const diff = home.value - away.value;
    const expected = eloExpectation(home.value, away.value);
    const outcome = outcomeFromExpectation(expected, diff);

    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome,
      explanation: `Basado en puntos de ranking FIFA: ${context.homeTeam.name} ${fmt0(home.value)}, ${context.awayTeam.name} ${fmt0(away.value)}.`,
      drivers: [`Diferencia de puntos FIFA: ${fmtSigned(diff)}`],
      featuresUsed: ["Puntos FIFA del equipo A", "Puntos FIFA del equipo B"],
      featuresMissing: [],
      sources: [SourceMetadata.fifaRankings],
      degraded: false,
    };
  }
}
