import { BracketSlotKind, KnockoutStage } from "../../domain/enums.js";

const winner = (group) => ({ kind: BracketSlotKind.GroupWinner, group });
const runnerUp = (group) => ({ kind: BracketSlotKind.GroupRunnerUp, group });
const third = (...groups) => ({ kind: BracketSlotKind.GroupThird, thirdPlaceGroupOptions: groups });
const winnerOf = (tieId) => ({ kind: BracketSlotKind.WinnerOfTie, tieId });

export const RoundOf32 = [
  { id: 73, stage: KnockoutStage.RoundOf32, home: runnerUp("A"), away: runnerUp("B") },
  { id: 74, stage: KnockoutStage.RoundOf32, home: winner("E"), away: third("A", "B", "C", "D", "F") },
  { id: 75, stage: KnockoutStage.RoundOf32, home: winner("F"), away: runnerUp("C") },
  { id: 76, stage: KnockoutStage.RoundOf32, home: winner("C"), away: runnerUp("F") },
  { id: 77, stage: KnockoutStage.RoundOf32, home: winner("I"), away: third("C", "D", "F", "G", "H") },
  { id: 78, stage: KnockoutStage.RoundOf32, home: runnerUp("E"), away: runnerUp("I") },
  { id: 79, stage: KnockoutStage.RoundOf32, home: winner("A"), away: third("C", "E", "F", "H", "I") },
  { id: 80, stage: KnockoutStage.RoundOf32, home: winner("L"), away: third("E", "H", "I", "J", "K") },
  { id: 81, stage: KnockoutStage.RoundOf32, home: winner("D"), away: third("B", "E", "F", "I", "J") },
  { id: 82, stage: KnockoutStage.RoundOf32, home: winner("G"), away: third("A", "E", "H", "I", "J") },
  { id: 83, stage: KnockoutStage.RoundOf32, home: runnerUp("K"), away: runnerUp("L") },
  { id: 84, stage: KnockoutStage.RoundOf32, home: winner("H"), away: runnerUp("J") },
  { id: 85, stage: KnockoutStage.RoundOf32, home: winner("B"), away: third("E", "F", "G", "I", "J") },
  { id: 86, stage: KnockoutStage.RoundOf32, home: winner("J"), away: runnerUp("H") },
  { id: 87, stage: KnockoutStage.RoundOf32, home: winner("K"), away: third("D", "E", "I", "J", "L") },
  { id: 88, stage: KnockoutStage.RoundOf32, home: runnerUp("D"), away: runnerUp("G") },
];

export const RoundOf16 = [
  { id: 89, stage: KnockoutStage.RoundOf16, home: winnerOf(74), away: winnerOf(77) },
  { id: 90, stage: KnockoutStage.RoundOf16, home: winnerOf(73), away: winnerOf(75) },
  { id: 91, stage: KnockoutStage.RoundOf16, home: winnerOf(76), away: winnerOf(78) },
  { id: 92, stage: KnockoutStage.RoundOf16, home: winnerOf(79), away: winnerOf(80) },
  { id: 93, stage: KnockoutStage.RoundOf16, home: winnerOf(83), away: winnerOf(84) },
  { id: 94, stage: KnockoutStage.RoundOf16, home: winnerOf(81), away: winnerOf(82) },
  { id: 95, stage: KnockoutStage.RoundOf16, home: winnerOf(86), away: winnerOf(88) },
  { id: 96, stage: KnockoutStage.RoundOf16, home: winnerOf(85), away: winnerOf(87) },
];

export const QuarterFinals = [
  { id: 97, stage: KnockoutStage.QuarterFinal, home: winnerOf(89), away: winnerOf(90) },
  { id: 98, stage: KnockoutStage.QuarterFinal, home: winnerOf(93), away: winnerOf(94) },
  { id: 99, stage: KnockoutStage.QuarterFinal, home: winnerOf(91), away: winnerOf(92) },
  { id: 100, stage: KnockoutStage.QuarterFinal, home: winnerOf(95), away: winnerOf(96) },
];

export const SemiFinals = [
  { id: 101, stage: KnockoutStage.SemiFinal, home: winnerOf(97), away: winnerOf(98) },
  { id: 102, stage: KnockoutStage.SemiFinal, home: winnerOf(99), away: winnerOf(100) },
];

export const Final = { id: 104, stage: KnockoutStage.Final, home: winnerOf(101), away: winnerOf(102) };

export const KnockoutTies = [...RoundOf32, ...RoundOf16, ...QuarterFinals, ...SemiFinals, Final];

function thirdOptions(tie) {
  return tie.home.kind === BracketSlotKind.GroupThird
    ? tie.home.thirdPlaceGroupOptions ?? []
    : tie.away.thirdPlaceGroupOptions ?? [];
}

function groupOrder(group) {
  return group.length === 0 ? Number.MAX_SAFE_INTEGER : group.charCodeAt(0) - "A".charCodeAt(0);
}

export function assignThirdPlaceGroups(qualifiedThirdGroups) {
  if (qualifiedThirdGroups.length !== 8) {
    throw new Error(
      `El cuadro 2026 requiere exactamente ocho grupos con terceros clasificados, pero recibió ${qualifiedThirdGroups.length}.`
    );
  }

  const qualified = new Set(qualifiedThirdGroups.map((g) => g.toUpperCase()));
  const isQualified = (g) => qualified.has(g.toUpperCase());

  const slots = RoundOf32.filter(
    (t) => t.home.kind === BracketSlotKind.GroupThird || t.away.kind === BracketSlotKind.GroupThird
  )
    .map((t) => ({ tieId: t.id, options: thirdOptions(t) }))
    .sort((a, b) => {
      const ca = a.options.filter(isQualified).length;
      const cb = b.options.filter(isQualified).length;
      return ca - cb || a.tieId - b.tieId;
    });

  const assigned = new Map();
  const used = new Set();

  const tryAssign = (index) => {
    if (index === slots.length) return true;
    const slot = slots[index];
    const candidates = slot.options.filter(isQualified).sort((a, b) => groupOrder(a) - groupOrder(b));
    for (const group of candidates) {
      const upper = group.toUpperCase();
      if (used.has(upper)) continue;
      used.add(upper);
      assigned.set(slot.tieId, group);
      if (tryAssign(index + 1)) return true;
      assigned.delete(slot.tieId);
      used.delete(upper);
    }
    return false;
  };

  if (!tryAssign(0)) {
    throw new Error(
      `No se pudieron asignar los grupos de terceros ${[...qualifiedThirdGroups].sort().join(",")} a los cruces oficiales de 2026.`
    );
  }

  return assigned;
}
