import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getDb } from "./data/db.js";
import { codeFor } from "./helpers/teamFlagCatalog.js";
import { PredictionService } from "./services/predictionService.js";
import { SnapshotService } from "./services/snapshotService.js";
import { EvaluationService } from "./services/evaluationService.js";
import { SimulationService } from "./services/simulation/simulationService.js";
import { CsvImportService } from "./services/csvImportService.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function handler(fn) {
  return (req, res, next) => {
    try {
      fn(req, res);
    } catch (e) {
      next(e);
    }
  };
}

export function createApp(config) {
  const app = express();
  const db = getDb();
  const prediction = new PredictionService(config);
  const snapshots = new SnapshotService();
  const evaluation = new EvaluationService();
  const simulation = new SimulationService(config, (p) => snapshots.saveTournament(p));
  const importer = new CsvImportService();

  app.use(cors());
  app.use(express.json({ limit: "10mb" }));
  app.use("/flags", express.static(join(__dirname, "..", "public", "flags")));

  app.get("/health", (_req, res) => res.json({ status: "ok", service: "nostradamus" }));

  app.get(
    "/api/teams",
    handler((_req, res) => {
      const teams = db.prepare("SELECT * FROM Teams ORDER BY name ASC").all();
      res.json(teams.map((t) => ({ ...t, flagCode: codeFor(t.id, t.name) })));
    })
  );

  app.get(
    "/api/fixtures",
    handler((_req, res) => {
      res.json(db.prepare('SELECT * FROM Fixtures ORDER BY "group" ASC, homeTeamId ASC').all());
    })
  );

  app.get(
    "/api/stats",
    handler((_req, res) => {
      const c = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
      res.json({ teams: c("Teams"), fixtures: c("Fixtures"), results: c("Results"), ratings: c("Ratings") });
    })
  );

  app.get("/api/config", (_req, res) => res.json({ simulationCount: config.simulationCount }));

  app.get(
    "/api/ratings",
    handler((req, res) => {
      const top = Number(req.query.top ?? 40);
      res.json(db.prepare("SELECT * FROM Ratings ORDER BY value DESC LIMIT ?").all(Number.isFinite(top) && top > 0 ? top : 40));
    })
  );

  app.get(
    "/api/predict/pair",
    handler((req, res) => {
      const home = String(req.query.home ?? "");
      const away = String(req.query.away ?? "");
      if (!home || !away) return res.status(400).json({ error: "Se requieren 'home' y 'away'." });
      res.json(prediction.predictPair(home, away));
    })
  );

  app.get(
    "/api/predict/fixture/:id",
    handler((req, res) => {
      const result = prediction.predictFixture(req.params.id);
      if (result === null) return res.status(404).json({ error: "Fixture no encontrado." });
      res.json(result);
    })
  );

  app.get(
    "/api/predict/all",
    handler((_req, res) => res.json(prediction.predictAllFixtures()))
  );
  app.post(
    "/api/predict/fixtures",
    handler((req, res) => res.json(prediction.predictFixtures(req.body)))
  );
  app.post(
    "/api/predict",
    handler((req, res) => res.json(prediction.predict(req.body)))
  );

  app.get("/api/fixtures/:id/snapshots", handler((req, res) => res.json(snapshots.matchSnapshots(req.params.id))));
  app.get("/api/fixtures/:id/snapshots/latest", handler((req, res) => res.json(snapshots.loadLatestMatchSnapshot(req.params.id))));
  app.get("/api/match-snapshots/:id", handler((req, res) => res.json(snapshots.loadMatchSnapshot(Number(req.params.id)))));
  app.post("/api/match-snapshots", handler((req, res) => res.json(snapshots.saveMatch(req.body))));

  app.get("/api/full-fixture-snapshots", handler((_req, res) => res.json(snapshots.fullFixtureSnapshots())));
  app.get("/api/full-fixture-snapshots/:id", handler((req, res) => res.json(snapshots.loadFullFixtureSnapshot(Number(req.params.id)))));
  app.post("/api/full-fixture-snapshots", handler((req, res) => res.json(snapshots.saveFullFixture(req.body))));

  const parseGoals = (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };

  app.post(
    "/api/fixtures/:id/result",
    handler((req, res) => {
      const fixtureRow = db.prepare("SELECT * FROM Fixtures WHERE id = ?").get(req.params.id);
      if (!fixtureRow) return res.status(404).json({ error: "Fixture no encontrado." });
      const homeGoals = parseGoals(req.body?.homeGoals);
      const awayGoals = parseGoals(req.body?.awayGoals);
      if (homeGoals === null || awayGoals === null) {
        return res.status(400).json({ error: "homeGoals y awayGoals deben ser enteros >= 0." });
      }
      const result = evaluation.recordResult(
        { id: fixtureRow.id, homeTeamId: fixtureRow.homeTeamId, awayTeamId: fixtureRow.awayTeamId, neutralVenue: !!fixtureRow.neutralVenue },
        homeGoals,
        awayGoals
      );
      res.json(result);
    })
  );

  app.delete(
    "/api/fixtures/:id/result",
    handler((req, res) => {
      const fixtureRow = db.prepare("SELECT * FROM Fixtures WHERE id = ?").get(req.params.id);
      if (!fixtureRow) return res.status(404).json({ error: "Fixture no encontrado." });
      res.json(evaluation.clearResult(req.params.id));
    })
  );

  app.post(
    "/api/fixtures/:id/evaluate",
    handler((req, res) => {
      const fixtureRow = db.prepare("SELECT * FROM Fixtures WHERE id = ?").get(req.params.id);
      if (!fixtureRow) return res.status(404).json({ error: "Fixture no encontrado." });
      const homeGoals = parseGoals(req.body?.homeGoals);
      const awayGoals = parseGoals(req.body?.awayGoals);
      if (homeGoals === null || awayGoals === null) {
        return res.status(400).json({ error: "homeGoals y awayGoals deben ser enteros >= 0." });
      }
      const result = evaluation.recordResult(
        { id: fixtureRow.id, homeTeamId: fixtureRow.homeTeamId, awayTeamId: fixtureRow.awayTeamId, neutralVenue: !!fixtureRow.neutralVenue },
        homeGoals,
        awayGoals
      );
      res.json({ evaluated: result.evaluated, saved: result.saved });
    })
  );

  app.post(
    "/api/tournament/simulate",
    handler((req, res) => {
      const { simulations, seed, saveSnapshot } = req.body ?? {};
      res.json(simulation.run(simulations, seed, saveSnapshot ?? true));
    })
  );

  app.post(
    "/api/tournament/group-standings",
    handler((req, res) => {
      const { simulations, seed } = req.body ?? {};
      res.json(simulation.runGroupStandings(simulations ?? null, seed ?? null));
    })
  );
  app.get(
    "/api/tournament-snapshots",
    handler((req, res) => res.json(snapshots.tournamentSnapshots(req.query.take ? Number(req.query.take) : undefined)))
  );
  app.get("/api/tournament-snapshots/:id", handler((req, res) => res.json(snapshots.loadTournamentSnapshot(Number(req.params.id)))));

  app.get("/api/performance", handler((_req, res) => res.json(evaluation.performance())));
  app.get("/api/performance/best", handler((req, res) => res.json(evaluation.bestCalls(req.query.take ? Number(req.query.take) : 8))));
  app.get("/api/performance/worst", handler((req, res) => res.json(evaluation.overconfidentFailures(req.query.take ? Number(req.query.take) : 8))));

  app.post("/api/data/import-csv", handler((_req, res) => res.json(importer.importAll())));
  app.post("/api/data/import-ratings", handler((_req, res) => res.json({ ratings: importer.importRatingsOnly() })));

  const notImplemented = (feature) => (_req, res) =>
    res.status(501).json({
      error: `'${feature}' depende de integraciones externas (API-Football / OpenRouter / scraping), pendiente de portar.`,
      implemented: false,
    });
  app.post("/api/data/refresh-rankings", notImplemented("refresh-rankings"));
  app.post("/api/data/refresh-api", notImplemented("refresh-api"));
  app.post("/api/data/refresh-availability", notImplemented("refresh-availability"));
  app.post("/api/data/enrich-roles", notImplemented("enrich-roles"));
  app.get("/api/fixtures/:id/availability", (_req, res) => res.json([]));

  app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint no encontrado." }));

  app.use((err, _req, res, _next) => {
    console.error("[error]", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Error interno del servidor." });
  });

  return app;
}
