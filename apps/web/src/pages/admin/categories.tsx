import * as React from "react"
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import {
  getAdminListingCategories,
  saveListingCategories,
  type ListingCategory,
  type ListingCategoryInput,
} from "@/lib/api"
import { useI18n } from "@/i18n"
import { invalidateCategoryCatalog } from "@/data/use-category-catalog"

type EditableCategory = ListingCategory & { isNew?: boolean }

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
}

export function AdminCategoriesPage() {
  const { t } = useI18n()
  const [categories, setCategories] = React.useState<EditableCategory[] | null>(
    null
  )
  const [loadError, setLoadError] = React.useState(false)
  const [saveError, setSaveError] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)

  React.useEffect(() => {
    let current = true
    getAdminListingCategories().then(
      (items) => {
        if (current) setCategories(items)
      },
      () => {
        if (current) setLoadError(true)
      }
    )
    return () => {
      current = false
    }
  }, [])

  function update(index: number, changes: Partial<EditableCategory>) {
    setCategories(
      (current) =>
        current?.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...changes } : item
        ) ?? null
    )
    setSaved(false)
  }

  function add() {
    setCategories((current) => [
      ...(current ?? []),
      {
        slug: "",
        name_es: "",
        name_en: "",
        icon: "📦",
        position: current?.length ?? 0,
        is_active: true,
        listing_count: 0,
        tags: [],
        isNew: true,
      },
    ])
    setSaved(false)
  }

  function move(index: number, delta: -1 | 1) {
    setCategories((current) => {
      if (!current) return current
      const target = index + delta
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      const item = next[index]
      next[index] = next[target]
      next[target] = item
      return next
    })
    setSaved(false)
  }

  async function save() {
    if (!categories || saving) return
    setSaving(true)
    setSaveError(false)
    setSaved(false)
    const payload: ListingCategoryInput[] = categories.map(
      (item, position) => ({
        slug: item.slug || slugify(item.name_es),
        name_es: item.name_es.trim(),
        name_en: item.name_en.trim(),
        icon: item.icon,
        position,
        is_active: item.is_active,
      })
    )
    try {
      setCategories(await saveListingCategories(payload))
      invalidateCategoryCatalog()
      setSaved(true)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div id="admin-categories-page" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-heading text-[length:var(--typography-display-small-size)] font-bold">
            {t("admin.categories.title")}
          </h1>
          <p className="mb-0 text-sm text-muted-foreground">
            {t("admin.categories.description")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={add}
            disabled={!categories || saving}
          >
            <Plus aria-hidden="true" />
            {t("admin.categories.add")}
          </Button>
          <Button
            type="button"
            onClick={() => void save()}
            disabled={!categories || saving}
          >
            <Save aria-hidden="true" />
            {t(saving ? "admin.categories.saving" : "admin.categories.save")}
          </Button>
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertDescription>{t("admin.categories.loadError")}</AlertDescription>
        </Alert>
      )}
      {saveError && (
        <Alert variant="destructive">
          <AlertDescription>{t("admin.categories.saveError")}</AlertDescription>
        </Alert>
      )}
      {saved && (
        <Alert>
          <AlertDescription>{t("admin.categories.saved")}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.categories.listTitle")}</CardTitle>
          <CardDescription>
            {t("admin.categories.listDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {categories?.map((category, index) => (
            <div
              key={`${category.slug}-${index}`}
              className="grid gap-3 rounded-md border p-3 sm:grid-cols-[4.5rem_minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(8rem,1fr)_auto_auto_auto] sm:items-end"
            >
              <label className="grid gap-1 text-xs font-medium">
                {t("admin.categories.icon")}
                <Input
                  value={category.icon}
                  maxLength={16}
                  onChange={(event) =>
                    update(index, { icon: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("admin.categories.slug")}
                <Input
                  value={category.slug}
                  disabled={!category.isNew}
                  placeholder={slugify(category.name_es) || "new-category"}
                  onChange={(event) =>
                    update(index, { slug: slugify(event.target.value) })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("admin.categories.spanish")}
                <Input
                  value={category.name_es}
                  maxLength={80}
                  onChange={(event) => {
                    const name = event.target.value
                    update(index, {
                      name_es: name,
                      ...(category.isNew && !category.slug
                        ? { slug: slugify(name) }
                        : {}),
                    })
                  }}
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("admin.categories.english")}
                <Input
                  value={category.name_en}
                  maxLength={80}
                  onChange={(event) =>
                    update(index, { name_en: event.target.value })
                  }
                />
              </label>
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={category.is_active}
                  onChange={(event) =>
                    update(index, { is_active: event.target.checked })
                  }
                />
                {t("admin.categories.active", {
                  count: category.listing_count,
                })}
              </label>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("admin.categories.moveUp")}
                  title={t("admin.categories.moveUp")}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("admin.categories.moveDown")}
                  title={t("admin.categories.moveDown")}
                  disabled={index === (categories?.length ?? 0) - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
              </div>
              {category.isNew && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("admin.categories.removeDraft")}
                  title={t("admin.categories.removeDraft")}
                  onClick={() =>
                    setCategories(
                      (current) =>
                        current?.filter(
                          (_, itemIndex) => itemIndex !== index
                        ) ?? null
                    )
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
