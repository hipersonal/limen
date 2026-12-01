import * as React from "react"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  GripVertical,
  Lock,
  Map as MapIcon,
  PanelBottom,
  PanelTop,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  type LucideIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { Label } from "@workspace/ui/components/label"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import {
  BLOCKS_BY_PAGE,
  findBlock,
  PAGE_TYPE_LABEL_KEYS,
  PAGE_TYPES,
} from "@/data/block-registry"
import {
  MAP_ONLY_HOME_LAYOUT,
  type BlockDef,
  type BlockOptionDef,
  type PageType,
} from "@/data/page-blocks"
import { api, type LayoutBlock, type LayoutDraft } from "@/lib/api"
import { useI18n } from "@/i18n"

/** Every id in the tree — containers make "is this block placed?" a question
 *  about the whole tree rather than just the top level. */
function allIds(blocks: LayoutBlock[]): string[] {
  return blocks.flatMap((b) => [b.id, ...allIds(b.children ?? [])])
}

/** Apply `fn` to the block with `id`, wherever it sits in the tree. */
function mapBlock(
  blocks: LayoutBlock[],
  id: string,
  fn: (block: LayoutBlock) => LayoutBlock
): LayoutBlock[] {
  return blocks.map((b) =>
    b.id === id
      ? fn(b)
      : {
          ...b,
          children: b.children ? mapBlock(b.children, id, fn) : undefined,
        }
  )
}

/** Remove the block with `id` from wherever it sits. */
function removeBlock(blocks: LayoutBlock[], id: string): LayoutBlock[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => ({
      ...b,
      children: b.children ? removeBlock(b.children, id) : undefined,
    }))
}

/** Where a block sits: which list, and at what index. `parentId: null` is the
 *  top level. Containers are one level deep, so this covers the whole tree. */
type Location = { parentId: string | null; index: number }

function locate(blocks: LayoutBlock[], id: string): Location | null {
  const top = blocks.findIndex((b) => b.id === id)
  if (top >= 0) return { parentId: null, index: top }
  for (const block of blocks) {
    const child = (block.children ?? []).findIndex((c) => c.id === id)
    if (child >= 0) return { parentId: block.id, index: child }
  }
  return null
}

function blockById(blocks: LayoutBlock[], id: string): LayoutBlock | undefined {
  for (const block of blocks) {
    if (block.id === id) return block
    const child = (block.children ?? []).find((c) => c.id === id)
    if (child) return child
  }
  return undefined
}

/** Insert `block` into the list identified by `parentId`, at `index`. */
function insertBlock(
  blocks: LayoutBlock[],
  parentId: string | null,
  index: number,
  block: LayoutBlock
): LayoutBlock[] {
  if (parentId === null) {
    const next = [...blocks]
    next.splice(index, 0, block)
    return next
  }
  return mapBlock(blocks, parentId, (container) => {
    const children = [...(container.children ?? [])]
    children.splice(index, 0, block)
    return { ...container, children }
  })
}

/** Draft vs published equality — drives the "unpublished changes" badge. */
function isDirty(draft: LayoutBlock[], published: LayoutBlock[]): boolean {
  return JSON.stringify(draft) !== JSON.stringify(published)
}

function optionValue(
  block: LayoutBlock,
  def: BlockOptionDef
): string | number | boolean {
  const current = block.options?.[def.key]
  return current === undefined ? def.fallback : current
}

/**
 * One placed block. Drag by the handle, or focus it and use space + arrows —
 * dnd-kit's KeyboardSensor is wired below, which is the whole reason for the
 * library over hand-rolled pointer events.
 */
