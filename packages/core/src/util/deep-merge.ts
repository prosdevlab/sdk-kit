/**
 * Deep merge utility
 * TODO: Implement full deep merge per specs/phase-1-core-sdk/plan.md
 */

export function deepMerge(
  target: Record<string, any>,
  source: Record<string, any>
): Record<string, any> {
  // Simple shallow merge for now
  // TODO: Implement proper deep merge
  return { ...target, ...source };
}
