#!/usr/bin/env node
/**
 * Creates the roadmap's starter issues from .github/starter-issues/*.md in the
 * repository the `gh` CLI is pointed at. Run it once, after the public
 * repository exists, then delete the drafts: from then on the issues are the
 * source of truth.
 *
 *   node scripts/create-starter-issues.mjs              show what would be created
 *   node scripts/create-starter-issues.mjs --create     create them
 *
 * Each draft starts with a small header:
 *
 *   ---
 *   title: "…"
 *   labels: roadmap, good first issue
 *   ---
 *
 * An issue whose title already exists (open or closed) is skipped, so a re-run
 * after a failure is safe. Missing labels are created.
 */

import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const DIR = ".github/starter-issues"

const LABEL_COLORS = {
  roadmap: "1d76db",
  "needs decision": "d93f0b",
  "good first issue": "7057ff",
  "help wanted": "008672",
}

export function parseDraft(text, file = "draft") {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)
  if (!match) throw new Error(`${file}: missing the --- header`)
  const header = {}
  for (const line of match[1].split("\n")) {
    const [key, ...rest] = line.split(":")
    header[key.trim()] = rest.join(":").trim()
  }
  const title = (header.title ?? "").replace(/^"(.*)"$/, "$1")
  if (!title) throw new Error(`${file}: no title`)
  const labels = (header.labels ?? "")
    .split(",")
    .map((label) => label.trim())
    .filter(Boolean)
  return { title, labels, body: match[2].trim() + "\n" }
}

export function plan(drafts, existingTitles) {
  const existing = new Set(existingTitles.map((title) => title.toLowerCase()))
  return {
    create: drafts.filter((d) => !existing.has(d.title.toLowerCase())),
    skip: drafts.filter((d) => existing.has(d.title.toLowerCase())),
  }
}

function gh(args) {
  return execFileSync("gh", args, { encoding: "utf8" })
}

function main() {
  const create = process.argv.includes("--create")
  const drafts = readdirSync(DIR)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => parseDraft(readFileSync(join(DIR, name), "utf8"), name))

  const existing = JSON.parse(
    gh(["issue", "list", "--state", "all", "--limit", "500", "--json", "title"])
  ).map((issue) => issue.title)
  const { create: toCreate, skip } = plan(drafts, existing)

  for (const draft of skip) console.log(`skip (exists): ${draft.title}`)
  for (const draft of toCreate) {
    console.log(
      `${create ? "create" : "would create"}: ${draft.title}  [${draft.labels.join(", ")}]`
    )
  }
  if (!create) {
    console.log("\nDry run. Pass --create to create them.")
    return
  }

  const labels = new Set(toCreate.flatMap((draft) => draft.labels))
  for (const label of labels) {
    gh([
      "label",
      "create",
      label,
      "--force",
      "--color",
      LABEL_COLORS[label] ?? "ededed",
    ])
  }
  for (const draft of toCreate) {
    gh([
      "issue",
      "create",
      "--title",
      draft.title,
      "--body",
      draft.body,
      ...draft.labels.flatMap((label) => ["--label", label]),
    ])
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
