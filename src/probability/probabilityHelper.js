import { OutcomeProbabilities } from "./outcomeProbabilities.js";
import { ScorelineDistribution } from "./scorelineDistribution.js";

export function eloExpectation(a, b) {
  return 1.0 / (1.0 + Math.pow(10, (b - a) / 400.0));
}

export function outcomeFromExpectation(expectedHome, strengthGap) {
  const closenessGap = Math.abs(strengthGap);
  let drawProbability = 0.3 * Math.exp(-closenessGap / 550.0) + 0.08;
  drawProbability = clamp(drawProbability, 0.08, 0.34);
  const remainingProbability = 1.0 - drawProbability;

  return new OutcomeProbabilities(
    expectedHome * remainingProbability,
    drawProbability,
    remainingProbability * (1.0 - expectedHome)
  ).normalize();
}

export function poissonScoreline(lambdaHome, lambdaAway, maxGoals = 8, lowScoreRho = -0.06) {
  lambdaHome = clamp(lambdaHome, 0.05, 6.0);
  lambdaAway = clamp(lambdaAway, 0.05, 6.0);

  const matrix = Array.from({ length: maxGoals + 1 }, () => new Array(maxGoals + 1).fill(0));
  let sum = 0;

  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      let probability =
        poisson(lambdaHome, h) *
        poisson(lambdaAway, a) *
        dixonColesTau(h, a, lambdaHome, lambdaAway, lowScoreRho);
      probability = Math.max(probability, 0);
      matrix[h][a] = probability;
      sum += probability;
    }
  }

  if (sum > 0) {
    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) {
        matrix[h][a] /= sum;
      }
    }
  }

  return new ScorelineDistribution(maxGoals, matrix);
}

export function sampleScore(distribution, rng) {
  const roll = rng.nextDouble();
  let cumulative = 0;
  for (let h = 0; h <= distribution.maxGoals; h++) {
    for (let a = 0; a <= distribution.maxGoals; a++) {
      cumulative += distribution.probability(h, a);
      if (roll <= cumulative) return { home: h, away: a };
    }
  }
  return distribution.mostLikelyScoreline();
}

export function brierScore(p, actual) {
  const h = actual === "Home" ? 1 : 0;
  const d = actual === "Draw" ? 1 : 0;
  const a = actual === "Away" ? 1 : 0;
  return Math.pow(p.homeWin - h, 2) + Math.pow(p.draw - d, 2) + Math.pow(p.awayWin - a, 2);
}

export function rankedProbabilityScore(p, actual) {
  const o1 = actual === "Home" ? 1 : 0;
  const o2 = actual === "Home" || actual === "Draw" ? 1 : 0;
  const p1 = p.homeWin;
  const p2 = p.homeWin + p.draw;
  return (Math.pow(p1 - o1, 2) + Math.pow(p2 - o2, 2)) / 2.0;
}

export function logLoss(p, actual) {
  let probability;
  switch (actual) {
    case "Home":
      probability = p.homeWin;
      break;
    case "Draw":
      probability = p.draw;
      break;
    default:
      probability = p.awayWin;
      break;
  }
  return -Math.log(clamp(probability, 0.001, 0.999));
}

function dixonColesTau(homeGoals, awayGoals, lambdaHome, lambdaAway, lowScoreRho) {
  if (homeGoals === 0 && awayGoals === 0) return 1.0 - lambdaHome * lambdaAway * lowScoreRho;
  if (homeGoals === 0 && awayGoals === 1) return 1.0 + lambdaHome * lowScoreRho;
  if (homeGoals === 1 && awayGoals === 0) return 1.0 + lambdaAway * lowScoreRho;
  if (homeGoals === 1 && awayGoals === 1) return 1.0 - lowScoreRho;
  return 1.0;
}

function poisson(lambda, k) {
  let factorial = 1.0;
  for (let i = 2; i <= k; i++) factorial *= i;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial;
}

export function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
