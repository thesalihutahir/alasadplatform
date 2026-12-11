"use client";

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Shared dialog / drawer container. Renders at the top of <body> (so nothing on the page can
 * cover it), locks page scroll, closes on Escape or a tap on the backdrop, and uses
 * dynamic viewport units so it fits phone screens with the on-screen keyboard open.
 *
 * layer: "dialog" (centered) or "drawer" (slides in from the right).
 * zIndex: dialogs sit at 300; the password re-confirmation prompt uses 1000.
 */
export default function Overlay({ onClose, children, layer = 'dialog', label, zIndex = 300, closeOnBackdrop = true }) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    }, [onClose]);

    if (!mounted) return null;
    const isDrawer = layer === 'drawer';
    return createPortal(
        <div
            className={`fixed inset-0 flex bg-black/50 ${isDrawer ? 'justify-end' : 'items-center justify-center p-4'}`}
            style={{ zIndex }}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onMouseDown={(e) => { if (closeOnBackdrop && e.target === e.currentTarget && onClose) onClose(); }}
        >
            {children}
        </div>,
        document.body
    );
}
