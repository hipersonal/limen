import { useCallback, useEffect, useState } from "react"
import { AlertTriangle } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { useI18n } from "@/i18n"
import { getAdminMessageReports, reviewMessageReport, type MessageReportPage } from "@/lib/api"

export function AdminMessageReportsPage() {
  const { t } = useI18n()
  const [page, setPage] = useState<MessageReportPage | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const load = useCallback(async () => {
    try { setPage(await getAdminMessageReports()); setError(false) }
    catch { setError(true); setPage({ items: [], offset: 0, limit: 50, next_offset: null }) }
  }, [])
  useEffect(() => {
    let current = true
    getAdminMessageReports().then(
      (result) => { if (current) { setPage(result); setError(false) } },
      () => { if (current) { setError(true); setPage({ items: [], offset: 0, limit: 50, next_offset: null }) } },
    )
    return () => { current = false }
  }, [])
  async function review(id: number, action: "hide" | "dismiss") {
    setBusy(id)
    try { await reviewMessageReport(id, action); await load() }
    catch { setError(true) }
    finally { setBusy(null) }
  }
  return <div className="flex flex-col gap-6">
    <header><h1 className="font-heading text-3xl font-bold">{t("admin.messageReports.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("admin.messageReports.description")}</p></header>
    {error && <p role="alert">{t("admin.reports.error")}</p>}
    {page === null ? <p role="status">{t("admin.reports.loading")}</p> : page.items.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">{t("admin.reports.empty")}</CardContent></Card> : page.items.map((report) => <Card key={report.id}>
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><AlertTriangle aria-hidden="true" className="size-4 text-amber-600" />{t(`admin.messageReports.types.${report.target_type}`)} · {t("admin.messageReports.message", { id: report.message_id })}</CardTitle><CardDescription>{t("admin.messageReports.byline", { reporter: report.reporter, sender: report.sender_name, recipient: report.recipient_name, date: new Date(report.created_at).toLocaleString() })}</CardDescription></CardHeader>
      <CardContent className="space-y-3"><blockquote className="whitespace-pre-wrap border-s-2 ps-3 text-sm">{report.message_body}</blockquote><p className="text-sm"><strong>{t(`market.reportReasons.${report.reason}`)}</strong></p>{report.details && <p className="whitespace-pre-wrap text-sm">{report.details}</p>}
      {report.reviews.map((review) => <p key={review.id} className="text-xs text-muted-foreground">{t(`admin.reports.action.${review.action}`, { reviewer: review.reviewer, date: new Date(review.created_at).toLocaleString() })}</p>)}
      {report.status === "open" && <div className="flex gap-2"><Button variant="destructive" disabled={busy !== null} onClick={() => void review(report.id, "hide")}>{t("admin.reports.hide")}</Button><Button variant="outline" disabled={busy !== null} onClick={() => void review(report.id, "dismiss")}>{t("admin.reports.dismiss")}</Button></div>}
      {report.status === "actioned" && <Button variant="outline" disabled={busy !== null} onClick={async () => { setBusy(report.id); try { await reviewMessageReport(report.id, "restore"); await load() } catch { setError(true) } finally { setBusy(null) } }}>{t("admin.reports.restore")}</Button>}</CardContent>
    </Card>)}
  </div>
}
