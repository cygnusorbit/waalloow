/** Shown under a price when it is still saved in another currency than the site's. */
export const staleNote = (saved: string, site: string): string => (saved === site ? "" : `Still priced in ${saved}. Saving moves it to ${site}; the amount is not converted.`);
