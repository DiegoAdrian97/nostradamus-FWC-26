export function roundHalfToEven(value, digits = 0) {
  if (!Number.isFinite(value)) return value;
  const factor = Math.pow(10, digits);
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;

  let roundedScaled;
  const epsilon = 1e-9;
  if (Math.abs(diff - 0.5) < epsilon) {
    roundedScaled = floor % 2 === 0 ? floor : floor + 1;
  } else {
    roundedScaled = Math.round(scaled);
  }
  return roundedScaled / factor;
}
