export const banksPath = '/finance/bank-accounts';
export const checkOptionsPath = '/finance/check-options';
export const checkDirections = ['received', 'issued'] as const;
export type CheckDirection = (typeof checkDirections)[number];
export const checksPath = (direction: CheckDirection) => `/finance/checks/${direction}`;

export function isCheckDirection(value: unknown): value is CheckDirection {
  return value === 'received' || value === 'issued';
}
