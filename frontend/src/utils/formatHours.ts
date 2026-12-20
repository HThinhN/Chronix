import { hours } from '../types/study'

export function formatHours(minutes: number) {
  return hours(Math.round(minutes * 100 / 60))
}
