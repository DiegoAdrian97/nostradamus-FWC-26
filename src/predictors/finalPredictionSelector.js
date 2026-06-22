import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { SourceMetadata, distinctSources } from "../domain/sourceMetadata.js";
import { fmtPercent } from "../probability/format.js";

const RANKING_BIAS_WEIGHT = 0.15;
const ELO_PREDICTOR_NAME = "Elo";
const FIFA_PREDICTOR_NAME = "Ranking FIFA";

function stableOrderByPriority(ladder) {
  return ladder
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.predictorPriority - b.p.predictorPriority || a.i - b.i)
    .map((x) => x.p);
}

function lastOrDefault(items, predicate) {
  for (let i = items.length - 1; i >= 0; i--) {
    if (predicate(items[i])) return items[i];
  }
  return undefined;
}

export function selectFinalPrediction(ladder) {
  if (ladder.length === 0) return emptyFinal();

  const ordered = stableOrderByPriority(ladder);
  const selected = lastOrDefault(ordered, (p) => !p.degraded) ?? ordered[0];
  const skippedHigher = ordered
    .filter((p) => p.predictorPriority > selected.predictorPriority && p.degraded)
    .sort((a, b) => b.predictorPriority - a.predictorPriority);
  const rankingBias = tryBuildRankingBias(ordered, selected);

  const drivers = [`Seleccionó ${selected.predictorName} como el escalón usable más alto.`];
  drivers.push(...skippedHigher.map((p) => `Omitió ${p.predictorName}: ${reason(p)}`));
  drivers.push(...selected.drivers);
  if (rankingBias) {
    drivers.push(
      `Aplicó una calibración Elo/FIFA de ${fmtPercent(RANKING_BIAS_WEIGHT, 0)} hacia ${outcomeLabel(rankingBias.consensusTopPick)} porque ambos modelos de ranking coincidieron contra ${selected.predictorName}.`
    );
  }

  const sources = distinctSources([
    ...selected.sources,
    ...(rankingBias?.sources ?? []),
    new SourceMetadata("model ladder", "derived", null, selected.predictorName),
  ]);

  return {
    predictorName: "Oráculo final",
    predictorPriority: selected.predictorPriority,
    fixtureId: selected.fixtureId,
    homeTeamId: selected.homeTeamId,
    awayTeamId: selected.awayTeamId,
    outcome: rankingBias?.outcome ?? selected.outcome,
    expectedHomeGoals: selected.expectedHomeGoals ?? null,
    expectedAwayGoals: selected.expectedAwayGoals ?? null,
    scoreline: selected.scoreline ?? null,
    mostLikelyScore: selected.mostLikelyScore ?? null,
    explanation: buildExplanation(selected, skippedHigher, rankingBias),
    drivers,
    featuresUsed: selected.featuresUsed,
    featuresMissing: selected.featuresMissing,
    sources,
    degraded: selected.degraded,
  };
}

function tryBuildRankingBias(ordered, selected) {
  const elo = lastOrDefault(ordered, (p) => p.predictorName === ELO_PREDICTOR_NAME && !p.degraded);
  const fifa = lastOrDefault(ordered, (p) => p.predictorName === FIFA_PREDICTOR_NAME && !p.degraded);
  if (elo == null || fifa == null) return null;

  const consensusTopPick = elo.outcome.topPick;
  if (consensusTopPick !== fifa.outcome.topPick || consensusTopPick === selected.outcome.topPick) {
    return null;
  }

  const consensus = new OutcomeProbabilities(
    (elo.outcome.homeWin + fifa.outcome.homeWin) / 2.0,
    (elo.outcome.draw + fifa.outcome.draw) / 2.0,
    (elo.outcome.awayWin + fifa.outcome.awayWin) / 2.0
  ).normalize();

  const selectedWeight = 1.0 - RANKING_BIAS_WEIGHT;
  const outcome = new OutcomeProbabilities(
    selected.outcome.homeWin * selectedWeight + consensus.homeWin * RANKING_BIAS_WEIGHT,
    selected.outcome.draw * selectedWeight + consensus.draw * RANKING_BIAS_WEIGHT,
    selected.outcome.awayWin * selectedWeight + consensus.awayWin * RANKING_BIAS_WEIGHT
  ).normalize();

  return { outcome, consensusTopPick, sources: [...elo.sources, ...fifa.sources] };
}

function buildExplanation(selected, skippedHigher, rankingBias) {
  const rankingSentence = rankingBias
    ? ` Aplicó una calibración Elo/FIFA de ${fmtPercent(RANKING_BIAS_WEIGHT, 0)} hacia ${outcomeLabel(rankingBias.consensusTopPick)}.`
    : "";

  if (skippedHigher.length === 0) {
    return `El Oráculo final seleccionó ${selected.predictorName}, el escalón usable más alto. ${selected.explanation}${rankingSentence}`;
  }
  const skipped = skippedHigher.map((p) => `${p.predictorName} ${reason(p)}`).join("; ");
  return `El Oráculo final seleccionó ${selected.predictorName} porque ${skipped}. ${selected.explanation}${rankingSentence}`;
}

function reason(prediction) {
  if (prediction.featuresMissing.length === 0) return "no era usable";
  const missingVerb = prediction.featuresMissing.length === 1 ? "faltaba" : "faltaban";
  return `no era usable: ${missingVerb} ${prediction.featuresMissing.join(", ")}`;
}

function emptyFinal() {
  return {
    predictorName: "Oráculo final",
    predictorPriority: 0,
    fixtureId: "",
    homeTeamId: "",
    awayTeamId: "",
    outcome: OutcomeProbabilities.uniform,
    expectedHomeGoals: null,
    expectedAwayGoals: null,
    scoreline: null,
    mostLikelyScore: null,
    explanation: "El Oráculo final no tenía predicciones de la escalera, así que devolvió la base.",
    drivers: ["No había predicciones disponibles en la escalera."],
    featuresUsed: [],
    featuresMissing: ["predicciones de la escalera"],
    sources: [new SourceMetadata("model ladder", "derived")],
    degraded: true,
  };
}

function outcomeLabel(outcome) {
  switch (outcome) {
    case "Home":
      return "equipo A";
    case "Away":
      return "equipo B";
    case "Draw":
      return "empate";
    default:
      return outcome;
  }
}
