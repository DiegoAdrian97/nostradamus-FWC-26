import { getDb } from "./db.js";

export function mapTeam(row) {
  return { id: row.id, name: row.name, source: row.source };
}

export function mapFixture(row) {
  return {
    id: row.id,
    group: row.group,
    homeTeamId: row.homeTeamId,
    awayTeamId: row.awayTeamId,
    kickoffUtc: row.kickoffUtc ? new Date(row.kickoffUtc) : null,
    venue: row.venue,
    city: row.city,
    status: row.status,
    neutralVenue: !!row.neutralVenue,
    isPlayed: !!row.isPlayed,
    homeGoals: row.homeGoals,
    awayGoals: row.awayGoals,
    source: row.source,
  };
}

export function mapResult(row) {
  return {
    id: row.id,
    homeTeamId: row.homeTeamId,
    awayTeamId: row.awayTeamId,
    homeGoals: row.homeGoals,
    awayGoals: row.awayGoals,
    date: new Date(row.date),
    tournament: row.tournament,
    neutral: !!row.neutral,
    source: row.source,
  };
}

export function mapRating(row) {
  return {
    id: row.id,
    teamId: row.teamId,
    type: row.type,
    value: row.value,
    asOf: new Date(row.asOf),
    source: row.source,
  };
}

export function mapFixtureContext(row) {
  return {
    fixtureId: row.fixtureId,
    unavailableHomePlayers: row.unavailableHomePlayers,
    unavailableAwayPlayers: row.unavailableAwayPlayers,
    unavailableHomeAttackImpact: row.unavailableHomeAttackImpact,
    unavailableHomeDefenseImpact: row.unavailableHomeDefenseImpact,
    unavailableAwayAttackImpact: row.unavailableAwayAttackImpact,
    unavailableAwayDefenseImpact: row.unavailableAwayDefenseImpact,
    hasLineups: !!row.hasLineups,
    hasOdds: !!row.hasOdds,
    hasAvailabilityNews: !!row.hasAvailabilityNews,
    notes: row.notes,
    updatedAt: row.updatedAt ? new Date(row.updatedAt) : null,
  };
}

export function allTeams() {
  return getDb().prepare("SELECT * FROM Teams").all().map(mapTeam);
}
export function allRatings() {
  return getDb().prepare("SELECT * FROM Ratings").all().map(mapRating);
}
export function allResults() {
  return getDb().prepare("SELECT * FROM Results").all().map(mapResult);
}
export function allFixtureContexts() {
  return getDb().prepare("SELECT * FROM FixtureContexts").all().map(mapFixtureContext);
}
export function allFixtures() {
  return getDb().prepare('SELECT * FROM Fixtures ORDER BY "group" ASC, homeTeamId ASC').all().map(mapFixture);
}
export function findFixture(id) {
  const row = getDb().prepare("SELECT * FROM Fixtures WHERE id = ?").get(id);
  return row ? mapFixture(row) : null;
}
export function findTeam(id) {
  const row = getDb().prepare("SELECT * FROM Teams WHERE id = ?").get(id);
  return row ? mapTeam(row) : null;
}
