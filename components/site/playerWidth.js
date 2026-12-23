/** On computers the video player leaves room for its controls. What stands above it uses the same width. */
const WIDE = 'md:max-w-[max(34rem,calc((100dvh-30rem)*1.777))]';
const WIDEST = 16 / 9;

/** A video's own shape (width / height), between a tall phone video and a wide one. Wide when the size is not known. */
export const videoShape = (size) => (size?.width > 0 && size?.height > 0 ? Math.min(WIDEST, Math.max(9 / 16, size.width / size.height)) : WIDEST);

/**
 * How wide the player may be for that shape. Tall and square videos get a narrower player, so the picture fills it
 * and the buttons under it stay on the screen. compact: the small player in the admin fills its place otherwise.
 */
export const playerWidth = (shape, compact) => (shape < 1.2
    ? { className: '', style: { maxWidth: `max(20rem, calc(68svh * ${shape.toFixed(4)}))` } }
    : { className: compact ? '' : WIDE, style: undefined });
