/**
 * Placeholder signed-in user for the consumer app's nav drawer (Figma
 * "SideNavBar (Contextual logic)"). The main site has no auth backend yet
 * (unlike /admin, which does — see lib/admin-auth.ts); this stands in until
 * a real session is wired up, at which point this becomes a data-source swap.
 */

export interface DemoUser {
  name: string
  /** i18n key under `nav.drawer.*` for the status subtitle. */
  subtitleKey: string
}

export const DEMO_USER: DemoUser = {
  name: "Roberto",
  subtitleKey: "nav.drawer.subtitle",
}
