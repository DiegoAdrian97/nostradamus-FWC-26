import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";

export class NullModel {
  get name() {
    return "Modelo base";
  }
  get priority() {
    return 0;
  }

  predict(context) {
    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome: OutcomeProbabilities.uniform,
      expectedHomeGoals: null,
      expectedAwayGoals: null,
      scoreline: null,
      mostLikelyScore: null,
      explanation: "Probabilidad uniforme sin señales adicionales.",
      drivers: [],
      featuresUsed: [],
      featuresMissing: [],
      sources: [],
      degraded: false,
    };
  }
}
