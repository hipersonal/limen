/**
 * Single source of truth for the kitchen-sink UI inventory.
 *
 * The /kitchen-sink page renders this array and nothing else — it holds no
 * per-component JSX of its own. Adding a component here is the only step
 * needed to put it on the page, so the inventory can't drift out of sync
 * with the design system by someone forgetting to update a second file.
 */
import * as React from "react"
import {
  Bell,
  Check,
  ChevronDown,
  Inbox,
  Search,
  Settings,
  Trash2,
} from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
} from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { IdentitySummary } from "@workspace/ui/components/identity-summary"
import { Input } from "@workspace/ui/components/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@workspace/ui/components/input-otp"
import { Label } from "@workspace/ui/components/label"
import { Progress } from "@workspace/ui/components/progress"
import { Separator } from "@workspace/ui/components/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { Textarea } from "@workspace/ui/components/textarea"
import { Toggle } from "@workspace/ui/components/toggle"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { BrandLogo } from "@/components/brand-logo"
import { BrandMark } from "@/components/brand-mark"
import { CategoryDirectory } from "@/components/categories/category-directory"
import { CategoryGrid } from "@/components/categories/category-grid"
import { ListingCard } from "@/components/listing-card"
import { VendorContactCard } from "@/components/vendor/vendor-contact-card"
import { VendorProfileCard } from "@/components/vendor/vendor-profile-card"
import { VendorReputationCard } from "@/components/vendor/vendor-reputation-card"
import { CATEGORIES, CATEGORY_DIRECTORY } from "@/data/categories"
import { LISTINGS } from "@/data/listings"
import { VENDORS } from "@/data/vendors"

export type InventoryGroup =
  | "foundations"
  | "actions"
  | "forms"
  | "navigation"
  | "feedback"
  | "data"
  | "surfaces"
  | "app"

export interface InventoryEntry {
  /** Slug — drives the section anchor and the DOM id. */
  id: string
  name: string
  group: InventoryGroup
  /** Short note on what the demo is showing. */
  note?: string
  render: () => React.ReactNode
}

export const INVENTORY_GROUPS: { id: InventoryGroup; label: string }[] = [
  { id: "foundations", label: "Foundations" },
  { id: "actions", label: "Actions" },
  { id: "forms", label: "Forms" },
  { id: "navigation", label: "Navigation" },
  { id: "feedback", label: "Feedback" },
  { id: "data", label: "Data display" },
  { id: "surfaces", label: "Surfaces & overlays" },
  { id: "app", label: "App compositions" },
]

/** Demo content is pulled from the real fixtures so the inventory shows the
 *  same data the product renders, rather than invented placeholder copy. */
const sampleListing = LISTINGS[0]!
const sampleVendor = VENDORS[0]!
const sampleCategories = CATEGORIES.slice(0, 5)
const sampleDirectory = CATEGORY_DIRECTORY.slice(0, 2)

