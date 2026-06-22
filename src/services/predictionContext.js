import { RatingType } from "../domain/enums.js";
import { createFixture } from "../domain/models.js";
import { allTeams, allRatings, allResults, allFixtureContexts } from "../data/repository.js";
import { NullModel } from "../predictors/nullModel.js";
import { FifaRankingModel } from "../predictors/fifaRankingModel.js";
import { EloModel } from "../predictors/eloModel.js";
import { RecentFormModel } from "../predictors/recentFormModel.js";
import { GoalModel } from "../predictors/goalModel.js";
import { GoalPlusRecentContextModel } from "../predictors/goalPlusRecentContextModel.js";
import { selectFinalPrediction } from "../predictors/finalPredictionSelector.js";

export class PredictionContext {
  constructor(config) {
    const teams = allTeams();
    const ratings = allRatings();
    const results = allResults();
    const fixtureContexts = allFixtureContexts();

    this.teamsById = new Map(teams.map((t) => [t.id, t]));
    this.fixtureContextsById = new Map(fixtureContexts.map((c) => [c.fixtureId, c]));
    this.recentResultCount = config.recentResultCount;

    this.ratingCache = new Map();
    this.recentResultsCache = new Map();
    this.resultsByTeam = new Map();
    this.ratingsByTeamType = new Map();

    for (const r of results) {
      this.pushIndex(this.resultsByTeam, r.homeTeamId, r);
      if (r.awayTeamId !== r.homeTeamId) this.pushIndex(this.resultsByTeam, r.awayTeamId, r);
    }
    for (const r of ratings) {
      this.pushIndex(this.ratingsByTeamType, `${r.teamId}|${r.type}`, r);
    }

    const goal = new GoalModel(results, config.goalModelYearsWindow);
    this.predictors = [
      new NullModel(),
      new FifaRankingModel(),
      new EloModel(),
      new RecentFormModel(),
      goal,
      new GoalPlusRecentContextModel(goal),
    ];
  }

  static create(config) {
    return new PredictionContext(config);
  }

  predictPair(homeId, awayId) {
    const fixture = createFixture({
      id: `pair:${homeId}:${awayId}`,
      homeTeamId: homeId,
      awayTeamId: awayId,
      neutralVenue: true,
    });
    return this.predict(fixture);
  }

  predict(fixture) {
    const context = this.buildContext(fixture);
    const ladder = this.predictors.map((p) => p.predict(context));
    return {
      fixture,
      homeTeamName: context.homeTeam.name,
      awayTeamName: context.awayTeam.name,
      predictions: ladder,
      bestPrediction: selectFinalPrediction(ladder),
    };
  }

  buildContext(fixture) {
    const home = this.teamsById.get(fixture.homeTeamId) ?? { id: fixture.homeTeamId, name: fixture.homeTeamId };
    const away = this.teamsById.get(fixture.awayTeamId) ?? { id: fixture.awayTeamId, name: fixture.awayTeamId };

    return {
      fixture,
      homeTeam: home,
      awayTeam: away,
      homeElo: this.latestRating(fixture.homeTeamId, RatingType.Elo),
      awayElo: this.latestRating(fixture.awayTeamId, RatingType.Elo),
      homeFifaRank: this.latestRating(fixture.homeTeamId, RatingType.Fifa),
      awayFifaRank: this.latestRating(fixture.awayTeamId, RatingType.Fifa),
      homeRecentMatchHistory: this.recentResults(fixture.homeTeamId),
      awayRecentMatchHistory: this.recentResults(fixture.awayTeamId),
      fixtureContext: this.fixtureContextsById.get(fixture.id) ?? null,
    };
  }

  latestRating(teamId, type) {
    const key = `${teamId}|${type}`;
    if (this.ratingCache.has(key)) return this.ratingCache.get(key);
    const list = this.ratingsByTeamType.get(key) ?? [];
    let best = null;
    for (const r of list) {
      if (best === null || r.asOf.getTime() > best.asOf.getTime()) best = r;
    }
    this.ratingCache.set(key, best);
    return best;
  }

  recentResults(teamId) {
    if (this.recentResultsCache.has(teamId)) return this.recentResultsCache.get(teamId);
    const list = this.resultsByTeam.get(teamId) ?? [];
    const recent = [...list].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, this.recentResultCount);
    this.recentResultsCache.set(teamId, recent);
    return recent;
  }

  pushIndex(map, key, value) {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  }
}
