/** Each package, its entry points, and what they export. */
const VIDEO_CORE = {
  '@videocontrol/video-core': [
    'AudioEngine',
    'VideoRecorder',
    'VIDEO_FORMATS',
    'DEFAULT_VIDEO_FORMAT',
    'FILM_FRAME_RATE',
    'createEventEmitter',
    'errorMessage',
    'formatElapsedTime',
    'get2dContext',
    'toError',
  ],
  '@videocontrol/video-core/audio': ['AudioEngine'],
  '@videocontrol/video-core/recording': ['VideoRecorder'],
  '@videocontrol/video-core/types': [
    'VIDEO_FORMATS',
    'DEFAULT_VIDEO_FORMAT',
    'FILM_FRAME_RATE',
  ],
}

const ANIMATION = {
  '@videocontrol/animation': [
    'assertNotLost',
    'between',
    'checkPicture',
    'choose',
    'coveringPixels',
    'createContext',
    'createLayer',
    'createLoudness',
    'createMeasure',
    'createPaper',
    'createSpeckleDrawer',
    'createTrack',
    'defineAnimation',
    'disc',
    'edgeGlow',
    'filmFrameAt',
    'glowAt',
    'isObject',
    'lastPicture',
    'letterLight',
    'made',
    'mixColors',
    'nearestPicture',
    'parseWordList',
    'pictureCount',
    'projector',
    'resizeLayer',
    'seededRandom',
    'SPACE_WIDTH',
    'stepNumber',
    'stepped',
    'stepsUntil',
    'stepTime',
    'TICKS_PER_PICTURE',
    'TICKS_PER_SECOND',
    'warmPrint',
  ],
}

const RENDER = {
  '@videocontrol/render': [
    'encode',
    'openFrames',
    'openPreview',
    'animationFilePath',
  ],
}

const PROJECT = {
  '@videocontrol/project': ['keptVideo', 'openProject', 'versionsIn'],
}

for (const entries of [VIDEO_CORE, ANIMATION, RENDER, PROJECT]) {
  const root = await import(Object.keys(entries)[0])
  for (const [entry, names] of Object.entries(entries)) {
    const exported = await import(entry)
    const missing = names.filter((name) => exported[name] === undefined)
    if (missing.length > 0) {
      throw new Error(`${entry} does not export ${missing.join(', ')}`)
    }

    // Two copies of a class would break instanceof between the entry points
    const copies = names.filter((name) => exported[name] !== root[name])
    if (copies.length > 0) {
      throw new Error(
        `${entry} has its own copy of ${copies.join(', ')}, not the root's`
      )
    }
  }
}

// The fakes for this repository's own tests are not part of the packages
for (const fakes of [
  '@videocontrol/video-core/test',
  '@videocontrol/animation/fakes',
]) {
  const outcome = await import(fakes).then(
    () => 'it can be imported',
    (error) => error.code
  )
  if (outcome !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') {
    throw new Error(`${fakes} must not be exported: ${outcome}`)
  }
}
