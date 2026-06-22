import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { toId } from "./teamNameNormalizer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REGION_LOOKUP = JSON.parse(readFileSync(join(__dirname, "data", "region-lookup.json"), "utf8"));

const OVERRIDES = {
  "aland-islands": "ax",
  "american-samoa": "as",
  "aotearoa-new-zealand": "nz",
  aruba: "aw",
  "bosnia-and-herzegovina": "ba",
  "brunei-darussalam": "bn",
  "cabo-verde": "cv",
  "cape-verde": "cv",
  "canary-islands": "ic",
  "china-pr": "cn",
  "chinese-taipei": "tw",
  "congo-dr": "cd",
  curacao: "cw",
  czechoslovakia: "cz",
  "dem-rep-of-congo": "cd",
  "dr-congo": "cd",
  czechia: "cz",
  england: "gb-eng",
  "faroe-islands": "fo",
  "german-dr": "de",
  "hong-kong-china": "hk",
  "ir-iran": "ir",
  "ivory-coast": "ci",
  "korea-dpr": "kp",
  "korea-republic": "kr",
  "kyrgyz-republic": "kg",
  macau: "mo",
  micronesia: "fm",
  "north-korea": "kp",
  "north-macedonia": "mk",
  "northern-ireland": "gb-nir",
  palestine: "ps",
  "republic-of-ireland": "ie",
  reunion: "re",
  "south-korea": "kr",
  "st-lucia": "lc",
  "st-vincent-and-the-grenadines": "vc",
  syria: "sy",
  scotland: "gb-sct",
  turkey: "tr",
  "united-states": "us",
  venezuela: "ve",
  wales: "gb-wls",
};

function* candidates(teamId, teamName) {
  if (teamId && teamId.trim().length > 0) yield teamId.trim().toLowerCase();
  if (teamName && teamName.trim().length > 0) yield toId(teamName);
}

export function codeFor(teamId, teamName = null) {
  for (const candidate of candidates(teamId, teamName)) {
    if (Object.prototype.hasOwnProperty.call(OVERRIDES, candidate)) return OVERRIDES[candidate];
    if (Object.prototype.hasOwnProperty.call(REGION_LOOKUP, candidate)) return REGION_LOOKUP[candidate];
  }
  return null;
}
