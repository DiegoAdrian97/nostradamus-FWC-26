import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { eloExpectation, outcomeFromExpectation } from "../probability/probabilityHelper.js";
import { SourceMetadata } from "../domain/sourceMetadata.js";
import { fmtSigned } from "../probability/format.js";

export class EloModel {
  get name() {
    return "Elo";
  }
  get priority() {
    return 2;
  }

  predict(context) {
    if (context.homeElo == null || context.awayElo == null) {
      return {
        predictorName: this.name,
        predictorPriority: this.priority,
        fixtureId: context.fixture.id,
        homeTeamId: context.homeTeam.id,
        awayTeamId: context.awayTeam.id,
        outcome: OutcomeProbabilities.uniform,
        explanation: "Faltan ratings Elo para uno o ambos equipos.",
        drivers: [],
        featuresUsed: [],
        featuresMissing: [],
        sources: [],
        degraded: true,
      };
    }

    const expected = eloExpectation(context.homeElo.value, context.awayElo.value);
    const diff = context.homeElo.value - context.awayElo.value;
    const outcome = outcomeFromExpectation(expected, diff);

    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome,
      explanation:
        `Eloquehay: basado en Elo ${context.homeElo.value} para ${context.homeTeam.name} ` +
        `y ${context.awayElo.value} para ${context.awayTeam.name}.`,
      drivers: [`Diferencia Elo: ${fmtSigned(diff)}`],
      featuresUsed: ["Elo del equipo A", "Elo del equipo B"],
      featuresMissing: [],
      sources: [SourceMetadata.eloRatings],
      degraded: false,
    };
  }
}
