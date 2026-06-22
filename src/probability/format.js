
export function fmt2(value) {
  return value.toFixed(2);
}

export function fmtF1(value) {
  return value.toFixed(1);
}

export function fmt0(value) {
  return Math.round(value).toString();
}

export function fmtSigned(value) {
  const rounded = Math.round(value);
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}

export function fmtPercent(value, decimals = 1) {
  return `${(value * 100).toFixed(decimals)} %`;
}
