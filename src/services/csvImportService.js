import path from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { getDb } from "../data/db.js";
import { readCsv } from "../helpers/csvParsing.js";
import { canonicalName, toId } from "../helpers/teamNameNormalizer.js";
import { getSha256 } from "../helpers/cryptoUtil.js";
import { toDotNetRoundTrip, parseCsvDateUtc } from "../helpers/dotnetDate.js";
import { RatingType } from "../domain/enums.js";
import { generateFixtureId } from "../domain/models.js";
import { DataFiles } from "../config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "..", "data");
const fullPath = (fileName) => path.join(DATA_DIR, fileName);

export class CsvImportService {
  constructor() {
    this.db = getDb();
  }

  importIfNeeded() {
    const count = (sql) => this.db.prepare(sql).get().n;
    const groups = count("SELECT COUNT(*) n FROM Groups");
    const teams = count("SELECT COUNT(*) n FROM Teams");
    const fixtures = count("SELECT COUNT(*) n FROM Fixtures");
    const results = count("SELECT COUNT(*) n FROM Results");
    const ratings = count("SELECT COUNT(*) n FROM Ratings");
    const emptyGroupFixtures = this.db.prepare("SELECT COUNT(*) n FROM Fixtures WHERE \"group\" = ''").get().n;

    if (groups === 0 || teams === 0 || fixtures === 0 || results === 0 || ratings === 0 || emptyGroupFixtures > 0) {
      this.importAll();
    }
  }

  importAll() {
    this.importGroups();
    this.importRatings();
    this.importHistoricalResults();
    this.generateFixtures();
    return this.counts();
  }

  importRatingsOnly() {
    this.importRatings();
    return this.db.prepare("SELECT COUNT(*) n FROM Ratings").get().n;
  }

  counts() {
    const c = (t) => this.db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
    return {
      teams: c("Teams"),
      groups: c("Groups"),
      ratings: c("Ratings"),
      results: c("Results"),
      fixtures: c("Fixtures"),
    };
  }

