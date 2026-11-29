import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

import { parseDraft, plan } from "./create-starter-issues.mjs"

test("parses the header and body", () => {
  const draft = parseDraft(
    '---\ntitle: "Add: a thing"\nlabels: roadmap, good first issue\n---\nBody text\n'
  )
  assert.deepEqual(draft, {
    title: "Add: a thing",
    labels: ["roadmap", "good first issue"],
    body: "Body text\n",
  })
})

test("a draft without a header or title is an error", () => {
  assert.throws(() => parseDraft("no header"), /missing the --- header/)
  assert.throws(() => parseDraft("---\nlabels: x\n---\nbody"), /no title/)
})

test("existing titles are skipped, ignoring case", () => {
  const drafts = [
    { title: "One", labels: [], body: "" },
    { title: "Two", labels: [], body: "" },
  ]
  const { create, skip } = plan(drafts, ["one"])
  assert.deepEqual(
    create.map((d) => d.title),
    ["Two"]
  )
  assert.deepEqual(
    skip.map((d) => d.title),
    ["One"]
  )
})

test("every shipped draft parses and is labelled for the roadmap", () => {
  const dir = ".github/starter-issues"
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".md"))) {
    const draft = parseDraft(readFileSync(`${dir}/${name}`, "utf8"), name)
    assert.ok(
      draft.labels.includes("roadmap"),
      `${name} needs the roadmap label`
    )
    assert.ok(draft.body.length > 40, `${name} has no body`)
  }
})
