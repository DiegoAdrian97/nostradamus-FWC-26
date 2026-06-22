import { getDb } from "../../data/db.js";
import { RatingType, BracketSlotKind } from "../../domain/enums.js";
import { createRng } from "../../probability/rng.js";
import { roundHalfToEven } from "../../probability/rounding.js";
import { getSha256 } from "../../helpers/cryptoUtil.js";
import { PredictionContext } from "../predictionContext.js";
import { MatchSamplerCache } from "./matchSamplerCache.js";
import { GroupTable } from "./groupTable.js";
import {
  RoundOf32,
  RoundOf16,
  QuarterFinals,
  SemiFinals,
  Final,
  KnockoutTies,
  assignThirdPlaceGroups,
} from "./worldCup2026Bracket.js";

const WORLD_CUP_TOURNAMENT = "FIFA World Cup 2026";

function newCounter() {
  return {
    winGroup: 0,
    qualify: 0,
    r16: 0,
    qf: 0,
    sf: 0,
    final: 0,
    champion: 0,
    groupPoints: 0,
    groupGoalsFor: 0,
    groupGoalsAgainst: 0,
    groupPlayed: 0,
    groupWon: 0,
    groupDrawn: 0,
    groupLost: 0,
  };
}

class SlotTally {
  constructor() {
    this.groupSlots = new Map();
    this.thirdAssignments = new Map();
    this.thirdQualifyByGroup = new Map();
  }
  countGroupSlot(group, kind, teamId) {
    const key = `${group}|${kind}`;
    let tally = this.groupSlots.get(key);
    if (!tally) {
      tally = new Map();
      this.groupSlots.set(key, tally);
    }
    tally.set(teamId, (tally.get(teamId) ?? 0) + 1);
  }
  countThirdAssignment(tieId, group) {
    let tally = this.thirdAssignments.get(tieId);
    if (!tally) {
      tally = new Map();
      this.thirdAssignments.set(tieId, tally);
    }
    const upper = group.toUpperCase();
    tally.set(upper, (tally.get(upper) ?? 0) + 1);
  }
  countThirdQualified(group) {
    const key = group.toUpperCase();
    this.thirdQualifyByGroup.set(key, (this.thirdQualifyByGroup.get(key) ?? 0) + 1);
  }

  slotTable(group, kind) {
    return this.groupSlots.get(`${group}|${kind}`) ?? new Map();
  }

  modalGroupPositions(group) {
    const used = new Set();
    const pick = (kind) => {
      const table = this.slotTable(group, kind);
      const team = argMaxExcluding(table, used);
      if (team) used.add(team);
      return team;
    };
    return {
      winner: pick(BracketSlotKind.GroupWinner),
      runnerUp: pick(BracketSlotKind.GroupRunnerUp),
      third: pick(BracketSlotKind.GroupThird),
    };
  }
}