  importGroups() {
    const db = this.db;
    db.exec("DELETE FROM Groups");
    const groupRows = readCsv(fullPath(DataFiles.groupsCsv));

    const upsertTeam = db.prepare(
      "INSERT INTO Teams (id, name, source) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name"
    );
    const insertGroup = db.prepare("INSERT INTO Groups (name, teamIds, source) VALUES (?, ?, ?)");

    db.exec("BEGIN");
    try {
      const teams = new Map();
      for (const row of groupRows) {
        const team = row.team ?? "";
        teams.set(toId(team), { id: toId(team), name: canonicalName(team) });
      }
      for (const team of teams.values()) {
        upsertTeam.run(team.id, team.name, DataFiles.groupsCsv);
      }

      const byGroup = new Map();
      for (const row of groupRows) {
        const key = (row.group ?? "").trim();
        const list = byGroup.get(key) ?? [];
        list.push(toId(row.team ?? ""));
        byGroup.set(key, list);
      }
      for (const key of [...byGroup.keys()].sort((a, b) => a.localeCompare(b, "en"))) {
        insertGroup.run(key, JSON.stringify(byGroup.get(key)), DataFiles.groupsCsv);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  importRatings() {
    const db = this.db;
    db.exec("DELETE FROM Ratings");
    const asOf = new Date().toISOString();
    const upsertTeam = db.prepare(
      "INSERT INTO Teams (id, name, source) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING"
    );
    const insertRating = db.prepare(
      "INSERT INTO Ratings (teamId, type, value, asOf, source) VALUES (?, ?, ?, ?, ?)"
    );

    db.exec("BEGIN");
    try {
      const eloRows = readCsv(fullPath(DataFiles.eloCsv));
      for (const row of eloRows) {
        const elo = Number.parseFloat(row.elo_rating ?? "");
        if (!Number.isFinite(elo)) continue;
        upsertTeam.run(toId(row.team ?? ""), canonicalName(row.team ?? ""), DataFiles.eloCsv);
        insertRating.run(toId(row.team ?? ""), RatingType.Elo, elo, asOf, DataFiles.eloCsv);
      }

      const fifaRows = readCsv(fullPath(DataFiles.fifaRankingsCsv));
      for (const row of fifaRows) {
        const points = Number.parseFloat(row.points ?? "");
        if (!Number.isFinite(points)) continue;
        upsertTeam.run(toId(row.team ?? ""), canonicalName(row.team ?? ""), DataFiles.fifaRankingsCsv);
        insertRating.run(toId(row.team ?? ""), RatingType.Fifa, points, asOf, DataFiles.fifaRankingsCsv);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  importHistoricalResults() {
    const db = this.db;
    db.exec("DELETE FROM Results WHERE source != 'manual'");
    const rows = readCsv(fullPath(DataFiles.historicalResultsCsv));
    const importedIds = new Set();

    const upsertTeam = db.prepare(
      "INSERT INTO Teams (id, name, source) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING"
    );
    const insertResult = db.prepare(
      "INSERT INTO Results (id, homeTeamId, awayTeamId, homeGoals, awayGoals, date, tournament, neutral, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );

    db.exec("BEGIN");
    try {
      for (const row of rows) {
        const date = parseCsvDateUtc(row.date ?? "");
        const homeScore = parseIntInvariant(row.home_score ?? "");
        const awayScore = parseIntInvariant(row.away_score ?? "");
        if (date === null || homeScore === null || awayScore === null) continue;

        const homeId = toId(row.home_team ?? "");
        const awayId = toId(row.away_team ?? "");
        const tournament = row.tournament ?? "";
        const resultId = getSha256(
          `${homeId}-${awayId}-${toDotNetRoundTrip(date)}-${tournament}-${homeScore}-${awayScore}`
        );
        if (importedIds.has(resultId)) continue;
        importedIds.add(resultId);

        upsertTeam.run(homeId, canonicalName(row.home_team ?? ""), DataFiles.historicalResultsCsv);
        upsertTeam.run(awayId, canonicalName(row.away_team ?? ""), DataFiles.historicalResultsCsv);

        insertResult.run(
          resultId,
          homeId,
          awayId,
          homeScore,
          awayScore,
          date.toISOString(),
          tournament,
          parseBoolInvariant(row.neutral ?? "") ? 1 : 0,
          DataFiles.historicalResultsCsv
        );
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  generateFixtures() {
    const db = this.db;
    const groups = db.prepare("SELECT name, teamIds FROM Groups").all();
    groups.sort((a, b) => a.name.localeCompare(b.name, "en"));

    const upsertFixture = db.prepare(
      'INSERT INTO Fixtures (id, "group", homeTeamId, awayTeamId, neutralVenue, source) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT(id) DO NOTHING'
    );

    const validIds = new Set();

    db.exec("BEGIN");
    try {
      for (const group of groups) {
        const teamIds = JSON.parse(group.teamIds);
        for (let i = 0; i < teamIds.length; i++) {
          for (let j = i + 1; j < teamIds.length; j++) {
            const id = generateFixtureId(group.name, teamIds[i], teamIds[j]);
            validIds.add(id);
            upsertFixture.run(id, group.name, teamIds[i], teamIds[j], `derivado de ${DataFiles.groupsCsv}`);
          }
        }
      }
      const existing = db.prepare("SELECT id, isPlayed FROM Fixtures").all();
      const del = db.prepare("DELETE FROM Fixtures WHERE id = ?");
      for (const f of existing) {
        if (!validIds.has(f.id) && !f.isPlayed) del.run(f.id);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

function parseIntInvariant(raw) {
  const trimmed = raw.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isFinite(n) ? n : null;
}

function parseBoolInvariant(raw) {
  return raw.trim().toLowerCase() === "true";
}
