/** What the page of the preview and its server say to each other. */

/** The server tells here, as long as the page is open, what has changed. */
export const CHANGES_ROUTE = '/preview/changes'
/** The page posts the files of the scene here, at each load. */
export const FILES_ROUTE = '/preview/files'
/** The page posts an error here, to learn what the server knows about it. */
export const ERROR_ROUTE = '/preview/error'

/** Sent at first and at each change. */
export interface Change {
  /** The scene's folder and file, to name the page by. */
  name: string
  /** How many changes there were so far. */
  count: number
  /** How many problems Vite had so far. A page asks only for later ones. */
  problems: number
  /** Whether the scene uses what has changed, as far as the server knows. */
  used: boolean
}

/** An error as the browser gives it. */
export interface ThrownError {
  message: string
  stack: string
  /** How many problems Vite had before the page loaded the scene. */
  problemsBefore: number
}

/** An error as the page shows it. */
export interface ErrorInfo {
  /** With what Vite could not load. */
  message: string
  /** Where in the scene's own code the error was, such as "scene.ts:12:5". */
  place?: string
}
