/**
 * Vitest setup: configure React act() environment for jsdom.
 */
// @ts-ignore - globalThis.IS_REACT_ACT_ENVIRONMENT is a React test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
