import * as React from "react"
import { Link, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { Card } from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"

import { MessageReportForm } from "@/components/message-report-form"
import { ListingDetailLink } from "@/components/listing-detail-link"
import {
  MemberPageContent,
  MemberPageDescription,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useCities } from "@/data/cities"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  closeMarketNeed,
  createMarketNeed,
  createMemberCapacity,
  createMarketInterest,
  deleteMarketInterest,
  getMyInterestsPage,
  getMyCapacitiesPage,
  getMyNeedsPage,
  getOpportunitiesPage,
  getOpportunityMessages,
  getOpportunityPreferences,
  markOpportunityRead,
  markOpportunityMessagesRead,
  sendOpportunityMessage,
  UNREAD_MESSAGES_CHANGED_EVENT,
  setOpportunityPreferences,
  setMarketInterestActive,
  setMemberCapacityActive,
  type MarketInterest,
  type MarketNeed,
  type MemberCapacity,
  type ExchangeMode,
  type OpportunityMessage,
  type OpportunityNotice,
} from "@/lib/api"
import { useMapSearchOrigin } from "@/lib/use-map-search-origin"

type View = "inbox" | "needs" | "capacities" | "interests"
type Resource = "inbox" | "needs" | "capacities" | "preferences" | "interests"
type CollectionResource = "needs" | "capacities" | "interests"
const COLLECTION_PAGE_SIZE = 50
const resources: Resource[] = ["inbox", "needs", "capacities", "preferences", "interests"]

