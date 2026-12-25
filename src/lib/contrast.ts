/** Accept opaque, six-digit sRGB colours. */
export function isHexColour(hex: string) {
  return /^#[a-f\d]{6}$/i.test(hex);
}

export function bodyContrastLabel(ratio: number) {
  const passes = ratio >= 4.5;
  const rounded = ratio.toFixed(2);
  const shown = !passes && rounded === "4.50" ? "<4.50" : rounded;
  return `${shown}:1 · ${passes ? "Meets" : "Below"} 4.5:1 for body text`;
}

function luminance(hex: string) {
  if (!isHexColour(hex)) return null;
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(first: string, second: string) {
  const a = luminance(first),
    b = luminance(second);
  if (a === null || b === null) return null;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