function argMaxExcluding(tally, excluded) {
  let bestKey = "";
  let bestVal = -1;
  for (const [key, val] of [...tally.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (excluded.has(key)) continue;
    if (val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey;
}

function argMax(tally) {
  let bestKey = "";
  let bestVal = -1;
  for (const [key, val] of [...tally.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey;
}

function buildGroupStandings(orderedGroups, fixtures, modalTables) {
  return orderedGroups.map((g) => {
    const ranked = modalTables.get(g.name).rank();
    const rows = ranked.map((s, idx) => ({
      position: idx + 1,
      teamId: s.teamId,
      teamName: s.teamName ?? s.teamId,
      played: s.played,
      won: s.won,
      drawn: s.drawn,
      lost: s.lost,
      goalsFor: s.goalsFor,
      goalsAgainst: s.goalsAgainst,
      goalDiff: s.goalDiff,
      points: s.points,
    }));

    const groupFixtures = fixtures.filter((f) => f.group.toLowerCase() === g.name.toLowerCase());
    const played = groupFixtures.filter((f) => f.isPlayed && f.homeGoals != null).length;
    return {
      group: g.name,
      playedMatches: played,
      predictedMatches: groupFixtures.length - played,
      totalMatches: groupFixtures.length,
      standings: rows,
    };
  });
}

export class SimulationService {
  constructor(config, saveTournamentSnapshot = null) {
    this.config = config;
    this.saveTournamentSnapshot = saveTournamentSnapshot;
    this.db = getDb();
  }

  run(simulations = null, seed = null, saveSnapshot = true) {
    const db = this.db;
    const groups = db
      .prepare("SELECT name, teamIds FROM Groups")
      .all()
      .map((g) => ({ name: g.name, teamIds: JSON.parse(g.teamIds) }))
      .sort((a, b) => a.name.localeCompare(b.name, "en"));

    const fixtures = db.prepare("SELECT * FROM Fixtures").all().map((f) => ({
      id: f.id,
      group: f.group,
      homeTeamId: f.homeTeamId,
      awayTeamId: f.awayTeamId,
      isPlayed: !!f.isPlayed,
      homeGoals: f.homeGoals,
      awayGoals: f.awayGoals,
    }));
    const fifaPoints = this.fifaPoints();
    const teamNames = new Map(db.prepare("SELECT id, name FROM Teams").all().map((t) => [t.id, t.name]));

    const teams = [];
    const teamSeen = new Set();
    for (const g of groups) for (const t of g.teamIds) if (!teamSeen.has(t)) { teamSeen.add(t); teams.push(t); }

    const seedValue = seed ?? this.config.simulationSeed ?? Math.floor(Date.now() % 2147483647);
    const rng = createRng(seedValue);
    const n = simulations ?? this.config.simulationCount;

    const counters = new Map(teams.map((t) => [t, newCounter()]));
    const slotTally = new SlotTally();
    const predictionContext = PredictionContext.create(this.config);
    const sampler = new MatchSamplerCache((h, a) => predictionContext.predictPair(h, a));

    for (let i = 0; i < n; i++) {
      const groupSlots = new Map();
      const thirds = [];

      for (const group of groups) {
        const table = this.simulateGroup(group, fixtures, fifaPoints, sampler, rng);
        const ranked = table.rank();
        for (const standing of ranked) {
          const c = counters.get(standing.teamId);
          c.groupPoints += standing.points;
          c.groupGoalsFor += standing.goalsFor;
          c.groupGoalsAgainst += standing.goalsAgainst;
          c.groupPlayed += standing.played;
          c.groupWon += standing.won;
          c.groupDrawn += standing.drawn;
          c.groupLost += standing.lost;
        }

        counters.get(ranked[0].teamId).winGroup++;
        groupSlots.set(group.name, {
          winner: ranked[0].teamId,
          runnerUp: ranked[1].teamId,
          third: ranked[2].teamId,
        });
        thirds.push(ranked[2]);

        slotTally.countGroupSlot(group.name, BracketSlotKind.GroupWinner, ranked[0].teamId);
        slotTally.countGroupSlot(group.name, BracketSlotKind.GroupRunnerUp, ranked[1].teamId);
        slotTally.countGroupSlot(group.name, BracketSlotKind.GroupThird, ranked[2].teamId);
      }

      const bestThirds = GroupTable.rankBestThirds(thirds, fifaPoints).slice(0, 8);
      for (const slots of groupSlots.values()) {
        counters.get(slots.winner).qualify++;
        counters.get(slots.runnerUp).qualify++;
      }
      for (const t of bestThirds) counters.get(t.teamId).qualify++;

      for (const t of bestThirds) slotTally.countThirdQualified(t.group);
      const thirdAssignments = assignThirdPlaceGroups(bestThirds.map((t) => t.group));
      for (const [tieId, groupName] of thirdAssignments) slotTally.countThirdAssignment(tieId, groupName);

      this.runKnockout(groupSlots, bestThirds, thirdAssignments, sampler, rng, counters);
    }

    const teamProbabilities = teams
      .map((team) => {
        const group = groups.find((g) => g.teamIds.includes(team)).name;
        const c = counters.get(team);
        return {
          teamId: team,
          group,
          winGroup: c.winGroup / n,
          qualify: c.qualify / n,
          reachRoundOf16: c.r16 / n,
          reachQuarterFinal: c.qf / n,
          reachSemiFinal: c.sf / n,
          reachFinal: c.final / n,
          winTournament: c.champion / n,
          expectedGroupPoints: roundHalfToEven(c.groupPoints / n, 2),
        };
      })
      .sort((a, b) => b.winTournament - a.winTournament);

    const orderedGroups = [...groups].sort((a, b) => a.name.localeCompare(b.name, "en"));
    const modalTables = new Map();
    for (const g of orderedGroups) {
      const table = this.buildModalGroupTable(g, fixtures, fifaPoints, sampler);
      for (const s of table.standings.values()) s.teamName = teamNames.get(s.teamId) ?? s.teamId;
      modalTables.set(g.name, table);
    }

    const projection = {
      generatedAt: new Date(),
      simulations: n,
      modelName: "Final",
      inputSummaryHash: this.inputHash(groups, fixtures, n, seed ?? this.config.simulationSeed),
      teams: teamProbabilities,
      bracket: this.buildBracketProjection(slotTally, teamNames, sampler, orderedGroups, modalTables, fifaPoints),
      groupStandings: buildGroupStandings(orderedGroups, fixtures, modalTables),
    };

    if (saveSnapshot && this.saveTournamentSnapshot) {
      this.saveTournamentSnapshot(projection);
    }
    return projection;
  }

  runGroupStandings(simulations = null, seed = null) {
    const projection = this.run(simulations, seed, false);
    return { simulations: projection.simulations, groups: projection.groupStandings };
  }

  simulateGroup(group, fixtures, fifaPoints, sampler, rng) {
    const table = new GroupTable({ name: group.name, teamIds: group.teamIds }, fifaPoints);
    for (let i = 0; i < group.teamIds.length; i++) {
      for (let j = i + 1; j < group.teamIds.length; j++) {
        const a = group.teamIds[i];
        const b = group.teamIds[j];
        const known = SimulationService.knownFixtureScore(group.name, a, b, fixtures);
        const score = known ?? sampler.sampleScore(a, b, rng);
        table.addMatch({
          group: group.name,
          teamA: a,
          teamB: b,
          goalsA: score.home,
          goalsB: score.away,
          knownResult: known !== null,
        });
      }
    }
    return table;
  }

  buildModalGroupTable(group, fixtures, fifaPoints, sampler) {
    const table = new GroupTable({ name: group.name, teamIds: group.teamIds }, fifaPoints);
    for (let i = 0; i < group.teamIds.length; i++) {
      for (let j = i + 1; j < group.teamIds.length; j++) {
        const a = group.teamIds[i];
        const b = group.teamIds[j];
        const known = SimulationService.knownFixtureScore(group.name, a, b, fixtures);
        let goalsA;
        let goalsB;
        if (known !== null) {
          goalsA = known.home;
          goalsB = known.away;
        } else {
          const mls = sampler.getPrediction(a, b).bestPrediction.mostLikelyScore;
          goalsA = mls ? mls.home : 0;
          goalsB = mls ? mls.away : 0;
        }
        table.addMatch({ group: group.name, teamA: a, teamB: b, goalsA, goalsB, knownResult: known !== null });
      }
    }
    return table;
  }

  static knownFixtureScore(group, a, b, fixtures) {
    const fixture = fixtures.find(
      (f) =>
        f.group.toLowerCase() === group.toLowerCase() &&
        ((f.homeTeamId === a && f.awayTeamId === b) || (f.homeTeamId === b && f.awayTeamId === a))
    );
    if (!fixture || !fixture.isPlayed || fixture.homeGoals == null || fixture.awayGoals == null) return null;
    return fixture.homeTeamId === a
      ? { home: fixture.homeGoals, away: fixture.awayGoals }
      : { home: fixture.awayGoals, away: fixture.homeGoals };
  }

  runKnockout(groupSlots, bestThirds, thirdAssignments, sampler, rng, counters) {
    const winners = new Map();
    const thirdByGroup = new Map();
    for (const t of bestThirds) thirdByGroup.set(t.group.toUpperCase(), t.teamId);

    const resolveSlot = (tie, slot) => {
      switch (slot.kind) {
        case BracketSlotKind.GroupWinner:
          return groupSlots.get(slot.group).winner;
        case BracketSlotKind.GroupRunnerUp:
          return groupSlots.get(slot.group).runnerUp;
        case BracketSlotKind.GroupThird:
          return thirdByGroup.get(thirdAssignments.get(tie.id).toUpperCase());
        case BracketSlotKind.WinnerOfTie:
          return winners.get(slot.tieId);
        default:
          throw new Error(`Unsupported bracket slot ${slot.kind}.`);
      }
    };

    const playTie = (tie) => {
      const home = resolveSlot(tie, tie.home);
      const away = resolveSlot(tie, tie.away);
      const winner = sampler.knockoutWinner(home, away, rng);
      winners.set(tie.id, winner);
      return winner;
    };

    const runRound = (ties, countWinner) => {
      for (const tie of ties) countWinner(playTie(tie));
    };

    runRound(RoundOf32, (team) => counters.get(team).r16++);
    runRound(RoundOf16, (team) => counters.get(team).qf++);
    runRound(QuarterFinals, (team) => counters.get(team).sf++);
    runRound(SemiFinals, (team) => counters.get(team).final++);

    const champion = playTie(Final);
    counters.get(champion).champion++;
  }

  fifaPoints() {
    const rows = this.db.prepare("SELECT teamId, value, asOf FROM Ratings WHERE type = ?").all(RatingType.Fifa);
    const byTeam = new Map();
    for (const r of rows) {
      const t = new Date(r.asOf).getTime();
      const existing = byTeam.get(r.teamId);
      if (!existing || t > existing.t) byTeam.set(r.teamId, { value: r.value, t });
    }
    return new Map([...byTeam].map(([k, v]) => [k, v.value]));
  }

  buildBracketProjection(tally, teamNames, sampler, groups, modalTables, fifaPoints) {
    const realRows = this.db
      .prepare("SELECT * FROM Results WHERE tournament = ?")
      .all(WORLD_CUP_TOURNAMENT)
      .map((r) => ({ ...r, date: new Date(r.date) }));
    const knockoutResults = new Map();
    for (const r of realRows) {
      const key = pairKey(r.homeTeamId, r.awayTeamId);
      const existing = knockoutResults.get(key);
      if (!existing || r.date.getTime() > existing.date.getTime()) knockoutResults.set(key, r);
    }

    const groupSlots = new Map();
    const thirdByGroup = new Map();
    const thirdStandings = [];
    for (const g of groups) {
      const ranked = modalTables.get(g.name).rank();
      groupSlots.set(g.name, { winner: ranked[0].teamId, runnerUp: ranked[1].teamId, third: ranked[2].teamId });
      thirdByGroup.set(g.name.toUpperCase(), ranked[2].teamId);
      thirdStandings.push(ranked[2]);
    }

    const bestThirdGroups = GroupTable.rankBestThirds(thirdStandings, fifaPoints)
      .slice(0, 8)
      .map((s) => s.group);

    let thirdAssignments = new Map();
    if (bestThirdGroups.length === 8) {
      thirdAssignments = assignThirdPlaceGroups(bestThirdGroups);
    }

    const tieProjections = [];
    const winners = new Map();

    for (const tie of KnockoutTies) {
      const homeId = resolveProjectedSlot(tie, tie.home, groupSlots, thirdByGroup, thirdAssignments, winners);
      const awayId = resolveProjectedSlot(tie, tie.away, groupSlots, thirdByGroup, thirdAssignments, winners);

      if (!homeId || !awayId) {
        winners.set(tie.id, homeId || awayId || "");
        continue;
      }

      const prediction = sampler.getPrediction(homeId, awayId);
      const outcome = prediction.bestPrediction.outcome.normalize();
      const realResult = knockoutResults.get(pairKey(homeId, awayId)) ?? null;
      const isPlayed = realResult !== null;
      let homeGoals = null;
      let awayGoals = null;
      const predicted = prediction.bestPrediction.mostLikelyScore;
      let mostLikely = predicted ? { home: predicted.home, away: predicted.away } : null;
      let winnerId;

      if (realResult !== null) {
        const oriented = orientGoals(realResult, homeId);
        homeGoals = oriented.home;
        awayGoals = oriented.away;
        mostLikely = { home: homeGoals, away: awayGoals };
        winnerId = homeGoals >= awayGoals ? homeId : awayId;
      } else {
        winnerId = outcome.homeWin >= outcome.awayWin ? homeId : awayId;
      }

      winners.set(tie.id, winnerId);

      tieProjections.push({
        tieId: tie.id,
        stage: tie.stage,
        homeTeamId: homeId,
        awayTeamId: awayId,
        homeTeamName: nameOf(teamNames, homeId),
        awayTeamName: nameOf(teamNames, awayId),
        homeSlotLabel: slotLabel(tie.home),
        awaySlotLabel: slotLabel(tie.away),
        outcome,
        mostLikelyScore: mostLikely,
        winnerTeamId: winnerId,
        winnerTeamName: nameOf(teamNames, winnerId),
        isPlayed,
        homeGoals,
        awayGoals,
      });
    }

    return { ties: tieProjections };
  }

  inputHash(groups, fixtures, simulations, seed) {
    const groupTokens = groups.map((g) => `${g.name}:${g.teamIds.join("-")}`);
    const resultTokens = fixtures
      .filter((f) => f.isPlayed && f.homeGoals != null && f.awayGoals != null)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((f) => `${f.id}:${f.homeGoals}-${f.awayGoals}`);
    return getSha256(`${simulations}|${seed}|${groupTokens.join("|")}|${resultTokens.join("|")}`);
  }
}

function resolveProjectedSlot(tie, slot, groupSlots, thirdByGroup, thirdAssignments, winners) {
  switch (slot.kind) {
    case BracketSlotKind.GroupWinner:
      return groupSlots.get(slot.group)?.winner ?? "";
    case BracketSlotKind.GroupRunnerUp:
      return groupSlots.get(slot.group)?.runnerUp ?? "";
    case BracketSlotKind.GroupThird: {
      const group = thirdAssignments.get(tie.id);
      return group ? thirdByGroup.get(group.toUpperCase()) ?? "" : "";
    }
    case BracketSlotKind.WinnerOfTie:
      return winners.get(slot.tieId) ?? "";
    default:
      return "";
  }
}

function slotLabel(slot) {
  switch (slot.kind) {
    case BracketSlotKind.GroupWinner:
      return `Ganador ${slot.group}`;
    case BracketSlotKind.GroupRunnerUp:
      return `2º ${slot.group}`;
    case BracketSlotKind.GroupThird:
      return `3º (${(slot.thirdPlaceGroupOptions ?? []).join("/")})`;
    case BracketSlotKind.WinnerOfTie:
      return `Ganador ${slot.tieId}`;
    default:
      return "";
  }
}

function nameOf(names, id) {
  if (!id) return "";
  return names.get(id) ?? id;
}

function pairKey(a, b) {
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

function orientGoals(result, homeId) {
  return result.homeTeamId === homeId
    ? { home: result.homeGoals, away: result.awayGoals }
    : { home: result.awayGoals, away: result.homeGoals };
}