function SortableBlock({
  block,
  pageType,
  index,
  total,
  onToggleVisible,
  onOptionChange,
  onRemove,
  onAddChild,
  available,
}: {
  block: LayoutBlock
  pageType: PageType
  index: number
  total: number
  onToggleVisible: (id: string, visible: boolean) => void
  onOptionChange: (
    id: string,
    key: string,
    value: string | number | boolean
  ) => void
  onRemove: (id: string) => void
  onAddChild: (containerId: string, blockId: string) => void
  /** Blocks not yet placed anywhere — offered as children of a container. */
  available: BlockDef[]
}) {
  const { t } = useI18n()
  const def = findBlock(pageType, block.id)
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id })

  // A block the server knows but this build has no binding for.
  if (!def) return null
  const Icon = def.icon

  return (
    <li
      ref={setNodeRef}
      id={`design-slot-${block.id}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex flex-col gap-3 rounded-[var(--component-card-radius)] bg-card p-4 ring-1 ring-[var(--component-card-outline)]",
        isDragging && "z-10 opacity-80 shadow-lg",
        !block.visible && "opacity-60"
      )}
    >
      <div className="flex items-center gap-3">
        <Button
          id={`design-slot-${block.id}-handle`}
          variant="ghost"
          size="icon-sm"
          className="cursor-grab active:cursor-grabbing"
          aria-label={t("admin.design.reorder", { name: t(def.labelKey) })}
          {...attributes}
          {...listeners}
        >
          <GripVertical />
        </Button>

        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{t(def.labelKey)}</span>
          <span className="truncate text-[length:var(--typography-label-small-size)] text-muted-foreground">
            {t(def.descriptionKey)}
          </span>
        </div>

        <span className="text-[length:var(--type-size-xs)] text-muted-foreground tabular-nums">
          {index + 1}/{total}
        </span>

        <div className="flex items-center gap-2">
          <Label
            htmlFor={`design-slot-${block.id}-visible`}
            className="text-[length:var(--type-size-xs)] text-muted-foreground"
          >
            {t("admin.design.visible")}
          </Label>
          <Switch
            id={`design-slot-${block.id}-visible`}
            checked={block.visible}
            onCheckedChange={(checked) => onToggleVisible(block.id, checked)}
          />
        </div>

        <Button
          id={`design-slot-${block.id}-remove`}
          variant="ghost"
          size="icon-sm"
          className="text-destructive"
          aria-label={t("admin.design.remove", { name: t(def.labelKey) })}
          onClick={() => onRemove(block.id)}
        >
          <Trash2 />
        </Button>
      </div>

      {def.options.length > 0 && (
        <div
          id={`design-slot-${block.id}-options`}
          className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t ps-12 pt-3"
        >
          {def.options.map((opt) => (
            <div key={opt.key} className="flex items-center gap-2">
              <Label
                htmlFor={`design-opt-${block.id}-${opt.key}`}
                className="text-[length:var(--type-size-xs)] text-muted-foreground"
              >
                {t(opt.labelKey)}
              </Label>
              {opt.type === "toggle" ? (
                <Switch
                  id={`design-opt-${block.id}-${opt.key}`}
                  checked={Boolean(optionValue(block, opt))}
                  onCheckedChange={(checked) =>
                    onOptionChange(block.id, opt.key, checked)
                  }
                />
              ) : (
                // ToggleGroup rather than Select: every choice domain here has
                // three values, so the options are worth showing at a glance.
                <ToggleGroup
                  id={`design-opt-${block.id}-${opt.key}`}
                  value={[String(optionValue(block, opt))]}
                  onValueChange={(value) => {
                    const next = value[0]
                    if (next === undefined) return
                    const original = opt.values.find(
                      (candidate) => String(candidate) === next
                    )
                    if (original !== undefined) {
                      onOptionChange(block.id, opt.key, original)
                    }
                  }}
                  variant="outline"
                  spacing={0}
                  aria-label={t(opt.labelKey)}
                >
                  {opt.values.map((value) => (
                    <ToggleGroupItem key={String(value)} value={String(value)}>
                      {String(value)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
            </div>
          ))}
        </div>
      )}

      {def.isContainer && (
        <div
          id={`design-slot-${block.id}-children`}
          className="flex flex-col gap-2 border-t ps-12 pt-3"
        >
          {(block.children ?? []).length === 0 ? (
            <p className="m-0 text-[length:var(--type-size-xs)] text-muted-foreground">
              {t("admin.design.containerEmpty")}
            </p>
          ) : (
            <SortableContext
              items={(block.children ?? []).map((child) => child.id)}
              strategy={verticalListSortingStrategy}
            >
              {(block.children ?? []).map((child) => (
                <ContainerChild
                  key={child.id}
                  child={child}
                  pageType={pageType}
                  onToggleVisible={onToggleVisible}
                  onOptionChange={onOptionChange}
                  onRemove={onRemove}
                />
              ))}
            </SortableContext>
          )}

          {/* Containers cannot hold containers, so they are never offered. */}
          {available.filter((candidate) => !candidate.isContainer).length >
            0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {available
                .filter((candidate) => !candidate.isContainer)
                .map((candidate) => (
                  <Button
                    id={`design-add-${block.id}-${candidate.id}`}
                    key={candidate.id}
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => onAddChild(block.id, candidate.id)}
                  >
                    <Plus />
                    {t(candidate.labelKey)}
                  </Button>
                ))}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/**
 * One block sitting inside a container.
 *
 * Sortable in its own right: children order determines which column a block
 * lands in, so it has to be draggable. Its SortableContext is nested inside
 * the canvas's, which dnd-kit supports because ids are unique across the whole
 * tree (the server enforces that). Dragging also crosses lists — see
 * handleDragEnd.
 *
 * Removing lifts the child out of the container rather than deleting it.
 */
function ContainerChild({
  child,
  pageType,
  onToggleVisible,
  onOptionChange,
  onRemove,
}: {
  child: LayoutBlock
  pageType: PageType
  onToggleVisible: (id: string, visible: boolean) => void
  onOptionChange: (
    id: string,
    key: string,
    value: string | number | boolean
  ) => void
  onRemove: (id: string) => void
}) {
  const { t } = useI18n()
  const def = findBlock(pageType, child.id)
  if (!def) return null
  const Icon = def.icon

  return (
    <div
      id={`design-child-${child.id}`}
      className={cn(
        "flex flex-col gap-2 rounded-[var(--component-card-radius)] bg-muted p-3",
        !child.visible && "opacity-60"
      )}
    >
      <div className="flex items-center gap-3">
        <Icon className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {t(def.labelKey)}
        </span>
        <Switch
          id={`design-child-${child.id}-visible`}
          checked={child.visible}
          onCheckedChange={(checked) => onToggleVisible(child.id, checked)}
          aria-label={t("admin.design.visible")}
        />
        <Button
          id={`design-child-${child.id}-remove`}
          variant="ghost"
          size="icon-sm"
          aria-label={t("admin.design.moveOut")}
          onClick={() => onRemove(child.id)}
        >
          <Trash2 />
        </Button>
      </div>

      {def.options.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 ps-7">
          {def.options.map((opt) => (
            <div key={opt.key} className="flex items-center gap-2">
              <Label
                htmlFor={`design-child-opt-${child.id}-${opt.key}`}
                className="text-[length:var(--type-size-xs)] text-muted-foreground"
              >
                {t(opt.labelKey)}
              </Label>
              {opt.type === "toggle" ? (
                <Switch
                  id={`design-child-opt-${child.id}-${opt.key}`}
                  checked={Boolean(optionValue(child, opt))}
                  onCheckedChange={(checked) =>
                    onOptionChange(child.id, opt.key, checked)
                  }
                />
              ) : (
                <ToggleGroup
                  id={`design-child-opt-${child.id}-${opt.key}`}
                  value={[String(optionValue(child, opt))]}
                  onValueChange={(value) => {
                    const next = value[0]
                    if (next === undefined) return
                    const original = opt.values.find(
                      (candidate) => String(candidate) === next
                    )
                    if (original !== undefined) {
                      onOptionChange(child.id, opt.key, original)
                    }
                  }}
                  variant="outline"
                  spacing={0}
                  aria-label={t(opt.labelKey)}
                >
                  {opt.values.map((value) => (
                    <ToggleGroupItem key={String(value)} value={String(value)}>
                      {String(value)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Fixed page chrome, shown bracketing the sortable canvas.
 *
 * Not a block and not draggable: the header and footer are part of the shell
 * on every page, so they are neither arrangeable nor hideable. They are drawn
 * purely so the arrangeable region reads as the middle of a page rather than
 * the whole of one.
 */
function ChromeRow({
  slot,
  label,
  icon: Icon,
}: {
  /** Stable, untranslated — the id must not move when the locale does. */
  slot: "header" | "footer"
  label: string
  icon: LucideIcon
}) {
  const { t } = useI18n()
  return (
    <div
      id={`design-chrome-${slot}`}
      className="flex items-center gap-3 rounded-[var(--component-card-radius)] border border-dashed p-3 text-muted-foreground"
      aria-disabled="true"
    >
      <Lock className="size-3.5 shrink-0" />
      <Icon className="size-4 shrink-0" />
      <span className="flex-1 truncate font-medium">{label}</span>
      <span className="text-[length:var(--type-size-xs)]">
        {t("admin.design.chrome.hint")}
      </span>
    </div>
  )
}

/**
 * Layout builder — reorders the blocks a client renders.
 *
 * Every mutation writes the draft immediately; the live surface only changes
 * on Publish. Block ids and option domains come from data/page-blocks.tsx,
 * which mirrors the authoritative catalog in apps/api/layouts/blocks.py.
 *
 * One page type per mount. The wrapper below keys this component on the page
 * type, so switching between the website and the mobile app remounts it and
 * every piece of draft state resets on its own — rather than the previous
 * page's blocks being rendered for a frame against the incoming page's
 * registry, which would blank a card for an id that registry does not know.
 */
function LayoutBuilder({
  pageType,
  onPageTypeChange,
}: {
  pageType: PageType
  onPageTypeChange: (pageType: PageType) => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = React.useState<LayoutBlock[] | null>(null)
  const [published, setPublished] = React.useState<LayoutBlock[]>([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const applyDraft = React.useCallback((payload: LayoutDraft) => {
    setDraft(payload.blocks)
    setPublished(payload.published_blocks)
  }, [])

  React.useEffect(() => {
    let cancelled = false
    api<LayoutDraft>(`/layouts/${pageType}/draft`)
      .then((payload) => {
        if (!cancelled) applyDraft(payload)
      })
      .catch(() => {
        if (!cancelled) setError("loadError")
      })
    return () => {
      cancelled = true
    }
  }, [applyDraft, pageType])

  /** Optimistic: render the new order at once, persist behind it. The server
   *  response is authoritative — a rejected draft snaps back. */
  const persist = React.useCallback(
    async (blocks: LayoutBlock[]) => {
      setDraft(blocks)
      setBusy(true)
      setError(null)
      try {
        applyDraft(
          await api<LayoutDraft>(`/layouts/${pageType}/draft`, {
            method: "PUT",
            body: { blocks },
          })
        )
      } catch {
        setError("saveError")
        try {
          applyDraft(await api<LayoutDraft>(`/layouts/${pageType}/draft`))
        } catch {
          /* already reporting the save failure */
        }
      } finally {
        setBusy(false)
      }
    },
    [applyDraft, pageType]
  )

  const runAction = React.useCallback(
    async (action: "publish" | "discard") => {
      setBusy(true)
      setError(null)
      try {
        applyDraft(
          await api<LayoutDraft>(`/layouts/${pageType}/${action}`, {
            method: "POST",
          })
        )
      } catch {
        setError(action === "publish" ? "publishError" : "discardError")
      } finally {
        setBusy(false)
      }
    },
    [applyDraft, pageType]
  )

  /**
   * Reorder within a list, or move a block between the canvas and a
   * container.
   *
   * Both levels are sortable, so `active` and `over` may sit in different
   * lists. Same list is a plain reorder; different lists lifts the block out
   * of one and inserts it into the other at the drop index.
   */
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!draft || !over || active.id === over.id) return

    const activeId = String(active.id)
    const overId = String(over.id)
    const from = locate(draft, activeId)
    const to = locate(draft, overId)
    if (!from || !to) return

    if (from.parentId === to.parentId) {
      void persist(
        from.parentId === null
          ? arrayMove(draft, from.index, to.index)
          : mapBlock(draft, from.parentId, (container) => ({
              ...container,
              children: arrayMove(
                container.children ?? [],
                from.index,
                to.index
              ),
            }))
      )
      return
    }

    const moving = blockById(draft, activeId)
    if (!moving) return
    // A container may not enter a container — the server rejects it, so the
    // drag is refused here rather than optimistically rendering something
    // that will snap back.
    if (to.parentId !== null && findBlock(pageType, moving.id)?.isContainer) {
      return
    }

    void persist(
      insertBlock(removeBlock(draft, activeId), to.parentId, to.index, moving)
    )
  }

  const placed = draft ?? []
  // Placement is a whole-tree question now that containers exist: a block
  // sitting inside a container is still placed.
  const placedIds = new Set(allIds(placed))
  const available = BLOCKS_BY_PAGE[pageType].filter(
    (def) => !placedIds.has(def.id)
  )
  const dirty = draft !== null && isDirty(placed, published)

  return (
    <div id="admin-design-page" className="flex flex-col gap-6">
      <div
        id="design-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1
            id="design-page-title"
            className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
          >
            {t("admin.design.title")}
          </h1>
          <p id="design-subtitle" className="m-0 text-muted-foreground">
            {t("admin.design.subtitle")}
          </p>
        </div>

        <div id="design-actions" className="flex items-center gap-2">
          <Badge
            id="design-status-badge"
            variant={dirty ? "secondary" : "outline"}
          >
            {t(dirty ? "admin.design.statusDraft" : "admin.design.statusLive")}
          </Badge>
          <Button
            id="design-discard-button"
            variant="outline"
            disabled={busy || !dirty}
            onClick={() => void runAction("discard")}
          >
            <RotateCcw />
            {t("admin.design.discard")}
          </Button>
          <Button
            id="design-publish-button"
            disabled={busy || !dirty}
            onClick={() => void runAction("publish")}
          >
            <Upload />
            {t("admin.design.publish")}
          </Button>
        </div>
      </div>

      <ToggleGroup
        id="design-page-type"
        value={[pageType]}
        onValueChange={(value) => {
          const next = value[0] as PageType | undefined
          if (next && next !== pageType) onPageTypeChange(next)
        }}
        variant="outline"
        spacing={0}
        aria-label={t("admin.design.pageTypeLabel")}
        className="w-fit"
      >
        {PAGE_TYPES.map((candidate) => (
          <ToggleGroupItem
            key={candidate}
            id={`design-page-type-${candidate}`}
            value={candidate}
            disabled={busy}
          >
            {t(PAGE_TYPE_LABEL_KEYS[candidate])}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {error && (
        <Alert id="design-error" variant="destructive">
          <AlertDescription>{t(`admin.design.${error}`)}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-3 gap-6 max-xl:grid-cols-1">
        <Card id="design-canvas-card" className="col-span-2 max-xl:col-span-1">
          <CardHeader id="design-canvas-header">
            <CardTitle className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold">
              {t(PAGE_TYPE_LABEL_KEYS[pageType])}
            </CardTitle>
            <CardDescription>
              {t("admin.design.canvasHint")}
              {pageType === "mobile-home" && ` ${t("admin.design.mobileHint")}`}
            </CardDescription>
          </CardHeader>
          <CardContent id="design-canvas-content">
            {draft === null ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <ChromeRow
                  slot="header"
                  label={t("admin.design.chrome.header")}
                  icon={PanelTop}
                />

                {placed.length === 0 ? (
                  <Empty id="design-canvas-empty">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Plus />
                      </EmptyMedia>
                      <EmptyTitle>{t("admin.design.emptyCanvas")}</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={placed.map((block) => block.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ul
                        id="design-canvas-list"
                        className="m-0 flex list-none flex-col gap-3 p-0"
                      >
                        {placed.map((block, index) => (
                          <SortableBlock
                            key={block.id}
                            block={block}
                            pageType={pageType}
                            index={index}
                            total={placed.length}
                            available={available}
                            onToggleVisible={(id, visible) =>
                              void persist(
                                mapBlock(placed, id, (b) => ({ ...b, visible }))
                              )
                            }
                            onOptionChange={(id, key, value) =>
                              void persist(
                                mapBlock(placed, id, (b) => ({
                                  ...b,
                                  options: { ...b.options, [key]: value },
                                }))
                              )
                            }
                            onRemove={(id) =>
                              void persist(removeBlock(placed, id))
                            }
                            onAddChild={(containerId, blockId) => {
                              const def = findBlock(pageType, blockId)
                              if (!def) return
                              void persist(
                                mapBlock(placed, containerId, (container) => ({
                                  ...container,
                                  children: [
                                    ...(container.children ?? []),
                                    {
                                      id: blockId,
                                      visible: true,
                                      options: Object.fromEntries(
                                        def.options.map((o) => [
                                          o.key,
                                          o.fallback,
                                        ])
                                      ),
                                      children: [],
                                    },
                                  ],
                                }))
                              )
                            }}
                          />
                        ))}
                      </ul>
                    </SortableContext>
                  </DndContext>
                )}

                <ChromeRow
                  slot="footer"
                  label={t("admin.design.chrome.footer")}
                  icon={PanelBottom}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card
          id="design-palette-card"
          className="border-none bg-muted shadow-none"
        >
          <CardHeader id="design-palette-header">
            <CardTitle className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold">
              {t("admin.design.paletteTitle")}
            </CardTitle>
            <CardDescription>{t("admin.design.paletteHint")}</CardDescription>
          </CardHeader>
          <CardContent
            id="design-palette-content"
            className="flex flex-col gap-3"
          >
            {pageType === "home" && (
              <div className="flex flex-col gap-2">
                <Button
                  id="design-preset-map-only"
                  variant="outline"
                  className="justify-start bg-card"
                  disabled={
                    busy ||
                    draft === null ||
                    !isDirty(placed, MAP_ONLY_HOME_LAYOUT)
                  }
                  onClick={() => {
                    if (
                      !dirty ||
                      window.confirm(t("admin.design.mapOnlyConfirm"))
                    ) {
                      void persist(MAP_ONLY_HOME_LAYOUT)
                    }
                  }}
                >
                  <MapIcon />
                  {t("admin.design.mapOnly")}
                </Button>
                <p className="m-0 text-sm text-muted-foreground">
                  {t("admin.design.mapOnlyHint")}
                </p>
              </div>
            )}
            {available.length === 0 ? (
              <p className="m-0 text-[length:var(--typography-label-small-size)] text-muted-foreground">
                {t("admin.design.paletteEmpty")}
              </p>
            ) : (
              available.map((def) => {
                const Icon = def.icon
                return (
                  <Button
                    id={`design-palette-${def.id}`}
                    key={def.id}
                    variant="outline"
                    className="h-auto justify-start gap-3 bg-card py-3"
                    disabled={busy}
                    onClick={() =>
                      void persist([
                        ...placed,
                        {
                          id: def.id,
                          visible: true,
                          options: Object.fromEntries(
                            def.options.map((o) => [o.key, o.fallback])
                          ),
                          children: [],
                        },
                      ])
                    }
                  >
                    <Icon />
                    <span className="flex min-w-0 flex-col items-start">
                      <span className="truncate font-medium">
                        {t(def.labelKey)}
                      </span>
                    </span>
                    <Plus className="ms-auto" />
                  </Button>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/** /admin/design/layout: the page composition builder. */
export function AdminDesignLayoutPage() {
  const [pageType, setPageType] = React.useState<PageType>("home")
  return (
    <LayoutBuilder
      key={pageType}
      pageType={pageType}
      onPageTypeChange={setPageType}
    />
  )
}
