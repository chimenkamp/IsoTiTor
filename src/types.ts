export interface Point {
  x: number
  y: number
}

export interface Rect extends Point {
  width: number
  height: number
}

export type TubeColor = "blue" | "teal" | "green" | "yellow" | "orange" | "red" | "pink" | "purple"

export interface Tile extends Point {
  id: string
  assetId: string
  rotation: number
  tubeColor?: TubeColor
}

export interface Layer {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number
  tiles: Tile[]
}

export interface ImportedAsset {
  id: string
  title: string
  dataUrl: string
}

export interface Project {
  name: string
  tileSize: number
  layers: Layer[]
  imports: ImportedAsset[]
}

export interface Asset {
  id: string
  title: string
  category: string
  orientations: { degrees: number; png: string }[]
}
