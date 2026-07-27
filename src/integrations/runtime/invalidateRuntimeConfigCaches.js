import { invalidateBookDuplicationCache } from "./settings/bookDuplicationLoader.js";
import { invalidateServerTimeoutCache } from "./settings/serverTimeoutLoader.js";
import { invalidateCentralAdminSettingsCache } from "../central-admin/settings/centralAdminSettingsLoader.js";

/** Clears runtime setting caches when business settings change. */
export const invalidateRuntimeConfigCaches = () => {
  invalidateBookDuplicationCache();
  invalidateServerTimeoutCache();
  invalidateCentralAdminSettingsCache();
};
