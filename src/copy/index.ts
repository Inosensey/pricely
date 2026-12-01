import { en, type Copy } from './en'

/**
 * The words the app shows. Right now it is always English.
 * To add another language later: create `fil.ts` with the same shape as `en.ts`
 * (typed as `Copy`) and choose between them here.
 */
export const copy: Copy = en
export type { Copy }
