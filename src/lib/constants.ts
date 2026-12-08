// Shared limits used by BOTH frontend (PasteBox) and backend (guard.ts)
// Single source of truth so client and server never drift out of sync.
export const MAX_INPUT_CHARS = 5000;
export const MIN_INPUT_CHARS = 3;
export const DEFAULT_VISIBLE_QUESTIONS = 6;