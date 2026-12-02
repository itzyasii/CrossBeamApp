// Only explicit UI interaction should reset inactivity timers, not renders or discovery events.
const listeners = new Set<() => void>();

export function reportTvActivity() {
  listeners.forEach((listener) => listener());
}

export function subscribeTvActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
