import { forwardRef, type ComponentProps } from "react"
import { Link, useLocation } from "react-router-dom"

export const ListingDetailLink = forwardRef<
  HTMLAnchorElement,
  ComponentProps<typeof Link>
>(function ListingDetailLink(props, ref) {
  const location = useLocation()
  const fromCatalog =
    location.pathname === "/" ||
    location.pathname === "/favorites" ||
    location.pathname.startsWith("/vendors/")
  return (
    <Link
      {...props}
      ref={ref}
      state={fromCatalog ? { listingOrigin: location } : props.state}
    />
  )
})
