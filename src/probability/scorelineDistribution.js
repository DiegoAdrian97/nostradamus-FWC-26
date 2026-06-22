import { OutcomeProbabilities } from "./outcomeProbabilities.js";

export class ScorelineDistribution {
  constructor(maxGoals, matrix) {
    this.maxGoals = maxGoals;
    this.matrix = matrix;
  }

  probability(home, away) {
    if (home <= this.maxGoals && away <= this.maxGoals) {
      return this.matrix[home][away];
    }
    return 0;
  }

  toOutcome() {
    let homeWin = 0;
    let draw = 0;
    let awayWin = 0;
    for (let h = 0; h <= this.maxGoals; h++) {
      for (let a = 0; a <= this.maxGoals; a++) {
        const p = this.matrix[h][a];
        if (h > a) homeWin += p;
        else if (h === a) draw += p;
        else awayWin += p;
      }
    }
    return new OutcomeProbabilities(homeWin, draw, awayWin).normalize();
  }

  mostLikelyScoreline() {
    let bestHome = 0;
    let bestAway = 0;
    let bestProbability = -1.0;
    for (let h = 0; h <= this.maxGoals; h++) {
      for (let a = 0; a <= this.maxGoals; a++) {
        if (this.matrix[h][a] > bestProbability) {
          bestHome = h;
          bestAway = a;
          bestProbability = this.matrix[h][a];
        }
      }
    }
    return { home: bestHome, away: bestAway };
  }
}
