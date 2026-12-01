import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"

import "@workspace/ui/globals.css"
// A deployment's colour overrides (docs/INSTANCES.md). A separate module, and
// imported after the design system, because Vite hoists a glob's imports to the
// top of the file it is written in: inline here, they would load first and
// lose the cascade.
import "@/lib/instance-theme.ts"
import { App } from "./App.tsx"
import { loadBrandPalette } from "@/lib/brand-palette.ts"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { LocaleProvider } from "@/i18n"
import { AuthProvider } from "@/lib/admin-auth"
import { fetchServerInfo } from "@/lib/use-server-info"

// Vite's BASE_URL carries a trailing slash ("/demo/", or "/" in dev). React
// Router wants it without one, so strip it and fall back to "/" — that keeps
// dev and the sub-path deployment on a single code path, with no hardcoded
// "/demo" anywhere in the app.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/"

// This deployment's own brand palette, from GET /api/server. Started before
// the render rather than inside it: it writes custom properties on :root, so
// it has nothing to do with the React tree and no reason to wait for one.
loadBrandPalette()
void fetchServerInfo().then(
  ({ name }) => {
    if (name) document.title = name
  },
  () => {
    // Keep the HTML title while the server is unavailable.
  }
)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LocaleProvider>
        <BrowserRouter basename={basename}>
          {/* App-wide, not just /admin*: the marketplace header also needs
              to know whether an operator is signed in (admin-only nav). */}
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </LocaleProvider>
    </ThemeProvider>
  </StrictMode>
)
