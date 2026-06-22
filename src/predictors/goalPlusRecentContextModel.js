import { GoalModel } from "./goalModel.js";
import { roundHalfToEven } from "../probability/rounding.js";
import { SourceMetadata } from "../domain/sourceMetadata.js";
import { fmt2, fmtPercent } from "../probability/format.js";

export class GoalPlusRecentContextModel {
  constructor(arg, yearsWindow = 3) {
    this.goalModel = arg instanceof GoalModel ? arg : new GoalModel(arg, yearsWindow);
  }

  get name() {
    return "Goles + contexto reciente";
  }
  get priority() {
    return 5;
  }

  predict(context) {
    const eg = this.goalModel.expectedGoals(context);
    let homeGoals = eg.home;
    let awayGoals = eg.away;
    const degradedGoalModel = eg.degraded;
    const usedFeatures = ["Modelo de goles"];
    const missingFeatures = [];
    const drivers = [];
    let appliedContext = false;

    if (degradedGoalModel) missingFeatures.push("datos requeridos por el modelo de goles");

    const ctx = context.fixtureContext;
    if (ctx) {
      const hasRoleAwareImpact =
        ctx.unavailableHomeAttackImpact > 0 ||
        ctx.unavailableHomeDefenseImpact > 0 ||
        ctx.unavailableAwayAttackImpact > 0 ||
        ctx.unavailableAwayDefenseImpact > 0;

      if (hasRoleAwareImpact) {
        homeGoals *= Math.max(0.82, 1.0 - ctx.unavailableHomeAttackImpact);
        awayGoals *= Math.max(0.82, 1.0 - ctx.unavailableAwayAttackImpact);
        homeGoals *= 1.0 + ctx.unavailableAwayDefenseImpact;
        awayGoals *= 1.0 + ctx.unavailableHomeDefenseImpact;
        usedFeatures.push("Disponibilidad de jugadores");
        drivers.push(
          `Impacto por rol aplicado. Equipo A: ataque -${fmtPercent(ctx.unavailableHomeAttackImpact)}, defensa -${fmtPercent(ctx.unavailableHomeDefenseImpact)}; equipo B: ataque -${fmtPercent(ctx.unavailableAwayAttackImpact)}, defensa -${fmtPercent(ctx.unavailableAwayDefenseImpact)}.`
        );
        appliedContext = true;
      } else if (ctx.unavailableHomePlayers > 0 || ctx.unavailableAwayPlayers > 0) {
        homeGoals *= Math.max(0.86, 1.0 - ctx.unavailableHomePlayers * 0.02);
        awayGoals *= Math.max(0.86, 1.0 - ctx.unavailableAwayPlayers * 0.02);
        usedFeatures.push("Disponibilidad de jugadores");
        drivers.push(
          `Disponibilidad de jugadores aplicada. Bajas: equipo A ${ctx.unavailableHomePlayers}, equipo B ${ctx.unavailableAwayPlayers}.`
        );
        appliedContext = true;
      } else {
        missingFeatures.push("disponibilidad de jugadores con impacto");
      }

      if (ctx.hasLineups) missingFeatures.push("modelo de impacto de alineaciones");
      else missingFeatures.push("alineaciones");

      if (ctx.hasOdds) missingFeatures.push("calibración por cuotas");
      else missingFeatures.push("cuotas");
    } else {
      missingFeatures.push("disponibilidad de jugadores", "alineaciones", "cuotas");
    }

    const scoreline = this.goalModel.buildScoreline(homeGoals, awayGoals);
    usedFeatures.push(
      "Fuerza de ataque ajustada por rival",
      "Vulnerabilidad defensiva ajustada por rival",
      "Grilla de marcadores Dixon-Coles"
    );

    const degraded = degradedGoalModel || !appliedContext;
    const sources = [SourceMetadata.historicalResultsCsv, SourceMetadata.apiFootball];
    if (context.fixtureContext?.hasAvailabilityNews === true) sources.push(SourceMetadata.availabilityNews);

    return {
      predictorName: this.name,
      predictorPriority: this.priority,
      fixtureId: context.fixture.id,
      homeTeamId: context.homeTeam.id,
      awayTeamId: context.awayTeam.id,
      outcome: scoreline.toOutcome(),
      expectedHomeGoals: roundHalfToEven(homeGoals, 2),
      expectedAwayGoals: roundHalfToEven(awayGoals, 2),
      scoreline,
      mostLikelyScore: scoreline.mostLikelyScoreline(),
      explanation: appliedContext
        ? `Modelo de goles ajustado con contexto de fuentes. Goles esperados: ${context.homeTeam.name} ${fmt2(homeGoals)} - ${fmt2(awayGoals)} ${context.awayTeam.name}.`
        : `Ningún contexto de fuentes modificó el modelo de goles. Goles esperados: ${context.homeTeam.name} ${fmt2(homeGoals)} - ${fmt2(awayGoals)} ${context.awayTeam.name}.`,
      drivers: drivers.length === 0 ? ["No se aplicó ajuste de contexto"] : drivers,
      featuresUsed: usedFeatures,
      featuresMissing: missingFeatures,
      sources,
      degraded,
    };
  }
}
