import { Link } from "react-router-dom"

import { cn } from "@workspace/ui/lib/utils"

import { categoryLabel, type Category } from "@/data/categories"
import { useI18n } from "@/i18n"

interface CategoryDirectoryProps {
  id?: string
  categories: Category[]
  className?: string
}

/**
 * Text directory of categories and their tags (Figma "div - categories-listing"):
 * each row is an emoji + a bold category link followed by a "·"-separated list
 * of tag links. Links are placeholders until categories are backed by the DB.
 */
export function CategoryDirectory({
  id,
  categories,
  className,
}: CategoryDirectoryProps) {
  const { t, locale } = useI18n()
  return (
    <div id={id} className={cn("flex flex-col gap-4", className)}>
      {categories.map((category) => (
        <p
          key={category.slug}
          id={`category-directory-row-${category.slug}`}
          className="m-0 text-[length:var(--typography-body-small-size)] leading-[var(--type-line-height-lg)]"
        >
          <span aria-hidden="true" className="me-1">
            {category.emoji}
          </span>
          <Link
            id={`category-directory-link-${category.slug}`}
            to={category.href}
            className="font-bold text-primary underline underline-offset-2"
          >
            {categoryLabel(category, locale, t)}
          </Link>
          <span className="text-muted-foreground">: </span>
          {category.tags?.map((tag, index) => (
            <span key={tag.slug}>
              <Link
                to={tag.href}
                className="text-foreground underline underline-offset-2 hover:text-primary"
              >
                {tag.label}
              </Link>
              {index < (category.tags?.length ?? 0) - 1 && (
                <span className="text-muted-foreground"> · </span>
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  )
}
