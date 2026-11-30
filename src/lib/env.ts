/** Server-only. Never return this from an API response or log it. */
export function getWisprApiKey(): string | null {
  const value = process.env.WISPR_API_KEY?.trim();
  return value ? value : null;
}

/** Server-only. Never return this from an API response or log it. */
export function getModelApiKey(): string | null {
  const value = process.env.MODEL_API_KEY?.trim();
  return value ? value : null;
}

/** Boolean only. Never return the raw key value. */
export function isWisprKeySet(): boolean {
  return Boolean(getWisprApiKey());
}

/** Boolean only. Never return the raw key value. */
export function isModelKeySet(): boolean {
  return Boolean(getModelApiKey());
}
