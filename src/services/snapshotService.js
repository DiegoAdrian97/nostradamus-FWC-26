import { getDb } from "../data/db.js";
import { getSha256 } from "../helpers/cryptoUtil.js";
import { toDotNetRoundTrip } from "../helpers/dotnetDate.js";
import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { findFixture, findTeam } from "../data/repository.js";

const MATCH_KIND = "match";
const TOURNAMENT_KIND = "tournament";
const FULL_FIXTURE_KIND = "full-fixture";

export class SnapshotService {
  constructor() {
    this.db = getDb();
  }

  saveMatch(prediction) {
    const info = this.insertMatchSnapshot(prediction, new Date(), null);
    return { id: Number(info.lastInsertRowid) };
  }

  saveMatches(predictions) {
    const now = new Date();
    return predictions.map((p) => ({ id: Number(this.insertMatchSnapshot(p, now, null).lastInsertRowid) }));
  }

  saveFullFixture(predictions) {
    if (predictions.length === 0) throw new Error("No hay predicciones para guardar.");
    const fixtureIds = predictions.map((p) => p.fixtureId);
    if (fixtureIds.some((id) => !id || id.trim() === "")) throw new Error("Todas las predicciones deben tener fixture.");
    if (new Set(fixtureIds).size !== fixtureIds.length)
      throw new Error("No se puede guardar un fixture completo con partidos duplicados.");

    const now = new Date();
    const distinctNames = [...new Set(predictions.map((p) => p.predictorName))];
    const modelName = distinctNames.length === 1 ? distinctNames[0] : "Fixture completo";
    const payload = JSON.stringify({ savedAt: now.toISOString(), fixtureIds, count: predictions.length });

    const db = this.db;
    db.exec("BEGIN");
    try {
      const info = db
        .prepare(
          `INSERT INTO Snapshots (kind, batchId, fixtureId, modelName, createdAt, inputSummaryHash, payloadJson, explanation, homeWin, draw, awayWin)
           VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, 0, 0, 0)`
        )
        .run(
          FULL_FIXTURE_KIND,
          modelName,
          now.toISOString(),
          getSha256(`full-fixture|${toDotNetRoundTrip(now)}|${fixtureIds.join("|")}`),
          payload,
          `${predictions.length} predicciones de fixture guardadas como lote.`
        );
      const batchId = Number(info.lastInsertRowid);
      for (const p of predictions) this.insertMatchSnapshot(p, now, batchId);
      db.exec("COMMIT");
      return { id: batchId };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  saveTournament(projection) {
    const payload = JSON.stringify(serializeProjection(projection));
    const info = this.db
      .prepare(
        `INSERT INTO Snapshots (kind, modelName, createdAt, inputSummaryHash, payloadJson, explanation, homeWin, draw, awayWin)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0)`
      )
      .run(
        TOURNAMENT_KIND,
        projection.modelName,
        projection.generatedAt.toISOString(),
        projection.inputSummaryHash,
        payload,
        `${projection.simulations.toLocaleString("en-US")} simulaciones usando ${projection.modelName}.`
      );
    return { id: Number(info.lastInsertRowid) };
  }

  matchSnapshots(fixtureId, take) {
    let sql = "SELECT * FROM Snapshots WHERE kind = 'match' AND fixtureId = ? ORDER BY createdAt DESC, id DESC";
    if (take && take > 0) sql += ` LIMIT ${take}`;
    return this.db.prepare(sql).all(fixtureId).map(toMatchSummary);
  }

  loadLatestMatchSnapshot(fixtureId) {
    const latest = this.matchSnapshots(fixtureId).find((s) => s.isValid);
    if (!latest) return { prediction: null, error: "No hay snapshots guardados para este partido.", isValid: false };
    return this.loadMatchSnapshot(latest.id);
  }

  loadMatchSnapshot(id) {
    const snapshot = this.db.prepare("SELECT * FROM Snapshots WHERE kind = 'match' AND id = ?").get(id);
    if (!snapshot) return { prediction: null, error: "No se encontró el snapshot de partido.", isValid: false };
    return this.toMatchPredictionResult(snapshot);
  }

  fullFixtureSnapshots(take) {
    let sql = "SELECT * FROM Snapshots WHERE kind = 'full-fixture' ORDER BY createdAt DESC, id DESC";
    if (take && take > 0) sql += ` LIMIT ${take}`;
    const batches = this.db.prepare(sql).all();
    return batches.map((b) => {
      const childCount = this.db.prepare("SELECT COUNT(*) n FROM Snapshots WHERE kind='match' AND batchId = ?").get(b.id).n;
      return toFullFixtureSummary(b, childCount);
    });
  }

  loadFullFixtureSnapshot(id) {
    const batch = this.db.prepare("SELECT * FROM Snapshots WHERE kind = 'full-fixture' AND id = ?").get(id);
    if (!batch) return { predictions: [], error: "No se encontró el snapshot de fixture completo.", isValid: false };

    let payload;
    try {
      payload = JSON.parse(batch.payloadJson);
    } catch {
      return { predictions: [], error: "El snapshot guardado no tiene un formato válido.", isValid: false };
    }
    if (!payload.fixtureIds || payload.fixtureIds.length === 0) {
      return { predictions: [], error: "El snapshot de fixture completo no contiene partidos.", isValid: false };
    }

    const children = this.db.prepare("SELECT * FROM Snapshots WHERE kind='match' AND batchId = ?").all(batch.id);
    if (children.length !== payload.fixtureIds.length) {
      return { predictions: [], error: "El snapshot de fixture completo está incompleto.", isValid: false };
    }

    const order = new Map(payload.fixtureIds.map((fid, i) => [fid, i]));
    children.sort(
      (a, b) =>
        (order.get(a.fixtureId ?? "") ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b.fixtureId ?? "") ?? Number.MAX_SAFE_INTEGER) || a.id - b.id
    );

    const results = [];
    for (const child of children) {
      const r = this.toMatchPredictionResult(child);
      if (!r.isValid || r.prediction === null) {
        return { predictions: [], error: r.error ?? "No se pudo leer una predicción del lote.", isValid: false };
      }
      results.push(r.prediction);
    }
    return { predictions: results, error: null, isValid: true };
  }

  tournamentSnapshots(take) {
    let sql = "SELECT * FROM Snapshots WHERE kind = 'tournament' ORDER BY createdAt DESC, id DESC";
    if (take && take > 0) sql += ` LIMIT ${take}`;
    return this.db.prepare(sql).all().map(toTournamentSummary);
  }

  loadTournamentSnapshot(id) {
    const snapshot = this.db.prepare("SELECT * FROM Snapshots WHERE kind = 'tournament' AND id = ?").get(id);
    if (!snapshot) return { projection: null, error: "No se encontró el snapshot de torneo.", isValid: false };
    try {
      return { projection: deserializeProjection(JSON.parse(snapshot.payloadJson)), error: null, isValid: true };
    } catch {
      return { projection: null, error: "El snapshot guardado no tiene un formato válido.", isValid: false };
    }
  }

  insertMatchSnapshot(prediction, createdAt, batchId) {
    const payload = JSON.stringify({
      predictorName: prediction.predictorName,
      predictorPriority: prediction.predictorPriority,
      fixtureId: prediction.fixtureId,
      homeTeamId: prediction.homeTeamId,
      awayTeamId: prediction.awayTeamId,
      outcome: {
        homeWin: prediction.outcome.homeWin,
        draw: prediction.outcome.draw,
        awayWin: prediction.outcome.awayWin,
      },
      expectedHomeGoals: prediction.expectedHomeGoals ?? null,
      expectedAwayGoals: prediction.expectedAwayGoals ?? null,
      mostLikelyScore: prediction.mostLikelyScore ?? null,
      explanation: prediction.explanation,
      featuresUsed: prediction.featuresUsed,
      featuresMissing: prediction.featuresMissing,
      drivers: prediction.drivers,
      sources: (prediction.sources ?? []).map((s) => (typeof s.toJSON === "function" ? s.toJSON() : s)),
      degraded: prediction.degraded,
    });

    return this.db
      .prepare(
        `INSERT INTO Snapshots (kind, batchId, fixtureId, modelName, createdAt, inputSummaryHash, payloadJson, explanation, homeWin, draw, awayWin)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        MATCH_KIND,
        batchId,
        prediction.fixtureId,
        prediction.predictorName,
        createdAt.toISOString(),
        getSha256(`${prediction.fixtureId}|${prediction.predictorName}|${toDotNetRoundTrip(createdAt)}`),
        payload,
        prediction.explanation,
        prediction.outcome.homeWin,
        prediction.outcome.draw,
        prediction.outcome.awayWin
      );
  }

  toMatchPredictionResult(snapshot) {
    let stored = {};
    try {
      stored = JSON.parse(snapshot.payloadJson);
    } catch {
      stored = {};
    }

    const fixtureId = firstNonEmpty(stored.fixtureId, snapshot.fixtureId);
    if (!fixtureId) return { prediction: null, error: "El snapshot no tiene fixture asociado.", isValid: false };

    const fixtureRow = findFixture(fixtureId);
    const homeTeamId = firstNonEmpty(stored.homeTeamId, fixtureRow?.homeTeamId);
    const awayTeamId = firstNonEmpty(stored.awayTeamId, fixtureRow?.awayTeamId);
    if (!homeTeamId || !awayTeamId) {
      return { prediction: null, error: "El snapshot no tiene equipos suficientes para reconstruir la predicción.", isValid: false };
    }

    const fixture = fixtureRow ?? {
      id: fixtureId,
      group: "",
      homeTeamId,
      awayTeamId,
      neutralVenue: true,
      isPlayed: false,
      homeGoals: null,
      awayGoals: null,
      source: "snapshot",
    };

    const outcome = readOutcome(stored.outcome) ?? snapshotOutcome(snapshot);
    if (outcome === null || !outcome.isValid) {
      return { prediction: null, error: "El snapshot no contiene probabilidades válidas.", isValid: false };
    }
    const normalized = outcome.normalize();

    const prediction = {
      predictorName: firstNonEmpty(stored.predictorName, snapshot.modelName) ?? "Snapshot",
      predictorPriority: stored.predictorPriority ?? 0,
      fixtureId,
      homeTeamId,
      awayTeamId,
      outcome: normalized,
      expectedHomeGoals: stored.expectedHomeGoals ?? null,
      expectedAwayGoals: stored.expectedAwayGoals ?? null,
      mostLikelyScore: stored.mostLikelyScore ?? null,
      explanation: firstNonEmpty(stored.explanation, snapshot.explanation) ?? "",
      featuresUsed: stored.featuresUsed ?? [],
      featuresMissing: stored.featuresMissing ?? [],
      drivers: stored.drivers ?? [],
      sources: stored.sources ?? [],
      degraded: stored.degraded ?? false,
    };

    return {
      prediction: {
        fixture,
        homeTeamName: teamName(homeTeamId),
        awayTeamName: teamName(awayTeamId),
        predictions: [prediction],
        bestPrediction: prediction,
      },
      error: null,
      isValid: true,
    };
  }
}

function teamName(teamId) {
  const t = findTeam(teamId);
  return t?.name ?? teamId;
}

function snapshotOutcome(snapshot) {
  if (snapshot.homeWin == null || snapshot.draw == null || snapshot.awayWin == null) return null;
  const outcome = new OutcomeProbabilities(snapshot.homeWin, snapshot.draw, snapshot.awayWin);
  return outcome.isValid ? outcome.normalize() : null;
}

function readOutcome(raw) {
  if (raw === null || typeof raw !== "object") return null;
  const home = raw.homeWin ?? raw.HomeWin;
  const draw = raw.draw ?? raw.Draw;
  const away = raw.awayWin ?? raw.AwayWin;
  if (typeof home !== "number" || typeof draw !== "number" || typeof away !== "number") return null;
  const outcome = new OutcomeProbabilities(home, draw, away);
  return outcome.isValid ? outcome.normalize() : null;
}

function firstNonEmpty(...values) {
  for (const v of values) if (v && String(v).trim() !== "") return v;
  return null;
}

function toMatchSummary(s) {
  const error =
    !s.fixtureId || s.fixtureId.trim() === ""
      ? "El snapshot no tiene fixture asociado."
      : snapshotOutcome(s) === null
        ? "El snapshot no contiene probabilidades válidas."
        : null;
  return {
    id: s.id,
    createdAt: s.createdAt,
    modelName: s.modelName,
    fixtureId: s.fixtureId ?? "",
    inputSummaryHash: s.inputSummaryHash,
    batchId: s.batchId,
    error,
    isValid: error === null,
  };
}

function toFullFixtureSummary(s, childCount) {
  let count = childCount;
  let error = null;
  try {
    const payload = JSON.parse(s.payloadJson);
    if (!payload.fixtureIds || payload.fixtureIds.length === 0) error = "El snapshot de fixture completo no contiene partidos.";
    else if (count === 0) count = payload.count ?? payload.fixtureIds.length;
  } catch {
    error = "El snapshot guardado no tiene un formato válido.";
  }
  return {
    id: s.id,
    createdAt: s.createdAt,
    modelName: s.modelName,
    inputSummaryHash: s.inputSummaryHash,
    fixtureCount: count,
    error,
    isValid: error === null,
  };
}

function toTournamentSummary(s) {
  let simulations = null;
  let error = null;
  try {
    simulations = JSON.parse(s.payloadJson).simulations ?? null;
  } catch {
    error = "El snapshot guardado no tiene un formato válido.";
  }
  return {
    id: s.id,
    createdAt: s.createdAt,
    modelName: s.modelName,
    inputSummaryHash: s.inputSummaryHash,
    simulations,
    error,
    isValid: error === null,
  };
}

function serializeProjection(projection) {
  return {
    generatedAt: projection.generatedAt.toISOString(),
    simulations: projection.simulations,
    modelName: projection.modelName,
    inputSummaryHash: projection.inputSummaryHash,
    teams: projection.teams,
    bracket: projection.bracket
      ? {
          ties: projection.bracket.ties.map((t) => ({
            ...t,
            outcome: { homeWin: t.outcome.homeWin, draw: t.outcome.draw, awayWin: t.outcome.awayWin },
          })),
        }
      : null,
  };
}

function deserializeProjection(raw) {
  return {
    generatedAt: new Date(raw.generatedAt),
    simulations: raw.simulations,
    modelName: raw.modelName,
    inputSummaryHash: raw.inputSummaryHash,
    teams: raw.teams ?? [],
    bracket: raw.bracket
      ? {
          ties: (raw.bracket.ties ?? []).map((t) => ({
            ...t,
            outcome: new OutcomeProbabilities(t.outcome.homeWin, t.outcome.draw, t.outcome.awayWin),
          })),
        }
      : null,
  };
}