export function OpportunitiesPage() {
  const { t, locale } = useI18n()
  const { state } = useAdminAuth()
  const { cities, defaultCity } = useCities()
  const catalog = useCategoryCatalog()
  const user = state.status === "authenticated" ? state.user : null
  const [view, setView] = React.useState<View>("inbox")
  const [needs, setNeeds] = React.useState<MarketNeed[] | null>(null)
  const [capacities, setCapacities] = React.useState<MemberCapacity[] | null>(null)
  const [interests, setInterests] = React.useState<MarketInterest[] | null>(null)
  const [opportunities, setOpportunities] = React.useState<OpportunityNotice[] | null>(null)
  const [nextNeedOffset, setNextNeedOffset] = React.useState<number | null>(0)
  const [nextOfferOffset, setNextOfferOffset] = React.useState<number | null>(0)
  const [nextCollectionOffsets, setNextCollectionOffsets] = React.useState<
    Record<CollectionResource, number | null>
  >({ needs: null, capacities: null, interests: null })
  const [loadingMoreOpportunities, setLoadingMoreOpportunities] = React.useState(false)
  const [loadingMoreCollections, setLoadingMoreCollections] = React.useState<CollectionResource[]>([])
  const [failedMoreCollections, setFailedMoreCollections] = React.useState<CollectionResource[]>([])
  const [receiveListingMatches, setReceiveListingMatches] = React.useState(false)
  const [receiveOffers, setReceiveOffers] = React.useState(false)
  const [receiveCommunityOffers, setReceiveCommunityOffers] = React.useState(false)
  const [communityOfferRadiusKm, setCommunityOfferRadiusKm] = React.useState(5)
  const [savingPreferences, setSavingPreferences] = React.useState(false)
  const [preferencesLoaded, setPreferencesLoaded] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [failedResources, setFailedResources] = React.useState<Resource[]>([])
  const [loadingResources, setLoadingResources] = React.useState<Resource[]>([])
  const cityId = defaultCity
  const origin = useMapSearchOrigin(cityId)

  const loadResource = React.useCallback(async (resource: Resource) => {
    setLoadingResources((current) => current.includes(resource) ? current : [...current, resource])
    try {
      if (resource === "needs") {
        const page = await getMyNeedsPage({ limit: COLLECTION_PAGE_SIZE })
        setNeeds(page.items)
        setNextCollectionOffsets((current) => ({ ...current, needs: page.next_offset }))
        setFailedMoreCollections((current) => current.filter((item) => item !== "needs"))
      } else if (resource === "capacities") {
        const page = await getMyCapacitiesPage({ limit: COLLECTION_PAGE_SIZE })
        setCapacities(page.items)
        setNextCollectionOffsets((current) => ({ ...current, capacities: page.next_offset }))
        setFailedMoreCollections((current) => current.filter((item) => item !== "capacities"))
      } else if (resource === "interests") {
        const page = await getMyInterestsPage({ limit: COLLECTION_PAGE_SIZE })
        setInterests(page.items)
        setNextCollectionOffsets((current) => ({ ...current, interests: page.next_offset }))
        setFailedMoreCollections((current) => current.filter((item) => item !== "interests"))
      } else if (resource === "inbox") {
        const page = await getOpportunitiesPage()
        setOpportunities(page.items)
        setNextNeedOffset(page.nextNeedOffset)
        setNextOfferOffset(page.nextOfferOffset)
      } else {
        const preferences = await getOpportunityPreferences()
        setReceiveListingMatches(preferences.receive_listing_matches)
        setReceiveOffers(preferences.receive_offers)
        setReceiveCommunityOffers(preferences.receive_community_offers)
        setCommunityOfferRadiusKm(preferences.community_offer_radius_km)
        setPreferencesLoaded(true)
      }
      setFailedResources((current) => current.filter((item) => item !== resource))
    } catch {
      setFailedResources((current) => current.includes(resource) ? current : [...current, resource])
    } finally {
      setLoadingResources((current) => current.filter((item) => item !== resource))
    }
  }, [])

  const loadMoreCollection = React.useCallback(async (resource: CollectionResource) => {
    const offset = nextCollectionOffsets[resource]
    if (
      offset === null ||
      loadingMoreCollections.includes(resource) ||
      loadingResources.includes(resource)
    ) return
    setLoadingMoreCollections((current) => [...current, resource])
    try {
      if (resource === "needs") {
        const page = await getMyNeedsPage({ offset, limit: COLLECTION_PAGE_SIZE })
        setNeeds((current) => appendUniqueById(current, page.items))
        setNextCollectionOffsets((current) => ({ ...current, needs: page.next_offset }))
      } else if (resource === "capacities") {
        const page = await getMyCapacitiesPage({ offset, limit: COLLECTION_PAGE_SIZE })
        setCapacities((current) => appendUniqueById(current, page.items))
        setNextCollectionOffsets((current) => ({ ...current, capacities: page.next_offset }))
      } else {
        const page = await getMyInterestsPage({ offset, limit: COLLECTION_PAGE_SIZE })
        setInterests((current) => appendUniqueById(current, page.items))
        setNextCollectionOffsets((current) => ({ ...current, interests: page.next_offset }))
      }
      setFailedMoreCollections((current) => current.filter((item) => item !== resource))
    } catch {
      setFailedMoreCollections((current) => current.includes(resource) ? current : [...current, resource])
    } finally {
      setLoadingMoreCollections((current) => current.filter((item) => item !== resource))
    }
  }, [loadingMoreCollections, loadingResources, nextCollectionOffsets])

  const collectionPagination = (resource: CollectionResource) => {
    const hasMore = nextCollectionOffsets[resource] !== null
    const loadingMore = loadingMoreCollections.includes(resource)
    const loadingResource = loadingResources.includes(resource)
    const failedMore = failedMoreCollections.includes(resource)
    if (!hasMore && !failedMore) return null
    return (
      <div className="space-y-2 pt-2">
        {failedMore && (
          <MemberPageNotice
            kind="error"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => void loadMoreCollection(resource)}
                disabled={loadingMore || loadingResource}
              >
                {t("opportunities.retrySection")}
              </Button>
            }
          >
            {t("opportunities.sectionLoadError")}
          </MemberPageNotice>
        )}
        {hasMore && !failedMore && (
          <div className="flex justify-center">
            <Button
              variant="outline"
              onClick={() => void loadMoreCollection(resource)}
              disabled={loadingMore || loadingResource}
            >
              {loadingMore ? t("market.loading") : t("home.loadMore")}
            </Button>
          </div>
        )}
      </div>
    )
  }

  const refresh = React.useCallback(async () => {
    if (!user) return
    setLoading(true)
    setFailed(false)
    await Promise.all(resources.map((resource) => loadResource(resource)))
    setLoading(false)
  }, [loadResource, user])

  const sectionFailure = (resource: Resource) =>
    failedResources.includes(resource) ? (
      <MemberPageNotice
        kind="error"
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadResource(resource)}
            disabled={loadingResources.includes(resource)}
          >
            {loadingResources.includes(resource)
              ? t("market.loading")
              : t("opportunities.retrySection")}
          </Button>
        }
      >
        {t("opportunities.sectionLoadError")}
      </MemberPageNotice>
    ) : null

  const loadMoreOpportunities = React.useCallback(async () => {
    if (loadingMoreOpportunities || (nextNeedOffset === null && nextOfferOffset === null)) return
    setLoadingMoreOpportunities(true)
    setFailed(false)
    try {
      const page = await getOpportunitiesPage(nextNeedOffset, nextOfferOffset)
      setOpportunities((current) => {
        const existing = new Set((current ?? []).map(({ source_type, id }) => `${source_type}:${id}`))
        const additions = page.items.filter(
          ({ source_type, id }) => !existing.has(`${source_type}:${id}`)
        )
        return [...(current ?? []), ...additions].sort((a, b) =>
          b.created_at.localeCompare(a.created_at)
        )
      })
      setNextNeedOffset(page.nextNeedOffset)
      setNextOfferOffset(page.nextOfferOffset)
    } catch {
      setFailed(true)
    } finally {
      setLoadingMoreOpportunities(false)
    }
  }, [loadingMoreOpportunities, nextNeedOffset, nextOfferOffset])

  React.useEffect(() => {
    if (!user) return
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [user, refresh])

  const categories = catalog.categories.filter(({ slug }) => slug !== "all")
  const cityOptions = cities
  const tabs: { id: View; label: string }[] = [
    { id: "inbox", label: t("opportunities.inbox") },
    { id: "needs", label: t("opportunities.needs") },
    { id: "capacities", label: t("opportunities.capacities") },
    { id: "interests", label: t("opportunities.interests") },
  ]

  return (
    <MemberPageFrame>
      <MemberPageContent>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <MemberPageTitle>{t("opportunities.title")}</MemberPageTitle>
            <MemberPageDescription>{t("opportunities.subtitle")}</MemberPageDescription>
          </div>
          <Button variant="outline" render={<Link to="/" />}>{t("nav.home")}</Button>
        </div>

        {state.status === "loading" && (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        )}
        {state.status === "anonymous" && (
          <p><Link className="text-primary underline" to="/admin/login">{t("market.signIn")}</Link></p>
        )}
        {user && (
          <>
            <div className="flex flex-wrap gap-2 border-b" role="tablist" aria-label={t("opportunities.title")}>
              {tabs.map((tab) => (
                <Button
                  key={tab.id}
                  id={`opportunities-tab-${tab.id}`}
                  role="tab"
                  aria-selected={view === tab.id}
                  variant={view === tab.id ? "default" : "ghost"}
                  onClick={() => setView(tab.id)}
                >
                  {tab.label}
                  {tab.id === "inbox" && opportunities?.some(({ read_at }) => !read_at) && (
                    <span className="ms-1 size-2 rounded-full bg-accent" aria-label={t("opportunities.unread")} />
                  )}
                </Button>
              ))}
            </div>
            {failed && (
              <MemberPageNotice kind="error">{t("market.error")}</MemberPageNotice>
            )}
            {loading && (
              <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
            )}

            <label className="flex items-start gap-2 rounded-md border bg-card p-3 text-sm">
              <input
                type="checkbox"
                checked={receiveListingMatches}
                disabled={!preferencesLoaded || savingPreferences}
                onChange={(event) => {
                  const enabled = event.target.checked
                  setReceiveListingMatches(enabled)
                  setSavingPreferences(true)
                  setOpportunityPreferences(
                    enabled,
                    receiveOffers,
                    receiveCommunityOffers,
                    communityOfferRadiusKm
                  )
                    .catch(() => {
                      setReceiveListingMatches(!enabled)
                      setFailed(true)
                    })
                    .finally(() => setSavingPreferences(false))
                }}
              />
              <span>{t("opportunities.listingMatchPreference")}</span>
            </label>

            <label className="flex items-start gap-2 rounded-md border bg-card p-3 text-sm">
              <input
                type="checkbox"
                checked={receiveOffers}
                disabled={!preferencesLoaded || savingPreferences}
                onChange={(event) => {
                  const enabled = event.target.checked
                  setReceiveOffers(enabled)
                  setSavingPreferences(true)
                  setOpportunityPreferences(
                    receiveListingMatches,
                    enabled,
                    receiveCommunityOffers,
                    communityOfferRadiusKm
                  )
                    .catch(() => {
                      setReceiveOffers(!enabled)
                      setFailed(true)
                    })
                    .finally(() => setSavingPreferences(false))
                }}
              />
              <span>{t("opportunities.offerMatchPreference")}</span>
            </label>

            <label className="flex items-start gap-2 rounded-md border bg-card p-3 text-sm">
              <input
                type="checkbox"
                checked={receiveCommunityOffers}
                disabled={!preferencesLoaded || savingPreferences}
                onChange={(event) => {
                  const enabled = event.target.checked
                  setReceiveCommunityOffers(enabled)
                  setSavingPreferences(true)
                  setOpportunityPreferences(
                    receiveListingMatches,
                    receiveOffers,
                    enabled,
                    communityOfferRadiusKm
                  )
                    .catch(() => {
                      setReceiveCommunityOffers(!enabled)
                      setFailed(true)
                    })
                    .finally(() => setSavingPreferences(false))
                }}
              />
              <span>{t("opportunities.communityOfferPreference")}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label htmlFor="community-offer-radius" className="text-muted-foreground">
                {t("opportunities.communityOfferRadius")}
              </label>
              <select
                id="community-offer-radius"
                className="h-9 rounded-md border bg-background px-2"
                value={communityOfferRadiusKm}
                disabled={!preferencesLoaded || savingPreferences}
                onChange={(event) => {
                  const nextRadius = Number(event.target.value)
                  const previousRadius = communityOfferRadiusKm
                  setCommunityOfferRadiusKm(nextRadius)
                  setSavingPreferences(true)
                  setOpportunityPreferences(
                    receiveListingMatches,
                    receiveOffers,
                    receiveCommunityOffers,
                    nextRadius
                  )
                    .catch(() => {
                      setCommunityOfferRadiusKm(previousRadius)
                      setFailed(true)
                    })
                    .finally(() => setSavingPreferences(false))
                }}
              >
                {[1, 2, 5, 10, 20, 50].map((radius) => (
                  <option key={radius} value={radius}>{radius} km</option>
                ))}
              </select>
              <span className="text-xs text-muted-foreground">
                {t("opportunities.communityOfferPrivacy")} {" "}
                <Link className="text-primary underline" to="/">
                  {t("opportunities.communityOfferMapLink")}
                </Link>
              </span>
            </div>
            {sectionFailure("preferences")}

            {view === "inbox" && (
              <section className="space-y-3" role="tabpanel" aria-labelledby="opportunities-tab-inbox">
                {sectionFailure("inbox")}
                {!loading && opportunities?.length === 0 && (
                  <MemberPageNotice kind="empty">{t("opportunities.emptyInbox")}</MemberPageNotice>
                )}
                {opportunities?.map((notice) => (
                  <OpportunityCard
                    key={notice.id}
                    notice={notice}
                    userId={user.id}
                    onRead={async () => {
                      await markOpportunityRead(notice.id)
                      setOpportunities((current) => current?.map((item) =>
                        item.id === notice.id && item.source_type === notice.source_type
                          ? { ...item, read_at: new Date().toISOString() }
                          : item
                      ) ?? null)
                    }}
                  />
                ))}
                {opportunities !== null && (nextNeedOffset !== null || nextOfferOffset !== null) && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      onClick={() => void loadMoreOpportunities()}
                      disabled={loadingMoreOpportunities}
                    >
                      {loadingMoreOpportunities ? t("market.loading") : t("home.loadMore")}
                    </Button>
                  </div>
                )}
              </section>
            )}

            {view === "needs" && (
              <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]" role="tabpanel" aria-labelledby="opportunities-tab-needs">
                <div className="space-y-3">
                  <h2 className="m-0 text-lg font-semibold">{t("opportunities.myNeeds")}</h2>
                  {sectionFailure("needs")}
                  {!loading && needs?.length === 0 && (
                    <MemberPageNotice kind="empty">{t("opportunities.emptyNeeds")}</MemberPageNotice>
                  )}
                  {needs?.map((need) => (
                    <Card key={need.id} size="sm" role="article" className="gap-2 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="m-0 font-semibold">{need.title}</h3>
                          <p className="m-0 text-sm text-muted-foreground">{need.category} · {t(`opportunities.mode${need.mode === "pesos" ? "Pesos" : need.mode === "trueque" ? "Trueque" : "Both"}`)} · {need.city || t("opportunities.anywhereInCity")} · {need.radius_km} km</p>
                        </div>
                        {need.status === "open" && <Button size="sm" variant="outline" onClick={() => void closeMarketNeed(need.id).then(refresh).catch(() => setFailed(true))}>{t("opportunities.closeNeed")}</Button>}
                      </div>
                      {need.description && <p className="mb-0 text-sm">{need.description}</p>}
                      <p className="mb-0 text-xs text-muted-foreground">{t("opportunities.expires", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(need.expires_at)) })}</p>
                    </Card>
                  ))}
                  {collectionPagination("needs")}
                </div>
                <NeedForm
                  categories={categories}
                  cities={cityOptions}
                  defaultCity={defaultCity}
                  origin={origin.origin}
                  onCreated={refresh}
                />
              </section>
            )}

            {view === "capacities" && (
              <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]" role="tabpanel" aria-labelledby="opportunities-tab-capacities">
                <div className="space-y-3">
                  <h2 className="m-0 text-lg font-semibold">{t("opportunities.myCapacities")}</h2>
                  {sectionFailure("capacities")}
                  {!loading && capacities?.length === 0 && (
                    <MemberPageNotice kind="empty">{t("opportunities.emptyCapacities")}</MemberPageNotice>
                  )}
                  {capacities?.map((capacity) => (
                    <Card key={capacity.id} size="sm" role="article" className="flex-row items-start justify-between gap-3 shadow-sm">
                      <div>
                        <h3 className="m-0 font-semibold">{capacity.title}</h3>
                        <p className="m-0 text-sm text-muted-foreground">{capacity.kind === "goods" ? t("opportunities.goods") : t("opportunities.services")} · {capacity.category} · {t(`opportunities.mode${capacity.mode === "pesos" ? "Pesos" : capacity.mode === "trueque" ? "Trueque" : "Both"}`)} · {capacity.city || t("opportunities.anywhereInCity")}</p>
                        {capacity.description && <p className="mb-0 mt-2 text-sm">{capacity.description}</p>}
                      </div>
                      <Button size="sm" variant="outline" onClick={() => void setMemberCapacityActive(capacity.id, !capacity.is_active).then(refresh).catch(() => setFailed(true))}>
                        {t(capacity.is_active ? "opportunities.pause" : "opportunities.activate")}
                      </Button>
                    </Card>
                  ))}
                  {collectionPagination("capacities")}
                </div>
                <CapacityForm
                  categories={categories}
                  cities={cityOptions}
                  defaultCity={defaultCity}
                  origin={origin.origin}
                  onCreated={refresh}
                />
              </section>
            )}

            {view === "interests" && (
              <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]" role="tabpanel" aria-labelledby="opportunities-tab-interests">
                <div className="space-y-3">
                  <h2 className="m-0 text-lg font-semibold">{t("opportunities.myInterests")}</h2>
                  {sectionFailure("interests")}
                  {!loading && interests?.length === 0 && (
                    <MemberPageNotice kind="empty">{t("opportunities.emptyInterests")}</MemberPageNotice>
                  )}
                  {interests?.map((interest) => (
                    <Card key={interest.id} size="sm" role="article" className="flex-row items-start justify-between gap-3 shadow-sm">
                      <div>
                        <h3 className="m-0 font-semibold">{(locale === "en" ? categories.find((item) => item.slug === interest.category)?.nameEn : categories.find((item) => item.slug === interest.category)?.nameEs) ?? interest.category} · {interest.kind === "goods" ? t("opportunities.goods") : t("opportunities.services")}</h3>
                        <p className="m-0 text-sm text-muted-foreground">{t(`opportunities.mode${interest.mode === "pesos" ? "Pesos" : interest.mode === "trueque" ? "Trueque" : "Both"}`)} · {interest.city || t("opportunities.anywhereInCity")} · {interest.radius_km} km{interest.tags.length ? ` · ${interest.tags.join(", ")}` : ""}</p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button size="sm" variant="outline" onClick={() => void setMarketInterestActive(interest.id, !interest.is_active).then(refresh).catch(() => setFailed(true))}>
                          {t(interest.is_active ? "opportunities.pause" : "opportunities.activate")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void deleteMarketInterest(interest.id).then(refresh).catch(() => setFailed(true))}>
                          {t("opportunities.removeInterest")}
                        </Button>
                      </div>
                    </Card>
                  ))}
                  {collectionPagination("interests")}
                </div>
                <InterestForm
                  categories={categories}
                  cities={cityOptions}
                  defaultCity={defaultCity}
                  origin={origin.origin}
                  onCreated={refresh}
                />
              </section>
            )}
          </>
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function appendUniqueById<T extends { id: number }>(
  current: T[] | null,
  additions: T[]
): T[] {
  const seen = new Set(current?.map(({ id }) => id) ?? [])
  const uniqueAdditions = additions.filter(({ id }) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  return [...(current ?? []), ...uniqueAdditions]
}

type CategoryOption = { slug: string; nameEs?: string; nameEn?: string }
type CityOption = { id: string; name: string }
type Origin = [number, number] | undefined

function InterestForm(props: {
  categories: CategoryOption[]
  cities: CityOption[]
  defaultCity: string
  origin: Origin
  onCreated: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const { categories, cities, defaultCity, origin, onCreated } = props
  const [kind, setKind] = React.useState<"goods" | "services">("goods")
  const [mode, setMode] = React.useState<ExchangeMode>("both")
  const [pickedCategory, setPickedCategory] = React.useState("")
  const category = pickedCategory || categories[0]?.slug || ""
  const [tags, setTags] = React.useState("")
  const [city, setCity] = React.useState(defaultCity)
  const [radius, setRadius] = React.useState(5)
  const [useOrigin, setUseOrigin] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState(false)
  const point = city === defaultCity && useOrigin ? origin : undefined

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!category || saving) return
    setSaving(true)
    setError(false)
    try {
      await createMarketInterest({
        kind,
        mode,
        category,
        tags: tags.split(",").map((tag) => tag.trim().toLowerCase().replaceAll(" ", "-")).filter(Boolean),
        city,
        lng: point?.[0] ?? null,
        lat: point?.[1] ?? null,
        radius_km: radius,
        is_active: true,
      })
      setTags("")
      await onCreated()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  const labelClass = "grid gap-1.5 text-sm font-medium"
  const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm"

  return (
    <form onSubmit={(event) => void submit(event)} className="h-fit space-y-4 rounded-[var(--component-card-radius)] border border-border bg-card p-4 text-card-foreground shadow-sm">
      <h2 className="m-0 text-lg font-semibold">{t("opportunities.addInterest")}</h2>
      <p className="m-0 text-sm text-muted-foreground">{t("opportunities.interestPrivacy")}</p>
      {error && <p className="m-0 text-sm text-destructive" role="alert">{t("market.error")}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          {t("opportunities.kind")}
          <select className={selectClass} value={kind} onChange={(event) => setKind(event.target.value as "goods" | "services")}>
            <option value="goods">{t("opportunities.goods")}</option>
            <option value="services">{t("opportunities.services")}</option>
          </select>
        </label>
        <label className={labelClass}>
          {t("category.label")}
          <select className={selectClass} value={category} onChange={(event) => setPickedCategory(event.target.value)} required>
            {categories.map((item) => <option key={item.slug} value={item.slug}>{(locale === "en" ? item.nameEn : item.nameEs) ?? item.slug}</option>)}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        {t("opportunities.exchangeMode")}
        <select className={selectClass} value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)}>
          <option value="pesos">{t("opportunities.modePesos")}</option>
          <option value="trueque">{t("opportunities.modeTrueque")}</option>
          <option value="both">{t("opportunities.modeBoth")}</option>
        </select>
      </label>
      <label className={labelClass}>
        {t("opportunities.tags")}
        <Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t("opportunities.tagsHint")} />
      </label>
      <label className={labelClass}>
        {t("city.label")}
        <select className={selectClass} value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="">{t("opportunities.anywhereInCity")}</option>
          {cities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className={labelClass}>
        {t("opportunities.radius")}
        <select className={selectClass} value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
          {[1, 2, 5, 10, 20, 50].map((km) => <option key={km} value={km}>{km} km</option>)}
        </select>
      </label>
      {point && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={useOrigin} onChange={(event) => setUseOrigin(event.target.checked)} />
          <span>{t("opportunities.useSavedSearchPoint")}</span>
        </label>
      )}
      <Button type="submit" disabled={saving || !category}>
        {saving ? t("market.loading") : t("opportunities.addInterest")}
      </Button>
    </form>
  )
}

