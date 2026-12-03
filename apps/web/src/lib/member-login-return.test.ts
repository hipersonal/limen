import { describe, expect, it } from "vitest"

import { getMemberReturnLocation } from "./member-login-return"

describe("getMemberReturnLocation", () => {
  it("falls back to Explore when there is no valid origin", () => {
    expect(getMemberReturnLocation(undefined)).toEqual({ pathname: "/" })
    expect(getMemberReturnLocation({ from: { pathname: 42 } })).toEqual({
      pathname: "/",
    })
  })

  it("preserves a valid internal route and its navigation context", () => {
    const state = { listingOrigin: { pathname: "/favorites", scrollY: 220 } }
    expect(
      getMemberReturnLocation({
        from: {
          pathname: "/listings/8",
          search: "?view=cards",
          hash: "#details",
          state,
        },
      })
    ).toEqual({
      pathname: "/listings/8",
      search: "?view=cards",
      hash: "#details",
      state,
    })
  })

  it.each([
    "https://example.invalid/",
    "//example.invalid/",
    "relative/path",
    "/\\\\example.invalid",
    "/%2f%2fexample.invalid",
    "/%5cexample.invalid",
    "/%E0%A4%A",
  ])("rejects malformed or external path %s", (pathname) => {
    expect(getMemberReturnLocation({ from: { pathname } })).toEqual({
      pathname: "/",
    })
  })

  it.each([
    "/admin",
    "/admin/login",
    "/admin%2Faccounts",
    "/login",
    "/login/again",
    "/messages/../admin",
    "/x/%2e%2e/admin",
  ])(
    "rejects operator destinations and login loops: %s",
    (pathname) => {
      expect(getMemberReturnLocation({ from: { pathname } })).toEqual({
        pathname: "/",
      })
    }
  )

  it("keeps only the path when optional query and fragment values are invalid", () => {
    expect(
      getMemberReturnLocation({
        from: { pathname: "/messages", search: 5, hash: null },
      })
    ).toEqual({ pathname: "/messages", search: "", hash: "", state: undefined })
  })
})
