export {
  ANON_STORAGE_KEY,
  OPT_OUT_STORAGE_KEY,
  calendarDaysBetween,
  createAnalytics,
  readAnalyticsOptOut,
  secondsSinceSessionStart,
  setAnalyticsOptOut,
  startAnalytics,
  track,
} from "./analytics.ts";
export type { Analytics, AnalyticsClient, AnalyticsDeps, AnalyticsPage, EventProps } from "./analytics.ts";
export { startAutosave, useAutosave } from "./autosave.ts";
export { BACKUP_KEY, SAVE_KEY, loadGame, localStorageSaveStore } from "./saveStore.ts";
export type { LoadedGame, SaveStore } from "./saveStore.ts";
export const platformLayer = "platform";
