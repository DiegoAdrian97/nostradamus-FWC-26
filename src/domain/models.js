
export function generateFixtureId(group, homeTeamId, awayTeamId) {
  return `grp:${group}:${homeTeamId}:${awayTeamId}`;
}

export function createFixture(partial) {
  return {
    id: partial.id ?? "",
    group: partial.group ?? "",
    homeTeamId: partial.homeTeamId,
    awayTeamId: partial.awayTeamId,
    kickoffUtc: partial.kickoffUtc ?? null,
    venue: partial.venue ?? null,
    city: partial.city ?? null,
    status: partial.status ?? null,
    neutralVenue: partial.neutralVenue ?? true,
    isPlayed: partial.isPlayed ?? false,
    homeGoals: partial.homeGoals ?? null,
    awayGoals: partial.awayGoals ?? null,
    source: partial.source ?? "derived",
  };
}
