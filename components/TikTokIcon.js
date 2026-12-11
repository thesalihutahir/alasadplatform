// TikTok logo (the icon set in use has no brand marks). Inherits colour and size like other icons.
export default function TikTokIcon({ className = 'w-5 h-5', ...props }) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" focusable="false" {...props}>
            <path d="M19.6 6.7a4.9 4.9 0 0 1-3.8-4.2h-3.4v13.2a2.8 2.8 0 1 1-2-2.7V9.5a6.3 6.3 0 1 0 5.4 6.2V9.2a8.2 8.2 0 0 0 4.8 1.5V7.3a4.9 4.9 0 0 1-1-.6z" />
        </svg>
    );
}
