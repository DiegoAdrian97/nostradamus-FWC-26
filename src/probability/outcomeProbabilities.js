export class OutcomeProbabilities {
  constructor(homeWin, draw, awayWin) {
    this.homeWin = homeWin;
    this.draw = draw;
    this.awayWin = awayWin;
  }

  static get uniform() {
    return new OutcomeProbabilities(1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0);
  }

  get total() {
    return this.homeWin + this.draw + this.awayWin;
  }

  get topPick() {
    if (this.homeWin >= this.draw && this.homeWin >= this.awayWin) return "Home";
    if (this.draw >= this.homeWin && this.draw >= this.awayWin) return "Draw";
    return "Away";
  }

  get isValid() {
    const total = this.total;
    return (
      this.homeWin >= 0 &&
      this.draw >= 0 &&
      this.awayWin >= 0 &&
      total > 0 &&
      !Number.isNaN(total) &&
      Number.isFinite(total)
    );
  }

  normalize() {
    const total = this.total;
    if (total <= 0 || Number.isNaN(total) || !Number.isFinite(total)) {
      return OutcomeProbabilities.uniform;
    }
    return new OutcomeProbabilities(this.homeWin / total, this.draw / total, this.awayWin / total);
  }

  toJSON() {
    return {
      homeWin: this.homeWin,
      draw: this.draw,
      awayWin: this.awayWin,
      total: this.total,
      topPick: this.topPick,
    };
  }
}
