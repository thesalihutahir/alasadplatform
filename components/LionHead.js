import { lionPaths } from '@/components/logo-reveal';

// The lion's mane reaches far to the left and its face sits on the right, so centring its edges looks wrong.
// In a circle it moves left by this share of its height, back to where the original drawing has it. The apps do the same.
export const LION_SHIFT = 0.089;
const HEIGHT = 8617; // the lion itself, in the units of the drawing

// The lionhead on its own (no Arabic text), drawn in the current text colour. centred: for circles and loaders.
export default function LionHead({ className = '', title, centred = false }) {
    return (
        <svg
            viewBox={`${1300 + (centred ? Math.round(LION_SHIFT * HEIGHT) : 0)} 620 5890 8760`}
            overflow="visible"
            className={className}
            fill="currentColor"
            role={title ? 'img' : undefined}
            aria-label={title}
            aria-hidden={title ? undefined : true}
        >
            {lionPaths.map((d, i) => <path key={i} d={d} />)}
        </svg>
    );
}
