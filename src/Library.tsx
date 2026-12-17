import { useMemo, useRef, useState, type ChangeEvent, type ReactElement } from "react"
import { Check, ChevronDown, Import, Search, Star, X } from "lucide-react"
import { matchesAsset } from "./assetSearch"
import { IconButton, Menu, Preview } from "./controls"
import { IS_PAGES } from "./deployment"
import { useEditor, type Editor } from "./editor"
import { importAsset } from "./media"
import { catalog, CATEGORIES } from "./project"
import type { Asset, ImportedAsset } from "./types"

const FEATURED: string[] = [
  "forklift",
  "robot-arm",
  "tube-straight",
  "tube-arrow",
  "overlay-wifi",
  "overlay-send",
  "terrain-grass",
  "tree-oak",
  "lkw-curtainsider",
  "dock-open",
  "amr-pallet",
  "robot-cobot",
  "path-straight",
  "park-bench",
  "delivery-van",
  "steel-stairs",
  "belt-straight-x",
  "belt-corner",
  "pipe-straight",
  "road-straight",
  "guard-booth",
  "computer-desk",
  "cnc-mill",
  "rack-loaded",
  "pallet-cartons",
  "storage-tank",
  "floor-plain",
  "safety-fence",
  "robot-cell",
  "roller-straight-x",
]
// Retain the original key for local installations.
const FAVORITES: string = "isoforge-favorites"

/** Put representative kit pieces first and leave remaining items in manifest order. */
function priority(asset: Asset): number {
  const index: number = FEATURED.indexOf(asset.id)
  return index < 0 ? FEATURED.length : index
}

/** Restore user stars without preventing editing when web storage is unavailable. */
function readFavorites(): string[] {
  if (IS_PAGES) return []
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(FAVORITES) ?? "[]")
    return Array.isArray(ids) ? ids.filter((item) => typeof item === "string") : []
  } catch (error) {
    console.warn("Could not restore favorites", error)
    return []
  }
}

interface CardProps {
  asset: Asset
  favorite: boolean
  toggle: () => void
}

/** Offer the exact supplied view with a separate favorite action. */
function Card({ asset, favorite, toggle }: CardProps): ReactElement {
  const { choose, brush, angle, selected, placing, tubeColor }: Editor = useEditor()
  const active: boolean = asset.id === (placing ? brush.id : selected?.assetId)
  const rotation: number = active ? (placing ? angle : (selected?.rotation ?? 0)) : 0
  return (
    <div className={"asset" + (active ? " chosen" : "")}>
      <button aria-pressed={active} aria-label={asset.title} title={asset.title} onClick={() => choose(asset.id)}>
        <Preview
          id={asset.id}
          rotation={rotation}
          tubeColor={asset.category === "tubes" ? (active && !placing ? selected?.tubeColor : tubeColor) : undefined}
        />
        <span>{asset.title}</span>
      </button>
      <IconButton
        className="star"
        label={(favorite ? "Unstar " : "Star ") + asset.title}
        icon={Star}
        active={favorite}
        action={toggle}
      />
    </div>
  )
}

/** Filter the gallery by the manifest's groups or imported tiles. */
function Categories({ category, choose }: { category: string; choose: (id: string) => void }): ReactElement {
  return (
    <Menu
      className="categories"
      label="Filter categories"
      trigger={
        <>
          {CATEGORIES[category]}
          <ChevronDown />
        </>
      }
    >
      {Object.entries(CATEGORIES).map(([id, title]) => (
        <button key={id} onClick={() => choose(id)}>
          {title}
          {category === id && <Check />}
        </button>
      ))}
    </Menu>
  )
}

/** Keep all image decoding ahead of the history commit for multi-file imports. */
async function loadFiles(editor: Editor, files: File[]): Promise<void> {
  const imported: ImportedAsset[] = await Promise.all(files.map(importAsset))
  await editor.media.load(catalog(imported))
  const imports: ImportedAsset[] = [...editor.project.imports, ...imported]
  editor.commit({ ...editor.project, imports })
  editor.choose(imported[0].id)
}

/** Search, preview and import assets for the active drawing tool. */
export function Library(): ReactElement {
  const editor: Editor = useEditor()
  const input = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState<string>("")
  const [category, setCategory] = useState<string>("all")
  const [favorites, setFavorites] = useState<string[]>(readFavorites)
  const [starred, setStarred] = useState<boolean>(false)
  const sorted: Asset[] = useMemo(() => [...editor.assets].sort((a, b) => priority(a) - priority(b)), [editor.assets])
  const visible: Asset[] = sorted.filter(
    (asset) =>
      (category === "all" || asset.category === category) &&
      (!starred || favorites.includes(asset.id)) &&
      matchesAsset(asset, search),
  )

  /** Keep stars even when opening a different project. */
  function toggle(id: string): void {
    const next: string[] = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id]
    setFavorites(next)
    if (IS_PAGES) return
    try {
      localStorage.setItem(FAVORITES, JSON.stringify(next))
    } catch (error) {
      console.warn(error)
      editor.notify("Favorites are only available for this session.")
    }
  }

  /** Select the first imported image and reveal its library category. */
  async function importFiles(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files: File[] = Array.from(event.target.files ?? [])
    event.target.value = ""
    if (!files.length) return
    editor.setDialog("importing")
    try {
      await loadFiles(editor, files)
      setSearch("")
      setCategory("imports")
      setStarred(false)
    } catch (error) {
      editor.notify(error instanceof Error ? error.message : "Could not import the selected files.")
    } finally {
      editor.setDialog(null)
    }
  }

  return (
    <aside className={"library sidebar" + (editor.panel === "library" ? " open" : "")} aria-label="Asset library">
      <div className="library-head">
        <div className="heading">
          <h2>Asset library</h2>
          <span className="count">{visible.length}</span>
          <IconButton className="mobile push" label="Close library" icon={X} action={() => editor.setPanel(null)} />
        </div>
        <label className="search field">
          <Search />
          <input
            id="search"
            type="text"
            placeholder="Search assets"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              gallery.current?.scrollTo(0, 0)
            }}
          />
          {search ? <IconButton label="Clear search" icon={X} action={() => setSearch("")} /> : <kbd>/</kbd>}
        </label>
        <div className="filters">
          <Categories
            category={category}
            choose={(id) => {
              setCategory(id)
              gallery.current?.scrollTo(0, 0)
            }}
          />
          <IconButton
            className="favorites"
            icon={Star}
            label="Favorites"
            active={starred}
            action={() => setStarred(!starred)}
          />
        </div>
      </div>
      <div ref={gallery} className="gallery">
        {visible.map((asset) => (
          <Card key={asset.id} asset={asset} favorite={favorites.includes(asset.id)} toggle={() => toggle(asset.id)} />
        ))}
        {!visible.length && <div className="empty">{starred ? "No favorites here" : "No matching assets"}</div>}
      </div>
      <div className="library-footer">
        <button className="outlined" onClick={() => input.current?.click()}>
          <Import />
          Import tiles
        </button>
        <input
          ref={input}
          hidden
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={importFiles}
        />
      </div>
    </aside>
  )
}
