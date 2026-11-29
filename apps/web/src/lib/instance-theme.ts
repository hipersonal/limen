/**
 * Loads a deployment's CSS (src/instance/*.css) for its side effect.
 *
 * Kept out of main.tsx on purpose: see the import there. Override semantic
 * colour tokens only (`:root { --primary: …; }`), never component styles, so
 * the design system's three-level token hierarchy keeps meaning what it says.
 * Empty in Limen itself.
 */

import.meta.glob("../instance/*.css", { eager: true })

export {}