function OpportunityFields({
  categories,
  cities,
  defaultCity,
  origin,
  onSubmit,
  submitLabel,
  withExpiry = false,
}: {
  categories: CategoryOption[]
  cities: CityOption[]
  defaultCity: string
  origin: Origin
  onSubmit: (data: {
    title: string
    description: string
    kind: "goods" | "services"
    mode: ExchangeMode
    category: string
    tags: string[]
    city: string
    lng: number | null
    lat: number | null
    radius_km: number
    expires_in_days: number
  }) => Promise<void>
  submitLabel: string
  withExpiry?: boolean
}) {
  const { t, locale } = useI18n()
  const [title, setTitle] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [kind, setKind] = React.useState<"goods" | "services">("goods")
  const [mode, setMode] = React.useState<ExchangeMode>("both")
  const [pickedCategory, setPickedCategory] = React.useState("")
  const category = pickedCategory || categories[0]?.slug || ""
  const [tags, setTags] = React.useState("")
  const [pickedCity, setPickedCity] = React.useState("")
  const city = pickedCity || defaultCity
  const [radius, setRadius] = React.useState(5)
  const [expiry, setExpiry] = React.useState(14)
  const [nearOrigin, setNearOrigin] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState(false)

  const matchingCityOrigin = city === defaultCity ? origin : undefined
  const useOrigin = nearOrigin && Boolean(matchingCityOrigin)

  const labelClass = "grid gap-1.5 text-sm font-medium"
  const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm"

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(false)
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        kind,
        mode,
        category,
        tags: tags.split(",").map((tag) => tag.trim().toLowerCase().replaceAll(" ", "-")).filter(Boolean),
        city,
        lng: useOrigin && matchingCityOrigin ? matchingCityOrigin[0] : null,
        lat: useOrigin && matchingCityOrigin ? matchingCityOrigin[1] : null,
        radius_km: radius,
        expires_in_days: expiry,
      })
      setTitle("")
      setDescription("")
      setTags("")
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="h-fit space-y-4 rounded-[var(--component-card-radius)] border border-border bg-card p-4 text-card-foreground shadow-sm">
      <h2 className="m-0 text-lg font-semibold">{submitLabel}</h2>
      {error && <p className="m-0 text-sm text-destructive" role="alert">{t("market.error")}</p>}
      <label className={labelClass}>
        {t("opportunities.titleField")}
        <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required />
      </label>
      <label className={labelClass}>
        {t("opportunities.descriptionField")}
        <Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          {t("opportunities.kind")}
          <select className={selectClass} value={kind} onChange={(event) => setKind(event.target.value as "goods" | "services")}>
            <option value="goods">{t("opportunities.goods")}</option>
            <option value="services">{t("opportunities.services")}</option>
          </select>
        </label>
        <label className={labelClass}>
          {t("category.label")}
          <select className={selectClass} value={category} onChange={(event) => setPickedCategory(event.target.value)} required>
            {categories.map((item) => <option key={item.slug} value={item.slug}>{(locale === "en" ? item.nameEn : item.nameEs) ?? item.slug}</option>)}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        {t("opportunities.exchangeMode")}
        <select className={selectClass} value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)}>
          <option value="pesos">{t("opportunities.modePesos")}</option>
          <option value="trueque">{t("opportunities.modeTrueque")}</option>
          <option value="both">{t("opportunities.modeBoth")}</option>
        </select>
      </label>
      <label className={labelClass}>
        {t("opportunities.tags")}
        <Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t("opportunities.tagsHint")} />
      </label>
      <label className={labelClass}>
        {t("city.label")}
        <select className={selectClass} value={city} onChange={(event) => setPickedCity(event.target.value)}>
          <option value="">{t("opportunities.anywhereInCity")}</option>
          {cities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          {t("opportunities.radius")}
          <select className={selectClass} value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
            {[1, 2, 5, 10, 20, 50].map((km) => <option key={km} value={km}>{km} km</option>)}
          </select>
        </label>
        {withExpiry && (
          <label className={labelClass}>
            {t("opportunities.expiryDays")}
            <select className={selectClass} value={expiry} onChange={(event) => setExpiry(Number(event.target.value))}>
              {[3, 7, 14, 30].map((days) => <option key={days} value={days}>{days}</option>)}
            </select>
          </label>
        )}
      </div>
      {matchingCityOrigin && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={nearOrigin} onChange={(event) => setNearOrigin(event.target.checked)} />
          <span>{t("opportunities.useSavedSearchPoint")}</span>
        </label>
      )}
      <Button type="submit" disabled={saving || !category}>
        {saving ? t("market.loading") : submitLabel}
      </Button>
    </form>
  )
}

