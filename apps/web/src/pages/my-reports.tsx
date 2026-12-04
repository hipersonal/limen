import { useEffect, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import { getMyListingReports, type MemberListingReportPage } from "@/lib/api"

const PAGE_SIZE = 25

export default function MyReportsPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <MemberPageFrame>
      <MemberPageContent className="max-w-4xl gap-5">
        <MemberPageTitle>
          {t("market.myReports.title")}
        </MemberPageTitle>
        {state.status === "authenticated" ? (
          <ReportPages key={state.user.id} />
        ) : (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function ReportPages() {
  const { t, locale } = useI18n()
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState<MemberListingReportPage | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    getMyListingReports(offset, PAGE_SIZE).then(
      (result) => {
        if (!current) return
        setPage(result)
        setFailed(false)
      },
      () => {
        if (!current) return
        setPage(null)
        setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [offset])

  if (failed)
    return <MemberPageNotice kind="error">{t("market.myReports.error")}</MemberPageNotice>
  if (!page || page.offset !== offset)
    return <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>

  return (
    <>
      {page.items.length === 0 ? (
        <p role="status" className="m-0 text-sm text-muted-foreground">
          {t("market.myReports.empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {page.items.map((report) => (
            <li key={report.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {report.target_type === "listing"
                      ? report.listing_title
                      : t("market.myReports.message", {
                          id: report.message_id ?? "?",
                          type: t(`market.myReports.messageTypes.${report.message_type ?? "listing"}`),
                        })}
                  </CardTitle>
                  <CardDescription>
                    {t("market.myReports.submitted", {
                      date: new Date(report.created_at).toLocaleString(locale),
                    })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="m-0">
                    <strong>{t(`market.reportReasons.${report.reason}`)}</strong>
                  </p>
                  {report.details && (
                    <p className="m-0 whitespace-pre-wrap text-muted-foreground">
                      {report.details}
                    </p>
                  )}
                  <p className="m-0">
                    {t("market.myReports.status", {
                      status: t(`admin.reports.status.${report.status}`),
                    })}
                    {report.reviewed_at && (
                      <span className="text-muted-foreground">
                        {` · ${t("market.myReports.reviewed", {
                          date: new Date(report.reviewed_at).toLocaleString(locale),
                        })}`}
                      </span>
                    )}
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {(offset > 0 || page.next_offset !== null) && <nav
        aria-label={t("market.myReports.pagination")}
        className="flex items-center justify-between gap-3"
      >
        <Button
          variant="outline"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          {t("listingResults.previous")}
        </Button>
        <Button
          variant="outline"
          disabled={page.next_offset === null}
          onClick={() => {
            if (page.next_offset !== null) setOffset(page.next_offset)
          }}
        >
          {t("listingResults.next")}
        </Button>
      </nav>}
    </>
  )
}
