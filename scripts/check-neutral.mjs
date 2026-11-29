#!/usr/bin/env node
/**
 * Fails when tracked files name something that belongs to a deployment rather
 * than to Limen: a brand, a city, an address. Limen is a template; anything
 * deployment-specific goes in an instance repository (docs/INSTANCES.md).
 *
 *   node scripts/check-neutral.mjs                 check the working tree
 *   node scripts/check-neutral.mjs --ref <rev>     check a commit (the push guard does this)
 *
 * What counts as deployment-specific is an extended regular expression in
 * LIMEN_DENYLIST (or `git config limen.denylist`). It is deliberately not a
 * file in the repository: a list of the names to keep out would itself name
 * them. CI reads it from a repository variable.
 *
 * Known leftovers live in scripts/neutral-allowlist.txt, one path per line.
 * The list is a ratchet: a file that starts violating fails the check, and so
 * does an entry whose file no longer violates (remove it). It must be empty
 * before the repository is published.
 *
 * Exit: 0 clean, 1 violations, 2 not configured.
 */

import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

const ALLOWLIST = "scripts/neutral-allowlist.txt"

// Lockfiles are full of base64 integrity hashes, and a short denylist word
// turns up in those by chance. They name packages, not deployments.
const EXCLUDED = [`:!${ALLOWLIST}`, ":!*package-lock.json", ":!*.lock"]

function git(args, { allowFail = false } = {}) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    })
  } catch (error) {
    // `git grep` exits 1 when nothing matches, which is the good outcome.
    if (allowFail && error.status === 1) return error.stdout ?? ""
    throw error
  }
}

export function pattern(env = process.env) {
  if (env.LIMEN_DENYLIST) return env.LIMEN_DENYLIST
  try {
    return git(["config", "--get", "limen.denylist"]).trim()
  } catch {
    return ""
  }
}

/** Files at `ref` (or in the working tree) that match, by content or by name. */
export function violatingFiles(regex, ref) {
  const at = ref ? [ref] : []
  // `-I` skips binaries; `-l` lists files, not lines, so nothing matched is
  // ever echoed into a public CI log.
  const content = git(
    ["grep", "-I", "-l", "-i", "-E", regex, ...at, "--", ".", ...EXCLUDED],
    { allowFail: true }
  )
    .split("\n")
    .filter(Boolean)
    // With a rev, git prints "<rev>:<path>".
    .map((line) => (ref ? line.slice(ref.length + 1) : line))

  const paths = (
    ref ? git(["ls-tree", "-r", "--name-only", ref]) : git(["ls-files"])
  )
    .split("\n")
    .filter((path) => path && new RegExp(regex, "i").test(path))

  return new Set([...content, ...paths])
}

export function readAllowlist(text) {
  return new Set(
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
  )
}

export function compare(violating, allowed) {
  return {
    fresh: [...violating].filter((path) => !allowed.has(path)).sort(),
    stale: [...allowed].filter((path) => !violating.has(path)).sort(),
  }
}

function main() {
  const args = process.argv.slice(2)
  const refIndex = args.indexOf("--ref")
  const ref = refIndex >= 0 ? args[refIndex + 1] : undefined

  const regex = pattern()
  if (!regex) {
    console.error(
      "check-neutral: no denylist. Set LIMEN_DENYLIST (an extended regex) or\n" +
        "`git config limen.denylist <regex>`."
    )
    process.exit(2)
  }

  let allowText = ""
  try {
    allowText = ref
      ? git(["show", `${ref}:${ALLOWLIST}`])
      : readFileSync(ALLOWLIST, "utf8")
  } catch {
    // No allowlist is the goal state.
  }

  const { fresh, stale } = compare(
    violatingFiles(regex, ref),
    readAllowlist(allowText)
  )

  for (const path of fresh) console.error(`not neutral: ${path}`)
  for (const path of stale)
    console.error(`stale allowlist entry (now clean, remove it): ${path}`)
  if (fresh.length || stale.length) process.exit(1)
  console.log("check-neutral: clean")
}

import { pathToFileURL } from "node:url"
if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
