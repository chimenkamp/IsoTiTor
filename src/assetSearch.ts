import type { Asset } from "./types"

const OUTDOORS: string = "outside outdoors nature"
const GROUP_TERMS: Record<string, string> = {
  terrain: OUTDOORS + " terrain ground floor",
  trees: OUTDOORS + " trees forest baum bäume",
  garden: OUTDOORS + " garden landscaping garten",
  paths: OUTDOORS + " paths footpath trail weg",
  park: OUTDOORS + " park furniture",
  freight: "lkw lkws warehouse",
  mobile: "logistics logistic robots logistikroboter",
  iot: "iot network sensors smart warehouse",
  overlays: "iot overlays markers",
  cartons: "cartons boxes packaging storage",
  robots: "industrial robots industrieroboter",
}

const SEARCH_TERMS: Record<string, string> = {
  "overlay-wifi": "wifi wireless signals wlan",
  "overlay-send": "sending data upload transmit outgoing",
  "overlay-receive": "receiving data download incoming",
  "overlay-radio": "signals wireless broadcast rfid",
  "overlay-temperature": "sensors thermometer heat",
  "overlay-proximity": "sensors detection motion presence",
  "overlay-cloud": "data upload internet",
  "overlay-network": "connected devices nodes",
  "overlay-pulse": "data monitoring signals heartbeat",
  "overlay-alert": "sensors warning alarm fault",
  "terrain-grass": "lawn turf rasen wiese",
  "terrain-meadow": "grass flowers wiese",
  "terrain-earth": "dirt soil mud",
  "terrain-gravel": "pebbles stones",
  "terrain-water": "lake river wasser",
  "tree-pine": "evergreen conifer fir",
  "tree-cypress": "evergreen conifer",
  "garden-shrubs": "bushes",
  "garden-flowers": "flowers planter",
  "garden-rocks": "rocks stones",
  "garden-reeds": "reeds pond",
  "garden-lilies": "lily pads pond",
  "park-lantern": "lamp light",
  "park-fountain": "water",
  "server-rack": "servers cabinet blades",
  "lkw-curtainsider": "truck curtain trailer semi sattelzug",
  "lkw-reefer": "refrigerated cooler kühlwagen",
  "lkw-flatbed": "crate pallet pritsche",
  "lkw-container": "shipping trailer semi sattelzug",
  "lkw-stand": "parking stellplatz",
  "lkw-guides": "parking rail einfahrschiene",
  "dock-open": "lkw bay loading bay laderampe verladerampe tor wall",
  "dock-closed": "lkw bay loading bay laderampe verladerampe tor wall",
  "delivery-bay": "parcel packages anlieferung lieferrampe wall",
  "drive-in-bay": "door gate tor einfahrt wall",
  "agv-cart": "agv",
  "rack-empty": "empty rack",
}

/** Match title fragments and common search terms without changing project identifiers. */
export function matchesAsset(asset: Asset, search: string): boolean {
  const query: string = search.trim().toLowerCase()
  const title: string = asset.title.toLowerCase()
  if (title.includes(query)) return true
  if (asset.category === "imports") return false
  const group: string | undefined = GROUP_TERMS[asset.category]
  const terms: string = SEARCH_TERMS[asset.id] ?? ""
  if (!group) return terms.includes(query)
  const words: string = [title, group, terms].join(" ")
  return query
    .replace(/\bbays\b/g, "bay")
    .split(/\s+/)
    .every((word) => words.includes(word))
}
