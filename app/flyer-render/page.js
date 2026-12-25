"use client";
// No screen of its own: the Admin app opens this page out of sight and asks it to draw flyers, so new designs reach the app
// without a new version. It sends nothing to the server and shows nothing private.
//   window.aefFlyer.designs()    -> [{ id, kind, year, label, modes ["light", "dark"] or [], sizes, needsPhoto }]
//   window.aefFlyer.render(json) -> Promise of a PNG data address
//   postMessage({ type: 'render', id, json }) from this website -> { type: 'rendered', id, png } or { type: 'rendered', id, error }
// json: { design, mode (one of the design's modes), size (square, portrait, story; left out or "auto": chosen from the words), quote, second, name, day ("2026-04-10"), shift, date (ready-made text, instead of day), ramadanDay, photo (data address), zoom, dx, dy }

import { useEffect } from 'react';
import { DESIGNS, SIZES, designOf } from '@/lib/flyers/designs';
import { flyerBlob, readPhoto } from '@/lib/flyers/render';
import { dateLine, ramadanDay } from '@/lib/flyers/dates';
import { isArabic } from '@/lib/flyers/text';

async function render(input) {
    const j = typeof input === 'string' ? JSON.parse(input) : input;
    if (j.photo && !/^(data:image\/|\/images\/)/.test(j.photo)) throw new Error('The picture must be sent with the request.');
    const data = { ...j, kind: designOf(j.design).kind, date: j.date ?? (j.day ? dateLine(j.day, { shift: j.shift || 0, arabic: isArabic(j.name) }) : ''), ramadanDay: j.ramadanDay || ramadanDay(j.day, j.shift || 0) || 1 };
    const blob = await flyerBlob({ design: j.design, size: j.size || 'auto', data, photo: await readPhoto(j.photo) }, 'image/png');
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('The flyer could not be read.')); r.readAsDataURL(blob); });
}

export default function FlyerRender() {
    useEffect(() => {
        window.aefFlyer = { render, designs: () => DESIGNS.map(({ id, kind, year, label, modes }) => ({ id, kind, year: year || null, label, modes: modes.map((m) => m.id), sizes: Object.keys(SIZES), needsPhoto: false })) };
        const onMessage = (e) => {
            if (e.origin !== window.location.origin || e.data?.type !== 'render') return;
            const { id, json } = e.data;
            const reply = (rest) => e.source?.postMessage({ type: 'rendered', id, ...rest }, e.origin);
            render(json).then((png) => reply({ png }), (err) => reply({ error: err.message }));
        };
        window.addEventListener('message', onMessage);
        return () => { window.removeEventListener('message', onMessage); delete window.aefFlyer; };
    }, []);
    return null;
}
