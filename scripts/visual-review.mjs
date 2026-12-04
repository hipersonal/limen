#!/usr/bin/env node

import fs from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { chromium } from "playwright"
import AxeBuilder from "@axe-core/playwright"

const args = process.argv.slice(2)
const options = new Map()
for (let index = 0; index < args.length; index += 1) {
  const [key, inlineValue] = args[index].split("=", 2)
  if (key.startsWith("--")) {
    options.set(key, inlineValue ?? args[index + 1] ?? "")
    if (
      inlineValue === undefined &&
      args[index + 1] &&
      !args[index + 1].startsWith("--")
    )
      index += 1
  }
}

if (options.has("--help") || options.has("-h")) {
  console.log(`Usage: node scripts/visual-review.mjs [options]

--url URL              Page to inspect (default: https://merkado.datalab.ar)
--viewport desktop|mobile  Viewport preset (default: desktop)
--width PX --height PX Override the selected viewport dimensions
--theme light|dark|system  Set the page theme for this review (default: system)
--selector CSS         Capture and inspect this element as well as the page
--mask CSS[,CSS]       Cover private elements in generated screenshots
--mask-color CSS       Mask fill color (default: neutral gray)
--auth-state FILE      Reuse a Playwright storage-state file for test login
--save-auth-state FILE Save cookies and local storage after the interaction flow
--actions FILE         JSON actions for click/fill/select/focus/press/scroll
--output DIR           Artifact directory (default: .artifacts/visual-review)
--no-axe               Skip the axe accessibility scan

Set PLAYWRIGHT_EXECUTABLE_PATH to use a system Chromium executable. The run
records screenshots, console/page errors, computed styles, axe findings, a
Playwright trace, and a video of the review session.`)
  process.exit(0)
}

const viewportName = options.get("--viewport") || "desktop"
const viewportPreset =
  viewportName === "mobile"
    ? { width: 390, height: 844, deviceScaleFactor: 1 }
    : { width: 1440, height: 1000, deviceScaleFactor: 1 }
if (!new Set(["desktop", "mobile"]).has(viewportName)) {
  throw new Error(`Unsupported viewport: ${viewportName}`)
}
const viewport = {
  ...viewportPreset,
  width: Number(options.get("--width") || viewportPreset.width),
  height: Number(options.get("--height") || viewportPreset.height),
}
if (
  !Number.isFinite(viewport.width) ||
  !Number.isFinite(viewport.height) ||
  viewport.width <= 0 ||
  viewport.height <= 0
) {
  throw new Error("Viewport width and height must be positive numbers")
}

const theme = options.get("--theme") || "system"
if (!new Set(["light", "dark", "system"]).has(theme)) {
  throw new Error(`Unsupported theme: ${theme}`)
}

const url = options.get("--url") || "https://merkado.datalab.ar"
const outputDir = path.resolve(
  options.get("--output") || ".artifacts/visual-review"
)
await fs.mkdir(outputDir, { recursive: true })

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
  args: process.getuid?.() === 0 ? ["--no-sandbox"] : [],
})
const context = await browser.newContext({
  viewport: { width: viewport.width, height: viewport.height },
  deviceScaleFactor: viewport.deviceScaleFactor,
  isMobile: viewportName === "mobile",
  hasTouch: viewportName === "mobile",
  colorScheme: theme === "dark" ? "dark" : "light",
  storageState: options.get("--auth-state") || undefined,
  recordVideo: {
    dir: outputDir,
    size: { width: viewport.width, height: viewport.height },
  },
})
await context.addInitScript((requestedTheme) => {
  try {
    if (requestedTheme === "system") localStorage.removeItem("theme")
    else localStorage.setItem("theme", requestedTheme)
  } catch {
    // The initial about:blank document has no storage origin.
  }
}, theme)
await context.tracing.start({
  screenshots: true,
  snapshots: true,
  sources: true,
})

const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text())
})
page.on("pageerror", (error) => pageErrors.push(error.message))

await page.goto(url, { waitUntil: "networkidle", timeout: 60000 })
const screenshotMasks = (options.get("--mask") || "")
  .split(",")
  .map((maskSelector) => maskSelector.trim())
  .filter(Boolean)
  .map((maskSelector) => page.locator(maskSelector))
