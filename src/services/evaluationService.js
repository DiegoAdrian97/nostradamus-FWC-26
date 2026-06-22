import { getDb } from "../data/db.js";
import { getSha256 } from "../helpers/cryptoUtil.js";
import { toDotNetRoundTrip } from "../helpers/dotnetDate.js";
import { OutcomeProbabilities } from "../probability/outcomeProbabilities.js";
import { brierScore, rankedProbabilityScore, logLoss } from "../probability/probabilityHelper.js";

const WORLD_CUP_TOURNAMENT = "FIFA World Cup 2026";

export class EvaluationService {
  constructor() {
    this.db = getDb();
  }

  recordResult(fixture, homeGoals, awayGoals) {
    const db = this.db;
    const now = new Date();
    const resultId = `manual:${fixture.id}`;

    const snapshot = db
      .prepare(
        "SELECT * FROM Snapshots WHERE kind = 'match' AND fixtureId = ? AND homeWin IS NOT NULL ORDER BY createdAt DESC LIMIT 1"
      )
      .get(fixture.id);
    const canEvaluate = !!snapshot && snapshot.homeWin != null && snapshot.draw != null && snapshot.awayWin != null;

    let evaluated = 0;
    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO Results (id, homeTeamId, awayTeamId, homeGoals, awayGoals, date, tournament, neutral, source)
         VALUES (?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           homeGoals = excluded.homeGoals,
           awayGoals = excluded.awayGoals,
           date = excluded.date`
      ).run(
        resultId,
        fixture.homeTeamId,
        fixture.awayTeamId,
        homeGoals,
        awayGoals,
        now.toISOString(),
        WORLD_CUP_TOURNAMENT,
        fixture.neutralVenue ? 1 : 0,
        "manual"
      );

      db.prepare("UPDATE Fixtures SET isPlayed = 1, homeGoals = ?, awayGoals = ? WHERE id = ?").run(
        homeGoals,
        awayGoals,
        fixture.id
      );

      if (canEvaluate) {
        const predicted = new OutcomeProbabilities(snapshot.homeWin, snapshot.draw, snapshot.awayWin).normalize();
        const actual = EvaluationService.outcomeFromGoals(homeGoals, awayGoals);
        db.prepare("DELETE FROM Evaluations WHERE fixtureId = ?").run(fixture.id);
        db.prepare(
          `INSERT INTO Evaluations
           (modelName, fixtureId, homeTeamId, awayTeamId, homeGoals, awayGoals, homeWin, draw, awayWin, actual, brierScore, rankedProbabilityScore, logLoss, topPickCorrect, predictedAt)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).run(
          snapshot.modelName,
          fixture.id,
          fixture.homeTeamId,
          fixture.awayTeamId,
          homeGoals,
          awayGoals,
          predicted.homeWin,
          predicted.draw,
          predicted.awayWin,
          actual,
          brierScore(predicted, actual),
          rankedProbabilityScore(predicted, actual),
          logLoss(predicted, actual),
          predicted.topPick === actual ? 1 : 0,
          snapshot.createdAt
        );
        evaluated = 1;
      }

      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return { saved: true, evaluated };
  }

  evaluateLatestSnapshot(fixture, homeGoals, awayGoals) {
    return this.recordResult(fixture, homeGoals, awayGoals).evaluated;
  }

  clearResult(fixtureId) {
    const db = this.db;
    db.exec("BEGIN");
    try {
      db.prepare("DELETE FROM Results WHERE id = ?").run(`manual:${fixtureId}`);
      db.prepare("DELETE FROM Evaluations WHERE fixtureId = ?").run(fixtureId);
      db.prepare("UPDATE Fixtures SET isPlayed = 0, homeGoals = NULL, awayGoals = NULL WHERE id = ?").run(fixtureId);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return { cleared: true };
  }

  evaluateUnevaluatedPlayedFixtures() {
    const fixtures = this.db
      .prepare("SELECT * FROM Fixtures WHERE isPlayed = 1 AND homeGoals IS NOT NULL AND awayGoals IS NOT NULL")
      .all();
    let evaluated = 0;
    let skippedAlreadyEvaluated = 0;
    let skippedWithoutSnapshot = 0;

    for (const f of fixtures) {
      const has = this.db.prepare("SELECT COUNT(*) n FROM Evaluations WHERE fixtureId = ?").get(f.id).n;
      if (has > 0) {
        skippedAlreadyEvaluated++;
        continue;
      }
      const count = this.evaluateLatestSnapshot(
        { id: f.id, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId, neutralVenue: !!f.neutralVenue },
        f.homeGoals,
        f.awayGoals
      );
      if (count === 0) skippedWithoutSnapshot++;
      else evaluated += count;
    }
    return { evaluated, skippedAlreadyEvaluated, skippedWithoutSnapshot };
  }

  performance() {
    const rows = this.db.prepare("SELECT * FROM Evaluations").all();
    const byModel = new Map();
    for (const r of rows) {
      const list = byModel.get(r.modelName) ?? [];
      list.push(r);
      byModel.set(r.modelName, list);
    }
    const result = [];
    for (const [modelName, group] of byModel) {
      result.push({
        modelName,
        count: group.length,
        topPickAccuracy: avg(group, (e) => (e.topPickCorrect ? 1 : 0)),
        meanBrier: avg(group, (e) => e.brierScore),
        meanRps: avg(group, (e) => e.rankedProbabilityScore),
        meanLogLoss: avg(group, (e) => e.logLoss),
      });
    }
    return result.sort((a, b) => a.meanRps - b.meanRps);
  }

  bestCalls(take = 8) {
    return this.db.prepare("SELECT * FROM Evaluations ORDER BY rankedProbabilityScore ASC LIMIT ?").all(take);
  }

  overconfidentFailures(take = 8) {
    const rows = this.db.prepare("SELECT * FROM Evaluations WHERE topPickCorrect = 0").all();
    return rows
      .sort((a, b) => Math.max(b.homeWin, b.draw, b.awayWin) - Math.max(a.homeWin, a.draw, a.awayWin))
      .slice(0, take);
  }

  static outcomeFromGoals(homeGoals, awayGoals) {
    return homeGoals > awayGoals ? "Home" : awayGoals > homeGoals ? "Away" : "Draw";
  }
}

function avg(items, select) {
  if (items.length === 0) return 0;
  let sum = 0;
  for (const item of items) sum += select(item);
  return sum / items.length;
}
