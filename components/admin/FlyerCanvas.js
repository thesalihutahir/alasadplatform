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

/** The flyer itself, drawn live. onMove(dx, dy) makes the picture draggable. onFit(true|false) says whether the words fit. */
export default function FlyerCanvas({ design, size = 'square', data, photo, scale = 0.5, className = '', label, onMove, onFit }) {
    const ref = useRef(null);
    const from = useRef(null);
    const key = JSON.stringify(data);
    useEffect(() => {
        let alive = true;
        let frame;
        loadFonts().then(() => {
            if (!alive) return;
            frame = requestAnimationFrame(() => { if (!ref.current) return; const { fits } = drawFlyer(ref.current, { design, size, data, photo, scale }); onFit?.(fits); });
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
    return (
        <canvas ref={ref} role="img" aria-label={label || 'Flyer preview'} width={SIZES[size].w * scale} height={SIZES[size].h * scale}
            className={`block h-auto w-full ${onMove && photo ? 'cursor-grab touch-none active:cursor-grabbing' : ''} ${className}`}
            {...(onMove && photo ? {
                onPointerDown: (e) => { from.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); },
                onPointerMove: move, onPointerUp: () => { from.current = null; }, onPointerCancel: () => { from.current = null; },
            } : {})} />
    );
}
