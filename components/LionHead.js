import { lionPaths } from '@/components/logo-reveal';

// The lionhead on its own (no Arabic text), drawn in the current text colour.
export default function LionHead({ className = '', title }) {
    return (
        <svg
            viewBox="1300 620 5890 8760"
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
