import * as React from "react"
import { AlertTriangle, EyeOff, ThumbsDown, Undo2 } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { reviewListingReport, getAdminListingReports, type ListingReportPage } from "@/lib/api"
import { useI18n } from "@/i18n"

type ReportStatus = "open" | "dismissed" | "actioned" | "restored" | "all"

export function AdminReportsPage() {
  const { t } = useI18n()
  const [status, setStatus] = React.useState<ReportStatus>("open")
  const [offset, setOffset] = React.useState(0)
  const [page, setPage] = React.useState<ListingReportPage | null>(null)
  const [error, setError] = React.useState(false)
  const [busy, setBusy] = React.useState<number | null>(null)

  const load = React.useCallback(async () => {
    try {
      setPage(await getAdminListingReports(status, offset))
      setError(false)
    } catch {
      setError(true)
      setPage({ items: [], offset, limit: 50, next_offset: null })
    }
  }, [status, offset])

  React.useEffect(() => {
    let current = true
    getAdminListingReports(status, offset).then(
      (result) => {
        if (current) setPage(result)
      },
      () => {
        if (current) {
          setPage({ items: [], offset, limit: 50, next_offset: null })
          setError(true)
        }
      },
    )
    return () => { current = false }
  }, [status, offset])

  async function review(reportId: number, action: "hide" | "dismiss" | "restore") {
    if (busy !== null) return
    setBusy(reportId)
    setError(false)
    try {
      await reviewListingReport(reportId, action)
      await load()
    } catch {
      setError(true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">{t("admin.reports.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("admin.reports.description")}</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span>{t("admin.reports.filter")}</span>
          <select className="rounded-md border bg-background px-3 py-2" value={status} onChange={(event) => { setPage(null); setOffset(0); setStatus(event.target.value as ReportStatus) }}>
          {(["open", "dismissed", "actioned", "restored", "all"] as const).map((value) => <option key={value} value={value}>{t(`admin.reports.status.${value}`)}</option>)}
          </select>
        </label>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{t("admin.reports.error")}</p>}
      {page === null ? <p role="status">{t("admin.reports.loading")}</p> : page.items.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">{t("admin.reports.empty")}</CardContent></Card>
      ) : page.items.map((report) => (
        <Card key={report.id}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle aria-hidden="true" className="size-4 text-amber-600" />{report.listing_title}</CardTitle>
            <CardDescription>{t("admin.reports.byline", { reporter: report.reporter, owner: report.listing_owner_name, date: new Date(report.created_at).toLocaleString() })}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm"><strong>{t(`market.reportReasons.${report.reason}`)}</strong></p>
            {report.details && <p className="whitespace-pre-wrap text-sm">{report.details}</p>}
            {report.status !== "open" && <p className="text-sm text-muted-foreground">{t("admin.reports.reviewedBy", { reviewer: report.reviewer ?? "—", status: t(`admin.reports.status.${report.status}`) })}</p>}
            {report.reviews.length > 0 && (
              <ol className="space-y-1 border-s-2 ps-3 text-xs text-muted-foreground">
                {report.reviews.map((review) => <li key={review.id}>{t(`admin.reports.action.${review.action}`, { reviewer: review.reviewer, date: new Date(review.created_at).toLocaleString() })}</li>)}
              </ol>
            )}
            {report.status === "open" && (
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" disabled={busy !== null} onClick={() => void review(report.id, "hide")}>
                  <EyeOff aria-hidden="true" />{t("admin.reports.hide")}
                </Button>
                <Button variant="outline" disabled={busy !== null} onClick={() => void review(report.id, "dismiss")}>
                  <ThumbsDown aria-hidden="true" />{t("admin.reports.dismiss")}
                </Button>
              </div>
            )}
            {report.status === "actioned" && report.listing_hidden_by_report && (
              <Button variant="outline" disabled={busy !== null} onClick={() => void review(report.id, "restore")}>
                <Undo2 aria-hidden="true" />{t("admin.reports.restore")}
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
      {page && page.items.length > 0 && (
        <div className="flex justify-between gap-2">
          <Button variant="outline" disabled={offset === 0} onClick={() => { setPage(null); setOffset(Math.max(0, offset - page.limit)) }}>{t("publish.back")}</Button>
          <Button variant="outline" disabled={page.next_offset === null} onClick={() => { setPage(null); setOffset(page.next_offset ?? offset) }}>{t("publish.next")}</Button>
        </div>
      )}
    </div>
  )
}