export const UI_INVENTORY: InventoryEntry[] = [
  // ---------------------------------------------------------------- foundations
  {
    id: "brand-logo",
    name: "BrandLogo",
    group: "foundations",
    render: () => <BrandLogo className="h-7 w-auto" />,
  },
  {
    id: "brand-mark",
    name: "BrandMark",
    group: "foundations",
    // The header's mark across its three cases. Rendered as <p> here: the
    // specimen page owns its own <h1>, and a kitchen sink full of headings
    // would be a worse document than the thing it documents.
    render: () => (
      <div className="flex flex-col gap-3">
        <BrandMark as="p" name="Feria de Barracas" />
        <BrandMark as="p" name="Feria de Barracas" logoUrl="/favicon.svg" />
        <BrandMark as="p" />
      </div>
    ),
  },
  {
    id: "avatar",
    name: "Avatar",
    group: "foundations",
    note: "sm · default · lg, with status badge and group",
    render: () => (
      <div className="flex items-center gap-4">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Avatar key={size} size={size}>
            <AvatarFallback>LF</AvatarFallback>
          </Avatar>
        ))}
        <Avatar size="lg">
          <AvatarFallback>ON</AvatarFallback>
          <AvatarBadge />
        </Avatar>
        <AvatarGroup>
          {["AA", "BB", "CC"].map((initials) => (
            <Avatar key={initials}>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          ))}
        </AvatarGroup>
      </div>
    ),
  },
  {
    id: "identity-summary",
    name: "IdentitySummary",
    group: "foundations",
    render: () => (
      <IdentitySummary
        name="Lucía Fernández"
        secondaryLine="Panadería · Villa Crespo"
        avatarSize="lg"
      />
    ),
  },
  {
    id: "separator",
    name: "Separator",
    group: "foundations",
    render: () => (
      <div className="flex w-full items-center gap-4">
        <span className="text-sm text-muted-foreground">Left</span>
        <Separator orientation="vertical" className="h-6" />
        <span className="text-sm text-muted-foreground">Right</span>
        <Separator className="flex-1" />
      </div>
    ),
  },

  // -------------------------------------------------------------------- actions
  {
    id: "button",
    name: "Button",
    group: "actions",
    note: "every variant × every size",
    render: () => (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              "default",
              "secondary",
              "outline",
              "ghost",
              "link",
              "destructive",
            ] as const
          ).map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["sm", "default", "lg"] as const).map((size) => (
            <Button key={size} size={size}>
              size {size}
            </Button>
          ))}
          <Button size="icon" aria-label="Settings">
            <Settings />
          </Button>
          <Button disabled>disabled</Button>
        </div>
      </div>
    ),
  },
  {
    id: "toggle",
    name: "Toggle",
    group: "actions",
    render: () => (
      <div className="flex items-center gap-2">
        <Toggle aria-label="Toggle bell">
          <Bell />
        </Toggle>
        <Toggle variant="outline" aria-label="Toggle settings">
          <Settings />
        </Toggle>
      </div>
    ),
  },
  {
    id: "toggle-group",
    name: "ToggleGroup",
    group: "actions",
    render: () => (
      <ToggleGroup defaultValue={["d5"]} variant="outline" spacing={0}>
        <ToggleGroupItem value="d5">5 km</ToggleGroupItem>
        <ToggleGroupItem value="d10">10 km</ToggleGroupItem>
        <ToggleGroupItem value="any">Cualquiera</ToggleGroupItem>
      </ToggleGroup>
    ),
  },
  {
    id: "dropdown-menu",
    name: "DropdownMenu",
    group: "actions",
    render: () => (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline">
              Open menu <ChevronDown />
            </Button>
          }
        />
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Account</DropdownMenuLabel>
          <DropdownMenuItem>
            <Settings /> Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },

  // ---------------------------------------------------------------------- forms
  {
    id: "input",
    name: "Input",
    group: "forms",
    render: () => (
      <div className="flex w-full max-w-sm flex-col gap-2">
        <Input placeholder="Default input" />
        <Input placeholder="Disabled" disabled />
      </div>
    ),
  },
  {
    id: "input-group",
    name: "InputGroup",
    group: "forms",
    note: "canonical replacement for hand-positioned icon + padded input",
    render: () => (
      <InputGroup className="max-w-sm">
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput placeholder="Buscar en tu zona…" />
      </InputGroup>
    ),
  },
  {
    id: "textarea",
    name: "Textarea",
    group: "forms",
    render: () => (
      <Textarea className="max-w-sm" placeholder="Contá de qué se trata…" />
    ),
  },
  {
    id: "label",
    name: "Label",
    group: "forms",
    render: () => (
      <div className="flex max-w-sm flex-col gap-2">
        <Label htmlFor="ks-label-demo">Email</Label>
        <Input id="ks-label-demo" type="email" placeholder="hola@example.org" />
      </div>
    ),
  },
  {
    id: "field",
    name: "Field",
    group: "forms",
    note: "FieldGroup · FieldLabel · FieldDescription · FieldError",
    render: () => (
      <FieldGroup className="max-w-sm">
        <Field>
          <FieldLabel htmlFor="ks-field-ok">Nombre</FieldLabel>
          <Input id="ks-field-ok" defaultValue="Lucía" />
          <FieldDescription>
            Como aparece en tus publicaciones.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="ks-field-err">Contraseña</FieldLabel>
          <Input id="ks-field-err" type="password" aria-invalid />
          <FieldError>Debe tener al menos 8 caracteres.</FieldError>
        </Field>
      </FieldGroup>
    ),
  },
  {
    id: "switch",
    name: "Switch",
    group: "forms",
    render: () => (
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch id="ks-switch-on" defaultChecked />
          <Label htmlFor="ks-switch-on">Visible</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="ks-switch-off" />
          <Label htmlFor="ks-switch-off">Oculto</Label>
        </div>
        <Switch disabled />
      </div>
    ),
  },
  {
    id: "input-otp",
    name: "InputOTP",
    group: "forms",
    render: () => (
      <InputOTP maxLength={6}>
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, i) => (
            <InputOTPSlot key={i} index={i} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    ),
  },

  // ----------------------------------------------------------------- navigation
  {
    id: "breadcrumb",
    name: "Breadcrumb",
    group: "navigation",
    render: () => (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Inicio</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>Comida</BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Pan de masa madre</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    ),
  },
  {
    id: "collapsible",
    name: "Collapsible",
    group: "navigation",
    render: () => (
      <Collapsible defaultOpen className="max-w-sm">
        <CollapsibleTrigger
          render={
            <Button variant="outline" className="w-full justify-between">
              Categorías <ChevronDown />
            </Button>
          }
        />
        <CollapsibleContent>
          <div className="flex flex-col gap-1 py-2 ps-3 text-sm text-muted-foreground">
            <span>Servicios</span>
            <span>Objetos</span>
          </div>
        </CollapsibleContent>
      </Collapsible>
    ),
  },
  {
    id: "tooltip",
    name: "Tooltip",
    group: "navigation",
    render: () => (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="outline">Hover me</Button>}
          />
          <TooltipContent>Publicá algo en tu barrio</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
  },

  // ------------------------------------------------------------------- feedback
  {
    id: "alert",
    name: "Alert",
    group: "feedback",
    note: 'default · destructive — carries role="alert"',
    render: () => (
      <div className="flex w-full max-w-md flex-col gap-3">
        <Alert>
          <Check />
          <AlertTitle>Publicación guardada</AlertTitle>
          <AlertDescription>Ya es visible en tu barrio.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <AlertTitle>No pudimos cargar las cuentas</AlertTitle>
          <AlertDescription>Reintentá en unos segundos.</AlertDescription>
        </Alert>
      </div>
    ),
  },
  {
    id: "badge",
    name: "Badge",
    group: "feedback",
    note: "stock variants plus the Limen exchange tones",
    render: () => (
      <div className="flex flex-wrap items-center gap-2">
        {(
          ["default", "secondary", "outline", "ghost", "destructive"] as const
        ).map((variant) => (
          <Badge key={variant} variant={variant}>
            {variant}
          </Badge>
        ))}
        <Badge variant="pesos" dot>
          Pesos
        </Badge>
        <Badge variant="trueque" dot>
          Trueque
        </Badge>
        <Badge variant="neutral">Otro</Badge>
      </div>
    ),
  },
  {
    id: "progress",
    name: "Progress",
    group: "feedback",
    render: () => <Progress value={62} className="max-w-sm" />,
  },
  {
    id: "skeleton",
    name: "Skeleton",
    group: "feedback",
    render: () => (
      <div className="flex w-full max-w-sm flex-col gap-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    ),
  },
  {
    id: "empty",
    name: "Empty",
    group: "feedback",
    render: () => (
      <Empty className="w-full max-w-md">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox />
          </EmptyMedia>
          <EmptyTitle>Todavía no hay invitaciones</EmptyTitle>
          <EmptyDescription>
            Cuando crees una, va a aparecer acá.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
  },

  // ----------------------------------------------------------------------- data
  {
    id: "table",
    name: "Table",
    group: "data",
    render: () => (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead>2FA</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[
            { email: "admin@example.org", role: "Superuser", totp: "Activo" },
            { email: "lucia@example.org", role: "Miembro", totp: "Pendiente" },
          ].map((row) => (
            <TableRow key={row.email}>
              <TableCell className="font-medium">{row.email}</TableCell>
              <TableCell>
                <Badge variant="secondary">{row.role}</Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.totp}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ),
  },

  // ------------------------------------------------------------------- surfaces
  {
    id: "card",
    name: "Card",
    group: "surfaces",
    note: "stock composition — sits on the lightest surface",
    render: () => (
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Card title</CardTitle>
          <CardDescription>Supporting description text.</CardDescription>
          <CardAction>
            <Badge variant="secondary">New</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-sm text-muted-foreground">
            Body content sits between header and footer.
          </p>
        </CardContent>
        <CardFooter className="justify-end">
          <Button size="sm">Action</Button>
        </CardFooter>
      </Card>
    ),
  },
  {
    id: "dialog",
    name: "Dialog",
    group: "surfaces",
    render: () => (
      <Dialog>
        <DialogTrigger
          render={<Button variant="outline">Open dialog</Button>}
        />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invitar a alguien</DialogTitle>
            <DialogDescription>
              Le vamos a mandar un enlace de un solo uso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button>Enviar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ),
  },
  {
    id: "sheet",
    name: "Sheet",
    group: "surfaces",
    render: () => (
      <Sheet>
        <SheetTrigger render={<Button variant="outline">Open sheet</Button>} />
        <SheetContent side="left">
          <SheetHeader>
            <SheetTitle>Menú</SheetTitle>
            <SheetDescription>Accesos rápidos por categoría.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    ),
  },

  // ------------------------------------------------------------------------ app
  {
    id: "listing-card",
    name: "ListingCard",
    group: "app",
    note: "xl (detail/hero) · rg (grid default) · sm (dense) · showIdentity={false} on a vendor's own page",
    render: () => (
      <div className="grid w-full grid-cols-1 items-start gap-5 lg:grid-cols-3">
        {(["xl", "rg", "sm"] as const).map((size) => (
          <div key={size} className="flex flex-col gap-2">
            <span className="text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase">
              {size}
            </span>
            <ListingCard listing={sampleListing} size={size} />
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "vendor-profile-card",
    name: "VendorProfileCard",
    group: "app",
    note: "cover · avatar · name · accepted exchanges · bio",
    render: () => (
      <div className="w-full max-w-xs">
        <VendorProfileCard vendor={sampleVendor} />
      </div>
    ),
  },
  {
    id: "vendor-reputation-card",
    name: "VendorReputationCard",
    group: "app",
    note: "mean + RatingStars · distribution on Progress · exchanges / reply time",
    render: () => (
      <div className="w-full max-w-xs">
        <VendorReputationCard vendor={sampleVendor} />
      </div>
    ),
  },
  {
    id: "vendor-contact-card",
    name: "VendorContactCard",
    group: "app",
    note: "primary message action · phone, email, address, hours",
    render: () => (
      <div className="w-full max-w-xs">
        <VendorContactCard vendor={sampleVendor} />
      </div>
    ),
  },
  {
    id: "category-grid",
    name: "CategoryGrid",
    group: "app",
    render: () => (
      <CategoryGrid
        className="w-full"
        categories={sampleCategories}
        value="all"
        onValueChange={() => {}}
      />
    ),
  },
  {
    id: "category-directory",
    name: "CategoryDirectory",
    group: "app",
    render: () => <CategoryDirectory categories={sampleDirectory} />,
  },
]
