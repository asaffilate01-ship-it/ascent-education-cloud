/** Source-only release gate. Never use a client flag as database authorization. */
export function franchiseManagementEnabled() {
  return import.meta.env.VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED === 'true' &&
    import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED === 'true';
}
