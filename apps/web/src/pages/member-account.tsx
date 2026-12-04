import * as React from "react"
import { Link, Navigate, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { MemberPageContent, MemberPageFrame, MemberPageNotice, MemberPageTitle } from "@/components/member-page"
import { useCities } from "@/data/cities"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  createMarketInterest,
  deleteMarketInterest,
  getMyInterestsPage,
  getOpportunityPreferences,
  setMarketInterestActive,
  setOpportunityPreferences,
  type ExchangeMode,
  type MarketInterest,
  type OpportunityPreference,
} from "@/lib/api"
import { useMapSearchOrigin } from "@/lib/use-map-search-origin"

export function MemberAccountPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()
  if (state.status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />
  return <MemberPageFrame><MemberPageContent className="max-w-3xl gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><MemberPageTitle>{t("memberAccount.title")}</MemberPageTitle><Button variant="outline" render={<Link to="/" />}>{t("nav.home")}</Button></div>
    {state.status === "loading" ? <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice> : <InterestSettings key={state.user.id} />}
  </MemberPageContent></MemberPageFrame>
}

function InterestSettings() {
  const { t, locale } = useI18n()
  const catalog = useCategoryCatalog()
  const { cities, defaultCity } = useCities()
  const origin = useMapSearchOrigin(defaultCity)
  const [preferences, setPreferences] = React.useState<OpportunityPreference | null>(null)
  const [interests, setInterests] = React.useState<MarketInterest[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [kind, setKind] = React.useState<"goods" | "services">("goods")
  const [mode, setMode] = React.useState<ExchangeMode>("both")
  const [category, setCategory] = React.useState("")
  const [tags, setTags] = React.useState("")
  const [city, setCity] = React.useState(defaultCity)
  const [radius, setRadius] = React.useState(5)
  const [useArea, setUseArea] = React.useState(true)
  const categoryOptions = catalog.categories.filter((item) => item.slug !== "all")
  const categoryName = (slug: string) => {
    const found = categoryOptions.find((item) => item.slug === slug)
    return found ? (locale === "en" ? found.nameEn : found.nameEs) ?? slug : slug
  }

  const refresh = React.useCallback(async () => {
    setFailed(false)
    try {
      const [prefs, page] = await Promise.all([getOpportunityPreferences(), getMyInterestsPage({ limit: 50 })])
      setPreferences(prefs); setInterests(page.items)
    } catch { setFailed(true) }
  }, [])
  React.useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  async function toggleReceiving(value: boolean) {
    if (!preferences) return
    setBusy(true); setFailed(false)
    try {
      const saved = await setOpportunityPreferences(preferences.receive_listing_matches, value, false, 5)
      setPreferences(saved)
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  async function addInterest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const selectedCategory = category || categoryOptions[0]?.slug || ""
    if (!selectedCategory) return
    setBusy(true); setFailed(false)
    try {
      const point = city === defaultCity && useArea ? origin.origin : undefined
      await createMarketInterest({
        kind, mode, category: selectedCategory,
        tags: tags.split(",").map((item) => item.trim().toLowerCase().replaceAll(" ", "-")).filter(Boolean),
        city, lng: point?.[0] ?? null, lat: point?.[1] ?? null, radius_km: radius, is_active: true,
      })
      setTags(""); await refresh()
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  async function updateInterest(item: MarketInterest, action: "toggle" | "remove") {
    setBusy(true); setFailed(false)
    try {
      if (action === "remove") await deleteMarketInterest(item.id)
      else await setMarketInterestActive(item.id, !item.is_active)
      await refresh()
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  const label = "grid gap-1.5 text-sm font-medium"
  const select = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
  return <div className="space-y-5">
    {failed && <MemberPageNotice kind="error" action={<Button size="sm" variant="outline" onClick={() => void refresh()}>{t("communityPush.retry")}</Button>}>{t("memberAccount.error")}</MemberPageNotice>}
    <section aria-labelledby="receive-title" className="space-y-4 pb-6 border-b">
      <header className="space-y-1"><h2 id="receive-title" className="text-lg font-semibold">{t("memberAccount.receiveTitle")}</h2><p className="text-sm text-muted-foreground">{t("memberAccount.receiveDescription")}</p></header>
      <div>
        {!preferences ? <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice> : <label className="flex items-start gap-3 text-sm"><input className="mt-1 size-4" type="checkbox" checked={preferences.receive_offers} disabled={busy} onChange={(event) => void toggleReceiving(event.target.checked)} /><span>{t("memberAccount.receiveToggle")}</span></label>}
        <p className="mb-0 mt-3 text-sm text-muted-foreground">{t("memberAccount.privacy")}</p>
      </div>
    </section>
    <section aria-labelledby="interests-title" className="space-y-4 pt-1">
      <header className="space-y-1"><h2 id="interests-title" className="text-lg font-semibold">{t("memberAccount.interestsTitle")}</h2><p className="text-sm text-muted-foreground">{t("memberAccount.interestsDescription")}</p></header>
      <div className="space-y-4">
        {interests && interests.length > 0 ? <ul className="m-0 list-none divide-y p-0">{interests.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><p className="m-0 font-medium">{categoryName(item.category)} · {item.kind === "goods" ? t("opportunities.goods") : t("opportunities.services")}</p><p className="m-0 text-sm text-muted-foreground">{item.city || t("communityPush.anyCity")} · {item.radius_km} km{item.tags.length ? ` · ${item.tags.join(", ")}` : ""} · {t(item.is_active ? "memberAccount.active" : "memberAccount.paused")}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => void updateInterest(item, "toggle")}>{t(item.is_active ? "memberAccount.pause" : "memberAccount.activate")}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => void updateInterest(item, "remove")}>{t("memberAccount.remove")}</Button></div></li>)}</ul> : interests && <p className="text-sm text-muted-foreground">{t("memberAccount.noInterests")}</p>}
        <form className="space-y-4 border-t pt-5" onSubmit={(event) => void addInterest(event)}>
          <h3 className="m-0 text-base font-semibold">{t("memberAccount.addInterest")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>{t("opportunities.kind")}<select className={select} value={kind} onChange={(event) => setKind(event.target.value as "goods" | "services")}><option value="goods">{t("opportunities.goods")}</option><option value="services">{t("opportunities.services")}</option></select></label>
            <label className={label}>{t("category.label")}<select className={select} value={category || categoryOptions[0]?.slug || ""} onChange={(event) => setCategory(event.target.value)} required>{categoryOptions.map((item) => <option key={item.slug} value={item.slug}>{(locale === "en" ? item.nameEn : item.nameEs) ?? item.slug}</option>)}</select></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>{t("opportunities.exchangeMode")}<select className={select} value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)}><option value="pesos">{t("opportunities.modePesos")}</option><option value="trueque">{t("opportunities.modeTrueque")}</option><option value="both">{t("opportunities.modeBoth")}</option></select></label>
            <label className={label}>{t("city.label")}<select className={select} value={city} onChange={(event) => setCity(event.target.value)}><option value="">{t("communityPush.anyCity")}</option>{cities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>{t("opportunities.tags")}<Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t("opportunities.tagsHint")} /></label>
            <label className={label}>{t("opportunities.radius")}<select className={select} value={radius} onChange={(event) => setRadius(Number(event.target.value))}>{[1, 2, 5, 10, 20, 50].map((km) => <option key={km} value={km}>{km} km</option>)}</select></label>
          </div>
          {city === defaultCity && origin.origin && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={useArea} onChange={(event) => setUseArea(event.target.checked)} /><span>{t("memberAccount.useArea")}</span></label>}
          <Button type="submit" disabled={busy || !categoryOptions.length}>{busy ? t("market.loading") : t("memberAccount.saveInterest")}</Button>
        </form>
      </div>
    </section>
  </div>
}
