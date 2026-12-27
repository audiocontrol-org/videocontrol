/**
 * The film effects of the scope app, as if a projector showed the picture:
 * gate weave, grain, scratches, dust, light leaks, vignette, flicker and color
 * fade.
 */
import { createLayer, resizeLayer } from '../../canvas/layer'
import { seededRandom } from '../../random'
import { ontoArea, wholePixels } from '../area'
import { checkMoment, type Effect } from '../effect'
import { calculateWeave, getFilmGrade } from './motion'
import { createOverlay } from './overlay'
import {
  checkSettings,
  DEFAULT_SETTINGS,
  type ProjectorSettings,
} from './settings'
import { STREAM } from './streams'

export const projector: Effect<ProjectorSettings> = {
  name: 'projector',
  defaults: DEFAULT_SETTINGS,
  create(seed) {
    // All canvases are created here, so that a missing context is found at once
    const film = createLayer()
    const drawOverlay = createOverlay(seed)

    return (target, picture, area, moment, settings) => {
      checkMoment(moment)
      checkSettings(settings)
      const { width, height } = picture
      const milliseconds = moment.time * 1000
      resizeLayer(film, width, height)

      const { ctx } = film
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)

      // Gate weave moves the whole picture
      const weave = calculateWeave(milliseconds, settings.weave, area.height)
      ctx.save()
      ctx.translate(weave.x, weave.y)
      ctx.drawImage(picture, 0, 0)
      ctx.translate(area.x, area.y)
      drawOverlay(ctx, area, moment, settings)
      ctx.restore()

      // Flicker and color fade leave black as it is, so they need only the part
      // of the picture that is not black. Filters are slow.
      const margin =
        Math.ceil(Math.max(Math.abs(weave.x), Math.abs(weave.y))) + 1
      const lit = wholePixels(
        {
          x: area.x - margin,
          y: area.y - margin,
          width: area.width + 2 * margin,
          height: area.height + 2 * margin,
        },
        picture
      )
      const flicker = seededRandom(seed, STREAM.flicker, moment.frame)
      // Without the clip, the filter would still work on the whole canvas
      ontoArea(target, picture, lit, () => {
        const { x, y, width: w, height: h } = lit
        target.filter = getFilmGrade(milliseconds, settings, flicker)
        target.drawImage(film.canvas, x, y, w, h, x, y, w, h)
      })
    }
  },
}
