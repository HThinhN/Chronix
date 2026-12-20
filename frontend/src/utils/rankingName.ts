import { MAX_PROFILE_NAME_LENGTH } from './profileName.ts'
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export function rankingName(name: string): string {
  return Array.from(segmenter.segment(name), ({ segment }) => segment)
    .slice(0, MAX_PROFILE_NAME_LENGTH).join('')
}
