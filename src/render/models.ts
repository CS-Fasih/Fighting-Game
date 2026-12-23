// Which models have been built. While the roster is being modelled, missing fighters borrow the first one.
export const MODELS = new Set<string>(['joule', 'broth', 'terminus', 'stat', 'suds', 'velvet', 'sameday', 'lullaby', 'brine', 'latch', 'bramble', 'dirtnap', 'curfew']);
export const modelId = (id: string): string => (MODELS.has(id) ? id : MODELS.has(id.replace(/_off$/, '')) ? id.replace(/_off$/, '') : 'joule');

/** finished spectators */
export const FANS: string[] = ['fan01', 'fan02', 'fan03', 'fan04'];
