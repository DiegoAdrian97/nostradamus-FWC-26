
const ALIASES = {
  usa: "United States",
  "u.s.a": "United States",
  usmnt: "United States",
  "united states of america": "United States",
  bosnia: "Bosnia and Herzegovina",
  "bosnia herzegovina": "Bosnia and Herzegovina",
  "bosnia-herzegovina": "Bosnia and Herzegovina",
  "bosnia & herzegovina": "Bosnia and Herzegovina",
  "korea republic": "South Korea",
  "republic of korea": "South Korea",
  "south korea": "South Korea",
  "cabo verde": "Cape Verde",
  "cape verde islands": "Cape Verde",
  turkiye: "Turkey",
  "czech republic": "Czechia",
  "cote d'ivoire": "Ivory Coast",
  "côte d’ivoire": "Ivory Coast",
  "cote d’ivoire": "Ivory Coast",
  "dr congo": "Congo DR",
  "congo dr": "Congo DR",
  iran: "Iran",
  "ir iran": "Iran",
};

function removeDiacritics(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
}

export function canonicalName(name) {
  const cleaned = name.trim().replace(/\s+/g, " ");
  const key = removeDiacritics(cleaned).toLowerCase();
  return Object.prototype.hasOwnProperty.call(ALIASES, key) ? ALIASES[key] : cleaned;
}

export function toId(name) {
  const canonical = canonicalName(name);
  let ascii = removeDiacritics(canonical).toLowerCase();
  ascii = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return ascii;
}
