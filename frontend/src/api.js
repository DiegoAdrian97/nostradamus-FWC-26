
async function request(path, options) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
    }
    throw new Error(message);
  }
  return res.json();
}

const get = (path) => request(path, { method: "GET" });
const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body ?? {}) });
const del = (path) => request(path, { method: "DELETE" });

export const api = {
  stats: () => get("/stats"),
  config: () => get("/config"),
  teams: () => get("/teams"),
  fixtures: () => get("/fixtures"),
  ratings: (top = 40) => get(`/ratings?top=${top}`),

  predictPair: (home, away) => get(`/predict/pair?home=${encodeURIComponent(home)}&away=${encodeURIComponent(away)}`),
  predictFixture: (id) => get(`/predict/fixture/${encodeURIComponent(id)}`),
  predictAll: () => get("/predict/all"),

  matchSnapshots: (fixtureId) => get(`/fixtures/${encodeURIComponent(fixtureId)}/snapshots`),
  loadMatchSnapshot: (id) => get(`/match-snapshots/${id}`),
  saveMatch: (prediction) => post("/match-snapshots", prediction),
  recordResult: (id, homeGoals, awayGoals) =>
    post(`/fixtures/${encodeURIComponent(id)}/result`, { homeGoals, awayGoals }),
  clearResult: (id) => del(`/fixtures/${encodeURIComponent(id)}/result`),

  fullFixtureSnapshots: () => get("/full-fixture-snapshots"),
  loadFullFixtureSnapshot: (id) => get(`/full-fixture-snapshots/${id}`),
  saveFullFixture: (predictions) => post("/full-fixture-snapshots", predictions),

  simulate: (body) => post("/tournament/simulate", body),
  groupStandings: (body) => post("/tournament/group-standings", body),
  tournamentSnapshots: (take) => get(`/tournament-snapshots${take ? `?take=${take}` : ""}`),
  loadTournamentSnapshot: (id) => get(`/tournament-snapshots/${id}`),

  performance: () => get("/performance"),
  bestCalls: () => get("/performance/best"),
  worstCalls: () => get("/performance/worst"),

  importCsv: () => post("/data/import-csv"),
  importRatings: () => post("/data/import-ratings"),
};

export const flagUrl = (code) => (code ? `/flags/4x3/${code}.svg` : null);
