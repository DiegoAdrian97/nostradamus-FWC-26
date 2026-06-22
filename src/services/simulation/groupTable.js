
export class GroupStanding {
  constructor(group, teamId) {
    this.group = group;
    this.teamId = teamId;
    this.points = 0;
    this.goalsFor = 0;
    this.goalsAgainst = 0;
    this.played = 0;
    this.won = 0;
    this.drawn = 0;
    this.lost = 0;
  }
  get goalDiff() {
    return this.goalsFor - this.goalsAgainst;
  }
}

const TieCriterion = {
  HeadToHeadPoints: 0,
  HeadToHeadGoalDiff: 1,
  HeadToHeadGoalsFor: 2,
  OverallGoalDiff: 3,
  OverallGoalsFor: 4,
  TeamConduct: 5,
  FifaRanking: 6,
};

const TIE_CASCADE = [
  TieCriterion.HeadToHeadPoints,
  TieCriterion.HeadToHeadGoalDiff,
  TieCriterion.HeadToHeadGoalsFor,
  TieCriterion.OverallGoalDiff,
  TieCriterion.OverallGoalsFor,
  TieCriterion.TeamConduct,
  TieCriterion.FifaRanking,
];

function stableGroupBy(items, keyOf) {
  const order = [];
  const map = new Map();
  for (const item of items) {
    const k = keyOf(item);
    let list = map.get(k);
    if (!list) {
      list = [];
      map.set(k, list);
      order.push(k);
    }
    list.push(item);
  }
  return order.map((key) => ({ key, items: map.get(key) }));
}

function orderByDescStable(groups) {
  return groups
    .map((g, i) => ({ g, i }))
    .sort((a, b) => b.g.key - a.g.key || a.i - b.i)
    .map((x) => x.g);
}

export class GroupTable {
  constructor(group, fifaPoints) {
    this.fifaPoints = fifaPoints;
    this.teamOrder = [...group.teamIds];
    this.standings = new Map(group.teamIds.map((teamId) => [teamId, new GroupStanding(group.name, teamId)]));
    this.matches = [];
  }

  addMatch(match) {
    this.matches.push(match);
    const a = this.standings.get(match.teamA);
    const b = this.standings.get(match.teamB);
    a.goalsFor += match.goalsA;
    a.goalsAgainst += match.goalsB;
    b.goalsFor += match.goalsB;
    b.goalsAgainst += match.goalsA;
    a.played++;
    b.played++;
    if (match.goalsA > match.goalsB) {
      a.points += 3;
      a.won++;
      b.lost++;
    } else if (match.goalsB > match.goalsA) {
      b.points += 3;
      b.won++;
      a.lost++;
    } else {
      a.points++;
      b.points++;
      a.drawn++;
      b.drawn++;
    }
  }

  rank() {
    const values = this.teamOrder.map((id) => this.standings.get(id));
    const byPoints = stableGroupBy(values, (s) => s.points);
    const ordered = orderByDescStable(byPoints);
    return ordered.flatMap((g) => this.rankTied(g.items));
  }

  static rankBestThirds(thirds, fifaPoints) {
    return [...thirds].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      const fa = fifaPointsOf(fifaPoints, a.teamId);
      const fb = fifaPointsOf(fifaPoints, b.teamId);
      if (fb !== fa) return fb - fa;
      return ordinalCompare(a.teamId, b.teamId);
    });
  }

  rankTied(tied) {
    if (tied.length <= 1) return tied;
    for (const criterion of TIE_CASCADE) {
      const grouped = orderByDescStable(stableGroupBy(tied, (team) => this.criterionValue(team, tied, criterion)));
      if (grouped.length <= 1) continue;
      return grouped.flatMap((g) => this.rankTied(g.items));
    }
    return [...tied].sort((a, b) => {
      const fa = fifaPointsOf(this.fifaPoints, a.teamId);
      const fb = fifaPointsOf(this.fifaPoints, b.teamId);
      if (fb !== fa) return fb - fa;
      return ordinalCompare(a.teamId, b.teamId);
    });
  }

  criterionValue(team, tied, criterion) {
    const tiedIds = new Set(tied.map((t) => t.teamId));
    switch (criterion) {
      case TieCriterion.HeadToHeadPoints:
        return this.headToHead(team.teamId, tiedIds).points;
      case TieCriterion.HeadToHeadGoalDiff:
        return this.headToHead(team.teamId, tiedIds).goalDiff;
      case TieCriterion.HeadToHeadGoalsFor:
        return this.headToHead(team.teamId, tiedIds).goalsFor;
      case TieCriterion.OverallGoalDiff:
        return team.goalDiff;
      case TieCriterion.OverallGoalsFor:
        return team.goalsFor;
      case TieCriterion.TeamConduct:
        return 0;
      case TieCriterion.FifaRanking:
        return fifaPointsOf(this.fifaPoints, team.teamId);
      default:
        return 0;
    }
  }

  headToHead(teamId, tiedIds) {
    let points = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    for (const match of this.matches) {
      if (!tiedIds.has(match.teamA) || !tiedIds.has(match.teamB)) continue;
      let gf;
      let ga;
      if (match.teamA === teamId) {
        gf = match.goalsA;
        ga = match.goalsB;
      } else if (match.teamB === teamId) {
        gf = match.goalsB;
        ga = match.goalsA;
      } else {
        continue;
      }
      goalsFor += gf;
      goalsAgainst += ga;
      if (gf > ga) points += 3;
      else if (gf === ga) points++;
    }
    return { points, goalsFor, goalsAgainst, goalDiff: goalsFor - goalsAgainst };
  }
}

function fifaPointsOf(fifaPoints, teamId) {
  const v = fifaPoints.get(teamId);
  return v === undefined ? Number.NEGATIVE_INFINITY : v;
}

function ordinalCompare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
