import { sampleScore } from "../../probability/probabilityHelper.js";

export class MatchSamplerCache {
  constructor(predictPair) {
    this.predictPair = predictPair;
    this.cache = new Map();
  }

  getPrediction(homeId, awayId) {
    const key = `${homeId}|${awayId}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;
    const prediction = this.predictPair(homeId, awayId);
    this.cache.set(key, prediction);
    return prediction;
  }

  sampleScore(homeId, awayId, rng) {
    return MatchSamplerCache.sampleScoreFromPrediction(this.getPrediction(homeId, awayId), rng);
  }

  knockoutWinner(homeId, awayId, rng) {
    const prediction = this.getPrediction(homeId, awayId);
    const score = MatchSamplerCache.sampleScoreFromPrediction(prediction, rng);
    return MatchSamplerCache.resolveKnockoutWinner(homeId, awayId, prediction, score, rng);
  }

  static sampleScoreFromPrediction(prediction, rng) {
    const final = prediction.bestPrediction;
    if (final.scoreline != null) return sampleScore(final.scoreline, rng);
    const roll = rng.nextDouble();
    const outcome = final.outcome;
    if (roll < outcome.homeWin) return { home: 1, away: 0 };
    if (roll < outcome.homeWin + outcome.draw) return { home: 1, away: 1 };
    return { home: 0, away: 1 };
  }

  static resolveKnockoutWinner(homeId, awayId, prediction, score, rng) {
    if (score.home > score.away) return homeId;
    if (score.away > score.home) return awayId;
    const outcome = prediction.bestPrediction.outcome;
    const decisive = outcome.homeWin + outcome.awayWin;
    const pHome = decisive > 0 ? outcome.homeWin / decisive : 0.5;
    return rng.nextDouble() < pHome ? homeId : awayId;
  }
}
