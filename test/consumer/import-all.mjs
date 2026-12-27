const expected = {
  '@videocontrol/video-core': ['AudioEngine', 'VideoRecorder', 'VIDEO_FORMATS'],
  '@videocontrol/video-core/audio': ['AudioEngine'],
  '@videocontrol/video-core/recording': ['VideoRecorder'],
  '@videocontrol/video-core/types': ['VIDEO_FORMATS'],
}

const root = await import('@videocontrol/video-core')

for (const [entry, names] of Object.entries(expected)) {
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
