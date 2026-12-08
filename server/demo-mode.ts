/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/** Public fixture-backed experiences are available only by explicit opt-in. */
const PUBLIC_SIMULATOR_SLUGS = new Set([
  "lakshmi",
  "ramesh",
  "kamala",
  "shivanna",
]);

export function isDemoModeEnabled(
  value: string | undefined = process.env.DEMO_MODE
): boolean {
  return value === "true";
}

export function isPublicDemoSimulatorSlug(slug: string): boolean {
  return PUBLIC_SIMULATOR_SLUGS.has(slug);
}
