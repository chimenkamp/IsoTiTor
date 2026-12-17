export const APP_NAME: string = "Isometric Tiles"
// Node also imports the catalog in tests and has no Vite environment.
export const IS_PAGES: boolean = import.meta.env?.MODE === "pages"
export const ASSET_ROOT: string = import.meta.env?.BASE_URL ?? "/"
