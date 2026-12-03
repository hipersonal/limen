export interface MemberReturnLocation {
  pathname: string
  search?: string
  hash?: string
  state?: unknown
}

interface MemberLoginState {
  from?: MemberReturnLocation
}

export function getMemberReturnLocation(value: unknown): MemberReturnLocation {
  if (!value || typeof value !== "object") return { pathname: "/" }
  const from = (value as MemberLoginState).from
  if (!from || typeof from.pathname !== "string") return { pathname: "/" }

  let decodedPathname: string
  try {
    decodedPathname = decodeURIComponent(from.pathname)
  } catch {
    return { pathname: "/" }
  }

  const protocolRelativePath = decodedPathname.startsWith("//")
  const hasRepeatedSlash = decodedPathname.includes("//")
  const hasDotSegment = decodedPathname
    .split("/")
    .some((segment) => segment === "." || segment === "..")
  const normalizedPathname = decodedPathname.replace(/\/{2,}/g, "/")
  const lowerPathname = normalizedPathname.toLowerCase()
  if (
    !from.pathname.startsWith("/") ||
    from.pathname.startsWith("//") ||
    from.pathname.includes("\\") ||
    normalizedPathname.includes("\\") ||
    protocolRelativePath ||
    hasRepeatedSlash ||
    hasDotSegment ||
    lowerPathname === "/login" ||
    lowerPathname.startsWith("/login/") ||
    lowerPathname === "/admin" ||
    lowerPathname.startsWith("/admin/")
  ) {
    return { pathname: "/" }
  }

  return {
    pathname: from.pathname,
    search: typeof from.search === "string" ? from.search : "",
    hash: typeof from.hash === "string" ? from.hash : "",
    state: from.state,
  }
}
