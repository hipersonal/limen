import { useState, type FormEvent } from "react"

import { Button } from "@workspace/ui/components/button"
import { useI18n } from "@/i18n"
import { reportMessage, type ListingReport, type MessageReport } from "@/lib/api"

export function MessageReportForm({ target, messageId }: { target: MessageReport["target_type"]; messageId: number }) {
  const { t } = useI18n()
  const [reason, setReason] = useState<ListingReport["reason"]>("other")
  const [details, setDetails] = useState("")
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || sent) return
    setBusy(true)
    setError(false)
    try {
      await reportMessage(target, messageId, reason, details)
      setSent(true)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  if (sent) return <p role="status" className="text-xs text-muted-foreground">{t("market.messageReportSent")}</p>
  return (
    <details className="text-xs">
      <summary className="w-fit cursor-pointer text-muted-foreground">{t("market.reportMessage")}</summary>
      <form className="mt-2 flex max-w-lg flex-col gap-2" onSubmit={(event) => void submit(event)}>
        <label>
          <span className="sr-only">{t("market.reportReason")}</span>
          <select className="w-full rounded-md border bg-background px-3 py-2" value={reason} onChange={(event) => setReason(event.target.value as ListingReport["reason"])}>
            {(["spam", "misleading", "prohibited", "privacy", "other"] as const).map((value) => <option key={value} value={value}>{t(`market.reportReasons.${value}`)}</option>)}
          </select>
        </label>
        <textarea aria-label={t("market.reportDetails")} className="min-h-16 rounded-md border bg-background px-3 py-2 text-sm" maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} placeholder={t("market.reportDetails")} />
        <Button type="submit" size="sm" disabled={busy}>{busy ? t("market.loading") : t("market.sendReport")}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{t("market.error")}</p>}
      </form>
    </details>
  )
}
