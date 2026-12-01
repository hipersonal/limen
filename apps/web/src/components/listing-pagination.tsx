import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { useI18n } from "@/i18n"

export function useListingPagination<T>(
  items: readonly T[],
  initialSize: number
) {
  const [pageSize, setPageSize] = useState(initialSize)
  const [requestedPage, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const page = Math.min(requestedPage, pageCount)

  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageCount,
    pageSize,
    setPage,
    changeSize(size: number) {
      setPageSize(size)
      setPage(1)
    },
  }
}

export function ListingPagination({
  page,
  pageCount,
  pageSize,
  sizes,
  onPageChange,
  onSizeChange,
}: {
  page: number
  pageCount: number
  pageSize: number
  sizes: readonly number[]
  onPageChange: (page: number) => void
  onSizeChange: (size: number) => void
}) {
  const { t } = useI18n()

  return (
    <nav
      aria-label={t("listingResults.pagination")}
      className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"
    >
      <label className="flex items-center gap-1.5">
        {t("listingResults.perPage")}
        <select
          className="h-7 rounded-md border bg-background px-1"
          value={pageSize}
          onChange={(event) => onSizeChange(Number(event.target.value))}
        >
          {sizes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon-xs"
          title={t("listingResults.previous")}
          aria-label={t("listingResults.previous")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span role="status" className="whitespace-nowrap tabular-nums">
          <span className="sr-only">{t("listingResults.pagination")} </span>
          {page} / {pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-xs"
          title={t("listingResults.next")}
          aria-label={t("listingResults.next")}
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
