/** What lies above the videos of a place, wherever it is: the way to each. */
import { HEADERS, sendNamed, type Files } from '@/answers'
import { PAGE_TYPES } from '@/types'
import { VIDEOS, type Here } from '@/videosHere'

export const leadTo = (path: string): Response =>
  new Response(null, { status: 302, headers: { ...HEADERS, Location: path } })

/** The same request to a video as if it were alone. */
export const inVideo = (request: Request, rest: string): Request => {
  const { origin, search } = new URL(request.url)
  return new Request(`${origin}${rest}${search}`, request)
}

/** A page of the door, which is what lies above the videos. */
export const doorPage = async (
  door: Files,
  name: string,
  request: Request,
  status = 200
): Promise<Response> =>
  sendNamed(name, await door(name), PAGE_TYPES, request, status)

/** Whether something asks for the first page or the list, and not more. */
export const isAbove = ({ method }: Request, pathname: string): boolean =>
  (method === 'GET' || method === 'HEAD') &&
  (pathname === '/' || pathname === VIDEOS)

/** Lists the videos, or leads to the only one. There has to be one. */
export async function answerAbove(
  request: Request,
  here: Here,
  door: Files
): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === VIDEOS) return Response.json(here, { headers: HEADERS })
  return here.videos.length === 1
    ? leadTo(`/${here.videos[0].name}/`)
    : doorPage(door, 'videos.html', request)
}
