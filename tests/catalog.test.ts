import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { catalog, CATEGORIES } from "../src/project"

const README: string = readFileSync("README.md", "utf8")
const GROUPS: number = 6

/** Match the illustrated index to the names a user can actually search for. */
function listedTiles(): void {
  const rows: string[] = []
  for (const [, category, titles] of README.matchAll(/^\| ([^|]+) \| ([^|]+) \|$/gm)) {
    if (Object.values(CATEGORIES).includes(category)) {
      for (const name of titles.split(", ")) rows.push(category + "/" + name)
    }
  }
  const expected: string[] = catalog([]).map((asset) => CATEGORIES[asset.category] + "/" + asset.title)
  assert.deepEqual(rows.sort(), expected.sort())
}

/** Ensure every illustrated section has a local image in the repository. */
function overviews(): void {
  const groups: string[] = README.match(/<details[\s\S]*?<\/details>/g) ?? []
  assert.equal(groups.length, GROUPS)
  for (const group of groups) {
    const path: string | undefined = group.match(/!\[[^\]]+\]\(([^)]+)\)/)?.[1]
    assert.ok(path && existsSync(path), path)
  }
}

test("the README lists every design in its library category once", listedTiles)
test("each tile group includes its overview image", overviews)
