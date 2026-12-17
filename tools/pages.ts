import { copyFile, cp } from "node:fs/promises"
import { basename, join } from "node:path"
import { build } from "vite"

const OUTPUT: string = "dist-pages"
const KIT_IMAGES: string = "isometric-factory-kit/png"
const LICENSE: string = "LICENSE"
const PREVIEW: string = "editor.png"

/** Package the editor and the artwork normally served separately by Python. */
async function buildPages(): Promise<void> {
  await build({ mode: "pages", base: "./", build: { outDir: OUTPUT } })
  await cp(KIT_IMAGES, join(OUTPUT, KIT_IMAGES), {
    recursive: true,
    filter: (source: string): boolean => !basename(source).startsWith("."),
  })
  await copyFile(LICENSE, join(OUTPUT, LICENSE))
  await copyFile(join("docs", PREVIEW), join(OUTPUT, PREVIEW))
}

await buildPages()
