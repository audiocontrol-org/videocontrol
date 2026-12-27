type Listener<Data> = (data: Data) => void

export interface EventEmitter<Events> {
  /** Returns a function that unsubscribes the listener. */
  on<K extends keyof Events>(
    event: K,
    listener: Listener<Events[K]>
  ): () => void
  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void
  emit<K extends keyof Events>(event: K, data: Events[K]): void
  /** Removes every listener. */
  clear(): void
}

/** Creates an emitter for the events that a map names, with their data. */
export function createEventEmitter<Events>(): EventEmitter<Events> {
  type Listeners = { [K in keyof Events]?: Set<Listener<Events[K]>> }
  // Without a prototype, so that an event may be called 'constructor'
  const createListeners = (): Listeners => Object.create(null)
  let listeners = createListeners()

  const off: EventEmitter<Events>['off'] = (event, listener) => {
    listeners[event]?.delete(listener)
  }

  return {
    on(event, listener) {
      const registered = listeners[event] ?? new Set()
      registered.add(listener)
      listeners[event] = registered
      return () => off(event, listener)
    },
    off,
    emit(event, data) {
      listeners[event]?.forEach((listener) => listener(data))
    },
    clear() {
      listeners = createListeners()
    },
  }
}
