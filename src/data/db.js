import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? join(__dirname, "..", "..", "nostradamus.db");

let _db = null;

export function getDb() {
  if (_db) return _db;
  _db = new DatabaseSync(DB_PATH);
  _db.exec("PRAGMA journal_mode = WAL;");
  _db.exec("PRAGMA foreign_keys = ON;");
  createSchema(_db);
  return _db;
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      source TEXT
    );

    CREATE TABLE IF NOT EXISTS Groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      teamIds TEXT NOT NULL,       -- JSON: string[]
      source TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS IX_Groups_Name ON Groups(name);

    CREATE TABLE IF NOT EXISTS Fixtures (
      id TEXT PRIMARY KEY,
      "group" TEXT NOT NULL DEFAULT '',
      homeTeamId TEXT NOT NULL DEFAULT '',
      awayTeamId TEXT NOT NULL DEFAULT '',
      kickoffUtc TEXT,
      venue TEXT,
      city TEXT,
      status TEXT,
      neutralVenue INTEGER NOT NULL DEFAULT 1,
      isPlayed INTEGER NOT NULL DEFAULT 0,
      homeGoals INTEGER,
      awayGoals INTEGER,
      source TEXT NOT NULL DEFAULT 'derived'
    );

    CREATE TABLE IF NOT EXISTS Results (
      id TEXT PRIMARY KEY,
      homeTeamId TEXT NOT NULL,
      awayTeamId TEXT NOT NULL,
      homeGoals INTEGER NOT NULL,
      awayGoals INTEGER NOT NULL,
      date TEXT NOT NULL,           -- ISO 8601 UTC
      tournament TEXT NOT NULL,
      neutral INTEGER NOT NULL,
      source TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS IX_Results_Home ON Results(homeTeamId);
    CREATE INDEX IF NOT EXISTS IX_Results_Away ON Results(awayTeamId);

    CREATE TABLE IF NOT EXISTS Ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teamId TEXT NOT NULL,
      type INTEGER NOT NULL,        -- RatingType: Fifa=0, Elo=1
      value REAL NOT NULL,
      asOf TEXT NOT NULL,
      source TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS IX_Ratings_TeamId_Type ON Ratings(teamId, type);

    CREATE TABLE IF NOT EXISTS FixtureContexts (
      fixtureId TEXT PRIMARY KEY,
      unavailableHomePlayers INTEGER NOT NULL DEFAULT 0,
      unavailableAwayPlayers INTEGER NOT NULL DEFAULT 0,
      unavailableHomeAttackImpact REAL NOT NULL DEFAULT 0,
      unavailableHomeDefenseImpact REAL NOT NULL DEFAULT 0,
      unavailableAwayAttackImpact REAL NOT NULL DEFAULT 0,
      unavailableAwayDefenseImpact REAL NOT NULL DEFAULT 0,
      hasLineups INTEGER NOT NULL DEFAULT 0,
      hasOdds INTEGER NOT NULL DEFAULT 0,
      hasAvailabilityNews INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      updatedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS Snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL DEFAULT 'match',
      batchId INTEGER,
      fixtureId TEXT,
      modelName TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      inputSummaryHash TEXT NOT NULL,
      payloadJson TEXT NOT NULL,
      explanation TEXT NOT NULL,
      homeWin REAL,
      draw REAL,
      awayWin REAL
    );
    CREATE INDEX IF NOT EXISTS IX_Snapshots_Kind_FixtureId_CreatedAt ON Snapshots(kind, fixtureId, createdAt);
    CREATE INDEX IF NOT EXISTS IX_Snapshots_Kind_BatchId_CreatedAt ON Snapshots(kind, batchId, createdAt);

    CREATE TABLE IF NOT EXISTS Evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      modelName TEXT NOT NULL,
      fixtureId TEXT NOT NULL,
      homeTeamId TEXT NOT NULL,
      awayTeamId TEXT NOT NULL,
      homeGoals INTEGER NOT NULL,
      awayGoals INTEGER NOT NULL,
      homeWin REAL NOT NULL,
      draw REAL NOT NULL,
      awayWin REAL NOT NULL,
      actual TEXT NOT NULL,
      brierScore REAL NOT NULL,
      rankedProbabilityScore REAL NOT NULL,
      logLoss REAL NOT NULL,
      topPickCorrect INTEGER NOT NULL,
      predictedAt TEXT NOT NULL
    );
  `);
}
