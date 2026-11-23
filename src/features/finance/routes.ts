export const banksPath = '/finance/bank-accounts';
export const accountTypesPath = `${banksPath}/types`;
export const checkManagementPath = '/finance/checks';
export const checkOptionsPath = '/finance/check-options';
export const checkDirections = ['received', 'issued'] as const;
export type CheckDirection = (typeof checkDirections)[number];
export const checksPath = (direction: CheckDirection) => `${checkManagementPath}/${direction}`;
export const checkParty = (direction: CheckDirection) =>
  direction === 'received' ? 'drawer' : 'payee';

export function isCheckDirection(value: unknown): value is CheckDirection {
  return value === 'received' || value === 'issued';
}
