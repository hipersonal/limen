# Merkado · Consideraciones de diseño


## Enfoque de diseño

Merkado es una herramienta comunitaria para encontrar, ofrecer e intercambiar bienes y servicios. La interfaz debe resultar clara para personas con distintos niveles de experiencia digital; no debe exigir conocimientos técnicos ni vocabulario informático. Usabilidad, ergonomía y minimalismo son criterios permanentes para toda la plataforma.

Cada pantalla debe ayudar a entender dónde se está, qué se puede hacer, qué ocurrió y cuál es el siguiente paso. Priorizar palabras cotidianas, acciones reconocibles, controles cómodos de usar y contenido fácil de recorrer. Agrupar las opciones por tarea y mostrar primero las necesarias; dejar las opciones secundarias disponibles sin competir con la tarea principal.

Minimalismo significa quitar ruido y esfuerzo innecesario, no quitar instrucciones, contexto, estados, opciones de privacidad ni formas de recuperarse de un error. Evitar jerga, abreviaturas sin explicar, controles redundantes, adornos que distraigan y acciones representadas solo por iconos cuando el significado no sea evidente. No compactar reduciendo el texto principal, el contraste o el área táctil.

Mantener la identidad visual de Merkado y los componentes compartidos. Resolver primero claridad, accesibilidad, privacidad y consistencia; la decoración queda subordinada a esos objetivos. Las decisiones detalladas de interacción, estados, accesibilidad y adaptación se rigen por [`docs/ux-ui/UX-UI-STANDARD.md`](docs/ux-ui/UX-UI-STANDARD.md).

## Colors

The palette is anchored in a refined grayscale sequence that provides depth without relying on heavy shadows. 

- **Primary (#6366f1):** A vibrant Indigo used for primary actions, active states, and focus indicators.
- **Secondary (#0f172a):** A deep Slate reserved for the sidebar, high-level navigation, and primary headings to provide a grounded, authoritative feel.
- **Neutral/Background (#f8fafc):** A cool, airy light gray used for the main canvas to differentiate from the pure white (`#ffffff`) used for card surfaces.
- **Borders:** A consistent `slate-200` (#e2e8f0) is used for all structural outlines.

## Typography

This design system utilizes **Inter** for all UI elements to ensure maximum legibility across different resolutions. The type scale is built on a modular 4px scale, prioritizing hierarchical contrast through weight and letter spacing rather than just size.

For tabular data and CMS ID strings, **JetBrains Mono** is introduced as a secondary font to provide technical clarity. Labels and "Overlines" should use the `label-md` style with increased tracking to differentiate metadata from body content.

## Layout & Spacing

The layout follows a **Fixed-Fluid hybrid model**. The sidebar is fixed in width (with a collapsed state), while the main content area occupies a fluid container with a maximum width of 1440px to prevent line lengths from becoming unreadable on ultra-wide monitors.

A strict 8px spacing system governs all margins and paddings. 
- **Desktop:** 32px outer page margins, 24px gutters between cards.
- **Tablet:** 24px outer page margins, 16px gutters.
- **Mobile:** 16px outer page margins, single-column stack.

Internal card padding should default to 24px (`p-6` in utility terms) to maintain the high-quality whitespace characteristic of modern dashboards.

## Elevation & Depth

This design system favors **Tonal Layers** over traditional shadows. Depth is communicated through color stepping:
- **Level 0 (Background):** `slate-50` (#f8fafc) - The base canvas.
- **Level 1 (Cards/Sidebar):** `white` (#ffffff) or `slate-950` - Surfaces that sit on the canvas.
- **Outlines:** Instead of shadows, use 1px solid borders (`slate-200`) to define object boundaries.

**Subtle Shadows:** A single, extremely soft ambient shadow is permitted for floating elements like dropdowns and modals: `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`.

## Shapes

The design system employs a **Rounded** (8px/0.5rem) corner language. This specific radius strikes a balance between the clinical feel of sharp corners and the overly casual nature of fully rounded shapes.

- **Standard Elements (Buttons, Inputs, Cards):** 8px radius.
- **Large Elements (Modals, Feature Sections):** 12px or 16px radius (`rounded-xl`).
- **Pill Elements:** Status badges and count indicators in the sidebar must use a full `9999px` radius to distinguish them as non-interactive metadata.

## Components

### Buttons
- **Primary:** Solid Indigo with white text. High-contrast.
- **Secondary:** White background with `slate-200` border and `slate-900` text.
- **Ghost:** No border or background; appears on hover. Used for utility actions in tables.

### Sidebar
The sidebar is the primary navigation hub. It uses a dark theme (Secondary color) or a clean white theme with a right-hand border. Sections are collapsible with chevron icons. Active states are indicated by a 2px vertical Indigo bar on the leading edge or a subtle background tint.

### Cards
Cards are the primary container for dashboard content. They feature a 1px `slate-200` border, white background, and no shadow. Headers within cards should be separated by a subtle horizontal rule.

### Inputs & Selects
Form fields use an 8px radius, a 1px border, and a 2px Indigo ring on `:focus`. Placeholder text should be `slate-400`.

### Badges/Chips
Status indicators (e.g., "Published", "Draft") use a "Pill" shape with low-saturation backgrounds (e.g., soft green for success) and high-saturation text for readability. Counts in the sidebar use a neutral `slate-100` background.

# ShadCn Theme Specs

```
---
name: Limen ZeroOne
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#464554'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#767586'
  outline-variant: '#c7c4d7'
  surface-tint: '#494bd6'
  primary: '#4648d4'
  on-primary: '#ffffff'
  primary-container: '#6063ee'
  on-primary-container: '#fffbff'
  inverse-primary: '#c0c1ff'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#904900'
  on-tertiary: '#ffffff'
  tertiary-container: '#b55d00'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c0c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2f2ebe'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#ffdcc5'
  tertiary-fixed-dim: '#ffb783'
  on-tertiary-fixed: '#301400'
  on-tertiary-fixed-variant: '#703700'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  display:
    fontFamily: Montserrat
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Montserrat
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Montserrat
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
  code:
    fontFamily: jetbrainsMono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-max: 1440px
  sidebar-width: 280px
  sidebar-collapsed: 64px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 32px
---
```
