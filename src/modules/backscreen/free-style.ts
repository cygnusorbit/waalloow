/** A pending start made from the library keeps "lib:<backdrop id>" in its style column (varchar 40 fits "lib:" + a UUID exactly). */
const LIB_PREFIX = "lib:";
export const libraryStyle = (backdropId: string): string => `${LIB_PREFIX}${backdropId}`;
export const libraryIdOf = (style: string): string | null => (style.startsWith(LIB_PREFIX) && style.length > LIB_PREFIX.length ? style.slice(LIB_PREFIX.length) : null);