const maskColor = options.get("--mask-color") || "#737373"
await page.screenshot({
  path: path.join(outputDir, `${viewportName}-full.png`),
  fullPage: true,
  mask: screenshotMasks,
  maskColor,
})
await page.screenshot({
  path: path.join(outputDir, `${viewportName}-viewport.png`),
  mask: screenshotMasks,
  maskColor,
})

const selector = options.get("--selector")
const selectedElement = selector ? page.locator(selector).first() : undefined
if (selectedElement) {
  await selectedElement.screenshot({
    path: path.join(outputDir, `${viewportName}-element.png`),
    mask: screenshotMasks,
    maskColor,
  })
}

const actionsFile = options.get("--actions")
const actionResults = []
if (actionsFile) {
  const actions = JSON.parse(await fs.readFile(actionsFile, "utf8"))
  for (const [index, action] of actions.entries()) {
    const locator = page.locator(action.selector).first()
    if (action.action === "click") await locator.click()
    else if (action.action === "fill") await locator.fill(action.value)
    else if (action.action === "check") await locator.check()
    else if (action.action === "uncheck") await locator.uncheck()
    else if (action.action === "selectOption")
      await locator.selectOption(action.value)
    else if (action.action === "focus") await locator.focus()
    else if (action.action === "press") await locator.press(action.value)
    else if (action.action === "scroll") {
      await locator.evaluate((element, offsets) => element.scrollBy(offsets), {
        left: action.scrollX ?? 0,
        top: action.scrollY ?? 0,
      })
    } else
      throw new Error(`Unsupported action at index ${index}: ${action.action}`)

    await page.waitForTimeout(action.waitMs ?? 250)
    const currentUrl = page.url()
    await page.screenshot({
      path: path.join(
        outputDir,
        `${viewportName}-step-${String(index + 1).padStart(2, "0")}.png`
      ),
      fullPage: true,
      mask: screenshotMasks,
      maskColor,
    })
    actionResults.push({
      index: index + 1,
      action: action.action,
      selector: action.selector,
      url: currentUrl,
    })
  }
}

const pageMetrics = await page.evaluate(() => ({
  title: document.title,
  url: location.href,
  resolvedTheme: document.documentElement.classList.contains("dark")
    ? "dark"
    : "light",
  viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
  document: {
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  },
  elementCount: document.querySelectorAll("*").length,
  landmarks: [
    ...document.querySelectorAll("main, header, nav, aside, footer"),
  ].map((element) => ({
    tag: element.tagName.toLowerCase(),
    label: element.getAttribute("aria-label"),
    role: element.getAttribute("role"),
  })),
}))

let elementMetrics
if (selectedElement) {
  elementMetrics = await selectedElement.evaluate((element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    return {
      tag: element.tagName.toLowerCase(),
      text: element.textContent?.trim().slice(0, 300),
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      styles: Object.fromEntries(
        [
          "display",
          "position",
          "color",
          "backgroundColor",
          "fontFamily",
          "fontSize",
          "fontWeight",
          "lineHeight",
          "margin",
          "padding",
          "gap",
          "borderRadius",
          "boxShadow",
          "overflow",
        ].map((property) => [property, style[property]])
      ),
    }
  })
}

let accessibility
if (!options.has("--no-axe")) {
  const results = await new AxeBuilder({ page }).analyze()
  accessibility = {
    violations: results.violations.map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      count: nodes.length,
      examples: nodes
        .slice(0, 3)
        .map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
    passes: results.passes.length,
    incomplete: results.incomplete.length,
  }
}

const report = {
  capturedAt: new Date().toISOString(),
  viewport: viewportName,
  theme,
  page: pageMetrics,
  element: elementMetrics,
  accessibility,
  consoleErrors,
  pageErrors,
  actions: actionResults,
}
await fs.writeFile(
  path.join(outputDir, `${viewportName}-report.json`),
  `${JSON.stringify(report, null, 2)}\n`
)
await context.tracing.stop({
  path: path.join(outputDir, `${viewportName}-trace.zip`),
})
if (options.has("--save-auth-state")) {
  const authStatePath = path.resolve(options.get("--save-auth-state"))
  await fs.mkdir(path.dirname(authStatePath), { recursive: true })
  await context.storageState({ path: authStatePath })
  await fs.chmod(authStatePath, 0o600)
  console.log(`Saved browser storage state to ${authStatePath}`)
}
await context.close()
await browser.close()

console.log(JSON.stringify({ ...report, outputDir }, null, 2))
