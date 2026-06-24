/**
 * Single source of truth for utilization ↔ capacity calculations.
 * Rule: utilizationRate is the primary field; netCapacity is always derived from it.
 *
 * utilizationRate (%) = (totalCapacity - netCapacity) / totalCapacity * 100
 * netCapacity (h)     = round(totalCapacity * (1 - utilizationRate / 100))
 */

/** Derive netCapacity from utilizationRate. */
export function computeNetCapacity(totalCapacity: number, utilizationRate: number): number {
  return Math.round(totalCapacity * (1 - utilizationRate / 100));
}

/** Derive utilizationRate from netCapacity. */
export function computeUtilizationRate(totalCapacity: number, netCapacity: number): number {
  if (totalCapacity === 0) return 0;
  return Math.round(((totalCapacity - netCapacity) / totalCapacity) * 100);
}
