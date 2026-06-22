
export const RatingType = Object.freeze({ Fifa: 0, Elo: 1 });

export const KnockoutStage = Object.freeze({
  RoundOf32: 0,
  RoundOf16: 1,
  QuarterFinal: 2,
  SemiFinal: 3,
  Final: 4,
});

export const BracketSlotKind = Object.freeze({
  GroupWinner: 0,
  GroupRunnerUp: 1,
  GroupThird: 2,
  WinnerOfTie: 3,
});

export const AvailabilityClaimStatus = Object.freeze({
  ConfirmedOutInjury: 0,
  ConfirmedOutIllness: 1,
  ConfirmedOutSuspension: 2,
  ConfirmedOutOther: 3,
  Doubtful: 4,
  FitnessConcern: 5,
  Rumor: 6,
  Available: 7,
  NotRelevant: 8,
});

export const AvailabilityEvidenceLevel = Object.freeze({
  Official: 0,
  ReputableReported: 1,
  ReportedUncertain: 2,
  Unsupported: 3,
});
