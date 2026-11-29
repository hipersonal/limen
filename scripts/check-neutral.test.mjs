import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { compare, readAllowlist } from "./check-neutral.mjs"

const script = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "check-neutral.mjs"
)

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), "neutral-"))
  const git = (...args) => execFileSync("git", args, { cwd: dir })
  git("init", "-q")
  git("config", "user.email", "t@example.com")
  git("config", "user.name", "t")
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  git("add", "-A")
  git("commit", "-q", "-m", "x")
  return dir
}

function run(dir, env = {}, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: dir,
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: dir, ...env },
  })
  return { code: result.status, out: result.stdout + result.stderr }
}

const DENY = { LIMEN_DENYLIST: "acme|gotham" }

test("a clean tree passes", () => {
  const dir = repo({ "a.txt": "hello" })
  assert.equal(run(dir, DENY).code, 0)
})

test("a file naming a deployment fails, and is listed without its content", () => {
  const dir = repo({ "a.txt": "welcome to ACME town" })
  const { code, out } = run(dir, DENY)
  assert.equal(code, 1)
  assert.match(out, /not neutral: a\.txt/)
  assert.doesNotMatch(out, /town/)
})

test("a file path naming a deployment fails too", () => {
  const dir = repo({ "src/acme-map.ts": "export {}" })
  assert.equal(run(dir, DENY).code, 1)
})

test("an allowlisted file passes, and a stale entry fails", () => {
  const dir = repo({
    "a.txt": "acme",
    "scripts/neutral-allowlist.txt": "# note\na.txt\n",
  })
  assert.equal(run(dir, DENY).code, 0)

  const stale = repo({
    "a.txt": "fine",
    "scripts/neutral-allowlist.txt": "a.txt\n",
  })
  const { code, out } = run(stale, DENY)
  assert.equal(code, 1)
  assert.match(out, /stale allowlist entry.*a\.txt/)
})

test("--ref checks the commit, not the working tree", () => {
  const dir = repo({ "a.txt": "acme" })
  writeFileSync(join(dir, "a.txt"), "fine now")
  assert.equal(run(dir, DENY).code, 0)
  assert.equal(run(dir, DENY, "--ref", "HEAD").code, 1)
})

test("lockfiles are ignored", () => {
  const dir = repo({ "package-lock.json": "sha512-xxACMExx" })
  assert.equal(run(dir, DENY).code, 0)
})

test("no denylist is a configuration error, not a pass", () => {
  const dir = repo({ "a.txt": "acme" })
  assert.equal(run(dir, {}).code, 2)
})

test("compare and readAllowlist", () => {
  assert.deepEqual(compare(new Set(["a", "b"]), readAllowlist("# c\nb\nc\n")), {
    fresh: ["a"],
    stale: ["c"],
  })
})