function NeedForm(props: {
  categories: CategoryOption[]
  cities: CityOption[]
  defaultCity: string
  origin: Origin
  onCreated: () => Promise<void>
}) {
  const { t } = useI18n()
  return <OpportunityFields {...props} withExpiry submitLabel={t("opportunities.publishNeed")} onSubmit={async (data) => {
    await createMarketNeed(data)
    await props.onCreated()
  }} />
}

function CapacityForm(props: {
  categories: CategoryOption[]
  cities: CityOption[]
  defaultCity: string
  origin: Origin
  onCreated: () => Promise<void>
}) {
  const { t } = useI18n()
  return <OpportunityFields {...props} submitLabel={t("opportunities.addCapacity")} onSubmit={async (data) => {
    await createMemberCapacity({ ...data, is_active: true })
    await props.onCreated()
  }} />
}

function OpportunityCard({
  notice,
  userId,
  onRead,
}: {
  notice: OpportunityNotice
  userId: number
  onRead: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const location = useLocation()
  const [open, setOpen] = React.useState(false)
  const [messages, setMessages] = React.useState<OpportunityMessage[] | null>(null)
  const [body, setBody] = React.useState("")
  const [sending, setSending] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  async function showConversation() {
    if (notice.source_type !== "need" || notice.need_id === null) return
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    setFailed(false)
    try {
      if (!notice.read_at) await onRead()
      const nextMessages = await getOpportunityMessages(notice.need_id)
      const throughId = nextMessages.at(-1)?.id
      const hasUnreadIncoming = nextMessages.some(
        (message) => message.sender_id !== userId && !message.read_at
      )
      if (throughId !== undefined && hasUnreadIncoming) {
        await markOpportunityMessagesRead(notice.need_id, throughId)
        const readAt = new Date().toISOString()
        setMessages(
          nextMessages.map((message) =>
            message.sender_id !== userId && !message.read_at
              ? { ...message, read_at: readAt }
              : message
          )
        )
        window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
      } else {
        setMessages(nextMessages)
      }
    } catch {
      setFailed(true)
    }
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (notice.need_id === null) return
    setSending(true)
    setFailed(false)
    try {
      const replyTo = messages?.at(-1)?.id
      const message = await sendOpportunityMessage(notice.need_id, body, replyTo)
      setMessages((current) => [...(current ?? []), message])
      setBody("")
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <article className="space-y-3 rounded-[var(--component-card-radius)] border border-border bg-card p-4 text-card-foreground shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="m-0 font-semibold">{notice.title}</h2>
          <p className="m-0 text-sm text-muted-foreground">
            {notice.source_type === "listing" ? t("opportunities.offerFrom", { name: notice.owner }) : notice.owner}
            {` · ${notice.category} · ${t(`opportunities.mode${notice.mode === "pesos" ? "Pesos" : notice.mode === "trueque" ? "Trueque" : "Both"}`)} · ${notice.city || t("opportunities.anywhereInCity")}`}
            {notice.radius_km !== null && ` · ${notice.radius_km} km`}
            {notice.is_community_offer && ` · ${t("opportunities.communityOfferBadge")}`}
          </p>
        </div>
        {!notice.read_at && <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{t("opportunities.new")}</span>}
      </div>
      {notice.description && <p className="mb-0 text-sm">{notice.description}</p>}
      {notice.source_type === "listing" && notice.listing_id !== null ? (
        <Button
          size="sm"
          variant="outline"
          render={<ListingDetailLink to={`/listings/${notice.listing_id}`} state={{ listingOrigin: location }} onClick={() => { if (!notice.read_at) void onRead() }} />}
          nativeButton={false}
        >
          {t("opportunities.viewOffer")}
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={() => void showConversation()}>
          {t(open ? "opportunities.hideConversation" : "opportunities.openConversation")}
        </Button>
      )}
      {open && notice.source_type === "need" && (
        <div className="space-y-3 border-t pt-3">
          {failed && <p role="alert" className="text-sm text-destructive">{t("market.error")}</p>}
          {!messages && <p role="status" className="text-sm">{t("market.loading")}</p>}
          {messages?.map((message) => (
            <div key={message.id} className={`rounded-md p-3 text-sm ${message.sender_id === userId ? "ms-6 bg-primary/10" : "me-6 bg-muted"}`}>
              <p className="mb-1 font-medium">{message.sender} · {new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(message.created_at))}</p>
              <p className="mb-0 whitespace-pre-wrap">{message.body}</p>
              <MessageReportForm target="opportunity" messageId={message.id} />
            </div>
          ))}
          <form onSubmit={(event) => void send(event)} className="flex flex-col gap-2 sm:flex-row">
            <Textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} rows={2} placeholder={t("opportunities.replyPlaceholder")} required />
            <Button type="submit" disabled={sending || !body.trim()}>{sending ? t("market.loading") : t("market.send")}</Button>
          </form>
        </div>
      )}
    </article>
  )
}
