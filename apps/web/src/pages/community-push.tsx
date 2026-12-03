import * as React from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"

import { MemberPageContent, MemberPageFrame, MemberPageNotice, MemberPageTitle } from "@/components/member-page"
import { useCities } from "@/data/cities"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getMyListings,
  getReceivedCommunityPushes,
  ignoreCommunityPush,
  respondToCommunityPush,
  sendCommunityPush,
  UNREAD_MESSAGES_CHANGED_EVENT,
  type CommunityPushOffer,
  type ExchangeMode,
  type ListingKind,
  type PublishedListing,
} from "@/lib/api"
import { useMapSearchOrigin } from "@/lib/use-map-search-origin"

export function CommunityPushPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()
  if (state.status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />
  return (
    <MemberPageFrame>
      <MemberPageContent className="max-w-4xl gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <MemberPageTitle>{t("communityPush.title")}</MemberPageTitle>
            <p className="mb-0 mt-1 text-sm text-muted-foreground">{t("communityPush.description")}</p>
          </div>
          <Button variant="outline" render={<Link to="/account" />}>{t("communityPush.configure")}</Button>
        </div>
        {state.status === "loading" ? (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        ) : (
          <PushWorkspace key={state.user.id} />
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function PushWorkspace() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [items, setItems] = React.useState<CommunityPushOffer[] | null>(null)
  const [listings, setListings] = React.useState<PublishedListing[]>([])
  const [nextOffset, setNextOffset] = React.useState<number | null>(null)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [showComposer, setShowComposer] = React.useState(false)
  const [busyId, setBusyId] = React.useState<number | null>(null)

  const refresh = React.useCallback(async () => {
    setFailed(false)
    try {
      const [pushes, ownListings] = await Promise.all([
        getReceivedCommunityPushes(0, 50), getMyListings(0).catch(() => []),
      ])
      setItems(pushes)
      setNextOffset(pushes.length === 50 ? 50 : null)
      setListings(ownListings.filter((item) => item.is_published && !item.owner_paused && item.transaction_state === "available"))
    } catch {
      setFailed(true)
    }
  }, [])

  async function loadMore() {
    if (nextOffset === null || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await getReceivedCommunityPushes(nextOffset, 50)
      setItems((current) => {
        const seen = new Set((current ?? []).map((item) => item.id))
        return [...(current ?? []), ...page.filter((item) => !seen.has(item.id))]
      })
      setNextOffset(page.length === 50 ? nextOffset + 50 : null)
    } catch { setFailed(true) } finally { setLoadingMore(false) }
  }

  React.useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  async function ignore(id: number) {
    setBusyId(id)
    try {
      await ignoreCommunityPush(id)
      setItems((current) => current?.filter((item) => item.id !== id) ?? null)
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    } catch { setFailed(true) } finally { setBusyId(null) }
  }

  async function respond(id: number, body: string) {
    setBusyId(id)
    try {
      await respondToCommunityPush(id, body)
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
      navigate("/messages")
    } catch { setFailed(true) } finally { setBusyId(null) }
  }

  return (
    <div className="space-y-5">
      {failed && <MemberPageNotice kind="error" action={<Button size="sm" variant="outline" onClick={() => void refresh()}>{t("communityPush.retry")}</Button>}>{t("communityPush.loadError")}</MemberPageNotice>}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{t("communityPush.received")}</CardTitle>
            <CardDescription>{t("communityPush.receivedDescription")}</CardDescription>
          </div>
          <Button onClick={() => setShowComposer((shown) => !shown)} aria-expanded={showComposer}>
            {showComposer ? t("communityPush.cancel") : t("communityPush.sendOffer")}
          </Button>
        </CardHeader>
        {showComposer && <CardContent className="border-t pt-5"><PushComposer listings={listings} onSent={async () => { setShowComposer(false); await refresh() }} /></CardContent>}
        <CardContent className={showComposer ? "pt-4" : "pt-0"}>
          {!items && !failed && <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>}
          {items?.length === 0 && <MemberPageNotice kind="empty">{t("communityPush.empty")}</MemberPageNotice>}
          {items && items.length > 0 && <ul className="m-0 list-none space-y-3 p-0">{items.map((offer) => <PushCard key={offer.id} offer={offer} busy={busyId === offer.id} onIgnore={() => void ignore(offer.id)} onRespond={(body) => void respond(offer.id, body)} />)}</ul>}
          {nextOffset !== null && <div className="flex justify-center pt-3"><Button variant="outline" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? t("market.loading") : t("home.loadMore")}</Button></div>}
        </CardContent>
      </Card>
    </div>
  )
}

function PushComposer({ listings, onSent }: { listings: PublishedListing[]; onSent: () => Promise<void> }) {
  const { t, locale } = useI18n()
  const catalog = useCategoryCatalog()
  const { cities, defaultCity } = useCities()
  const origin = useMapSearchOrigin(defaultCity)
  const [listingId, setListingId] = React.useState("")
  const selected = listings.find((item) => String(item.id) === listingId)
  const [title, setTitle] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [kind, setKind] = React.useState<ListingKind>("goods")
  const [mode, setMode] = React.useState<ExchangeMode>("both")
  const [price, setPrice] = React.useState("")
  const [category, setCategory] = React.useState("")
  const [tags, setTags] = React.useState("")
  const [city, setCity] = React.useState(defaultCity)
  const [useSavedArea, setUseSavedArea] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const categoryOptions = catalog.categories.filter((item) => item.slug !== "all")
  const categories = categoryOptions.map((item) => <option key={item.slug} value={item.slug}>{(locale === "en" ? item.nameEn : item.nameEs) ?? item.slug}</option>)

  function resetFromListing(id: string) {
    setListingId(id)
    const found = listings.find((item) => String(item.id) === id)
    if (found) {
      setTitle(found.title); setDescription(found.description); setKind(found.kind)
      setMode(found.mode); setCategory(found.category); setTags(found.tags.join(", "))
      setPrice(found.price ?? "")
      setCity(found.city)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true); setFailed(false)
    try {
      await sendCommunityPush(selected ? {
        listing_id: selected.id, title: selected.title, description: selected.description,
        kind: selected.kind, mode: selected.mode, price: selected.price, category: selected.category,
        tags: selected.tags, city: selected.city, lng: selected.lng, lat: selected.lat,
      } : {
        title: title.trim(), description: description.trim(), kind, mode, category,
        price: mode === "trueque" ? null : price,
        tags: tags.split(",").map((tag) => tag.trim().toLowerCase().replaceAll(" ", "-")).filter(Boolean),
        city, lng: useSavedArea && city === defaultCity ? origin.origin?.[0] ?? null : null,
        lat: useSavedArea && city === defaultCity ? origin.origin?.[1] ?? null : null,
      })
      await onSent()
    } catch { setFailed(true) } finally { setSaving(false) }
  }

  const label = "grid gap-1.5 text-sm font-medium"
  const select = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <p className="m-0 text-sm text-muted-foreground">{t("communityPush.matchingPrivacy")}</p>
      {failed && <p role="alert" className="m-0 text-sm text-destructive">{t("communityPush.sendError")}</p>}
      {listings.length > 0 && <label className={label}>{t("communityPush.reuseListing")}<select className={select} value={listingId} onChange={(event) => resetFromListing(event.target.value)}><option value="">{t("communityPush.writeNew")}</option>{listings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
      {!selected && <>
        <label className={label}>{t("communityPush.offerTitle")}<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required /></label>
        <label className={label}>{t("communityPush.details")}<Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>{t("opportunities.kind")}<select className={select} value={kind} onChange={(event) => setKind(event.target.value as ListingKind)}><option value="goods">{t("opportunities.goods")}</option><option value="services">{t("opportunities.services")}</option></select></label>
          <label className={label}>{t("category.label")}<select className={select} value={category || categoryOptions[0]?.slug || ""} onChange={(event) => setCategory(event.target.value)} required>{categories}</select></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>{t("opportunities.exchangeMode")}<select className={select} value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)}><option value="pesos">{t("opportunities.modePesos")}</option><option value="trueque">{t("opportunities.modeTrueque")}</option><option value="both">{t("opportunities.modeBoth")}</option></select></label>
          <label className={label}>{t("city.label")}<select className={select} value={city} onChange={(event) => setCity(event.target.value)}><option value="">{t("communityPush.anyCity")}</option>{cities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        {mode !== "trueque" && <label className={label}>{t("communityPush.price")}<Input type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>}
        <label className={label}>{t("opportunities.tags")}<Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t("opportunities.tagsHint")} /></label>
        {city === defaultCity && origin.origin && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={useSavedArea} onChange={(event) => setUseSavedArea(event.target.checked)} /><span>{t("communityPush.useSavedArea")}</span></label>}
      </>}
      <Button type="submit" disabled={saving || (!selected && !title.trim())}>{saving ? t("market.loading") : t("communityPush.confirmSend")}</Button>
    </form>
  )
}

function PushCard({ offer, busy, onIgnore, onRespond }: {
  offer: CommunityPushOffer; busy: boolean; onIgnore: () => void; onRespond: (body: string) => void
}) {
  const { t } = useI18n()
  const [body, setBody] = React.useState("")
  const [showReply, setShowReply] = React.useState(false)
  return (
    <li><article className="rounded-[var(--component-card-radius)] border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="m-0 text-base font-semibold">{offer.title}</h3><p className="mb-0 mt-1 text-sm text-muted-foreground">{t("communityPush.from", { name: offer.owner })} · {offer.category} · {offer.city || t("communityPush.anyCity")}</p></div>
        {!offer.read_at && <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{t("opportunities.new")}</span>}
      </div>
      {offer.description && <p className="mb-0 mt-3 whitespace-pre-wrap text-sm">{offer.description}</p>}
      {offer.price !== null && <p className="mb-0 mt-2 font-semibold">{new Intl.NumberFormat(undefined, { style: "currency", currency: "ARS" }).format(Number(offer.price))}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {offer.listing_id && <Button size="sm" variant="outline" render={<Link to={`/listings/${offer.listing_id}`} />}>{t("communityPush.viewListing")}</Button>}
        <Button size="sm" onClick={() => setShowReply((value) => !value)} aria-expanded={showReply}>{t("communityPush.respond")}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onIgnore}>{t("communityPush.ignore")}</Button>
      </div>
      {showReply && <form className="mt-3 flex flex-col gap-2 border-t pt-3 sm:flex-row" onSubmit={(event) => { event.preventDefault(); onRespond(body) }}>
        <Textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} rows={2} placeholder={t("communityPush.replyPlaceholder")} required />
        <Button type="submit" disabled={busy || !body.trim()}>{busy ? t("market.loading") : t("communityPush.sendReply")}</Button>
      </form>}
    </article></li>
  )
}
