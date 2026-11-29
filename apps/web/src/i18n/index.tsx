/* eslint-disable react-refresh/only-export-components */
import * as React from "react"

import en from "./en.json"
import es from "./es.json"

/**
 * Dot-path + {token} interpolation resolver, exposed as a React context so
 * components can look up microcopy from the en/es dictionaries.
 */

type Dictionary = Record<string, unknown>

const DEFAULT_LOCALE = "es"

function isPlainObject(value: unknown): value is Dictionary {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** `override` wins key by key; nested objects merge rather than replace. */
function deepMerge(base: Dictionary, override: Dictionary): Dictionary {
  const merged: Dictionary = { ...base }
  for (const [key, value] of Object.entries(override)) {
    const current = merged[key]
    merged[key] =
      isPlainObject(current) && isPlainObject(value)
        ? deepMerge(current, value)
        : value
  }
  return merged
}

// A deployment's strings (src/instance/i18n/<locale>.json; docs/INSTANCES.md)
// layer over Limen's, and a file for a locale Limen lacks adds that locale
// (it should carry its own "$name"). Empty in Limen itself.
const instanceDictionaries = import.meta.glob<Dictionary>(
  "../instance/i18n/*.json",
  { eager: true, import: "default" }
)

const dictionaries: Record<string, Dictionary> = { es, en }
for (const [path, override] of Object.entries(instanceDictionaries)) {
  const locale = path
    .split("/")
    .pop()!
    .replace(/\.json$/, "")
  dictionaries[locale] = deepMerge(dictionaries[locale] ?? {}, override)
}

function getByPath(source: unknown, path: string): unknown {
  let node = source
  for (const segment of path.split(".")) {
    if (node == null || typeof node !== "object") return undefined
    node = (node as Dictionary)[segment]
  }
  return node
}

function interpolate(template: string, params?: Record<string, unknown>) {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, token: string) =>
    Object.prototype.hasOwnProperty.call(params, token)
      ? String(params[token])
      : match
  )
}

type I18nContextValue = {
  locale: string
  setLocale: (code: string) => void
  available: string[]
  t: (key: string, params?: Record<string, unknown>) => string
}

const I18nContext = React.createContext<I18nContextValue | undefined>(undefined)

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState(DEFAULT_LOCALE)

  const setLocale = React.useCallback((code: string) => {
    if (Object.prototype.hasOwnProperty.call(dictionaries, code)) {
      setLocaleState(code)
    }
  }, [])

  const t = React.useCallback(
    (key: string, params?: Record<string, unknown>) => {
      let value = getByPath(dictionaries[locale], key)
      if (typeof value !== "string") {
        value = getByPath(dictionaries[DEFAULT_LOCALE], key)
      }
      if (typeof value !== "string") return key
      return interpolate(value, params)
    },
    [locale]
  )

  React.useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = React.useMemo(
    () => ({ locale, setLocale, available: Object.keys(dictionaries), t }),
    [locale, setLocale, t]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = React.useContext(I18nContext)
  if (context === undefined) {
    throw new Error("useI18n must be used within a LocaleProvider")
  }
  return context
}

/** Each dictionary's own $name, so a locale option always reads in its own language. */
export function localeName(code: string) {
  return (dictionaries[code]?.$name as string) ?? code
}
