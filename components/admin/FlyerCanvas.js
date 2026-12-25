"use client";

import { useEffect, useRef, useState } from 'react';
import { drawFlyer, loadFonts, readPhoto, SIZES } from '@/lib/flyers/render';

/** The opened picture for a File or an address: { photo, error }. */
export function usePhoto(source) {
    const [state, setState] = useState({ photo: null, error: '', source: null });
    useEffect(() => {
        let alive = true;
        Promise.resolve(source).then(readPhoto).then((photo) => alive && setState({ photo, error: '', source }), (e) => alive && setState({ photo: null, error: e.message, source }));
        return () => { alive = false; };
    }, [source]);
    return { ...state, loading: state.source !== source };
}

/** The flyer itself, drawn live. onMove(dx, dy) makes the picture draggable. onDrawn({ fits, size }) says whether the words fit and which size "auto" became. */
export default function FlyerCanvas({ design, size = 'auto', data, photo, scale = 0.5, className = '', label, onMove, onDrawn }) {
    const ref = useRef(null);
    const from = useRef(null);
    const key = JSON.stringify(data);
    useEffect(() => {
        let alive = true;
        let frame;
        loadFonts().then(() => {
            if (!alive) return;
            frame = requestAnimationFrame(() => { if (!ref.current) return; const { fits, size: became } = drawFlyer(ref.current, { design, size, data, photo, scale }); onDrawn?.((was) => (was.fits === fits && was.size === became ? was : { fits, size: became })); });
        }).catch(() => {});
        return () => { alive = false; cancelAnimationFrame(frame); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [design, size, key, photo, scale]);
    const move = (e) => {
        if (!from.current) return;
        const w = ref.current.clientWidth;
        onMove((e.clientX - from.current.x) / (w * 0.6), (e.clientY - from.current.y) / (w * 0.8));
        from.current = { x: e.clientX, y: e.clientY };
    };
    const first = SIZES[size] || SIZES.square;
    return (
        <canvas ref={ref} role="img" aria-label={label || 'Flyer preview'} width={first.w * scale} height={first.h * scale}
            className={`block h-auto w-full ${onMove && photo ? 'cursor-grab touch-none active:cursor-grabbing' : ''} ${className}`}
            {...(onMove && photo ? {
                onPointerDown: (e) => { from.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); },
                onPointerMove: move, onPointerUp: () => { from.current = null; }, onPointerCancel: () => { from.current = null; },
            } : {})} />
    );
}
