// Keep the central 76% of the artwork visible on portrait displays.
export function getLaunchLayout(width: number, height: number, ratio: number) {
  const viewportRatio = width / Math.max(1, height);
  const visibleWidth = Math.min(1, viewportRatio / ratio);
  const visibleHeight = Math.min(1, ratio / viewportRatio);
  return {
    useArtwork:
      width > 0 && height > 0 && visibleWidth >= 0.76 && visibleHeight >= 0.76,
  };
}
