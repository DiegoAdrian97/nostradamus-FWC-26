import { PredictionContext } from "./predictionContext.js";
import { findFixture, allFixtures } from "../data/repository.js";

export class PredictionService {
  constructor(config) {
    this.config = config;
  }

  predictFixture(fixtureId) {
    const fixture = findFixture(fixtureId);
    if (fixture === null) return null;
    return PredictionContext.create(this.config).predict(fixture);
  }

  predictPair(homeId, awayId) {
    return PredictionContext.create(this.config).predictPair(homeId, awayId);
  }

  predict(fixture) {
    return PredictionContext.create(this.config).predict(fixture);
  }

  predictFixtures(fixtures) {
    const ctx = PredictionContext.create(this.config);
    return fixtures.map((f) => ctx.predict(f));
  }

  predictAllFixtures() {
    const ctx = PredictionContext.create(this.config);
    return allFixtures().map((f) => ctx.predict(f));
  }
}
