export class SourceMetadata {
  constructor(name, kind, fetchedAt = null, notes = null) {
    this.name = name;
    this.kind = kind;
    this.fetchedAt = fetchedAt;
    this.notes = notes;
  }

  get key() {
    return `${this.name}|${this.kind}|${this.notes ?? ""}`;
  }

  static get fifaRankings() {
    return new SourceMetadata("FIFA Rankings", "ranking", null, "https://www.fifa.com/fifa-world-ranking/");
  }
  static get eloRatings() {
    return new SourceMetadata("Elo Ratings", "ranking", null, "https://eloratings.net/");
  }
  static get apiFootball() {
    return new SourceMetadata("API-Football", "api", null, "https://www.api-football.com/documentation-v3");
  }
  static get availabilityNews() {
    return new SourceMetadata("Availability News", "news", null, "Curated news sources classified with OpenRouter");
  }
  static get historicalResultsCsv() {
    return new SourceMetadata(
      "Historical Results CSV",
      "file",
      null,
      "https://raw.githubusercontent.com/martj42/international_results/master/results.csv"
    );
  }

  toJSON() {
    return { name: this.name, kind: this.kind, fetchedAt: this.fetchedAt, notes: this.notes };
  }
}

export function distinctSources(sources) {
  const seen = new Set();
  const out = [];
  for (const s of sources) {
    if (!seen.has(s.key)) {
      seen.add(s.key);
      out.push(s);
    }
  }
  return out;
}
