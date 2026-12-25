"use client";

// Quote flyers: fill in the words, see the flyer, then download it, share it or put it on the website.
// A flyer is saved as a gallery photo in the "Quotes" album, with what was typed kept in `flyer`, so it can be opened and changed later.

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { collection } from 'firebase/firestore';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Download, Globe, Highlighter, ImagePlus, LayoutTemplate, Loader2, MessageSquareQuote, Moon, Move, Share2, User, ZoomIn } from 'lucide-react';
import { db } from '@/lib/firebase';
import { addDoc } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import { uploadFile, checkFile, IMAGE_TYPES } from '@/lib/adminUpload';
import CustomDatePicker from '@/components/CustomDatePicker';
import SocialField, { useSocial, postSocial } from '@/components/admin/SocialPost';
import PublishPanel from '@/components/admin/PublishPanel';
import FlyerCanvas, { usePhoto } from '@/components/admin/FlyerCanvas';
import { Section, TextField, Field, Choices, NotifyField, Switch, useForm, useItems, useSaver, useNotify, usePub, today } from '@/components/admin/editor';
import { DESIGNS, SIZES, designOf } from '@/lib/flyers/designs';
import { flyerBlob } from '@/lib/flyers/render';
import { dateLine, hijriDay, ramadanDay } from '@/lib/flyers/dates';
import { isArabic, plain } from '@/lib/flyers/text';
import { PEOPLE, peopleFrom, sameOrigin, captionFor } from '@/lib/flyers/people';

const ALBUM = 'Quotes';
const BACK = '/admin/flyers';
const START = { kind: 'weekly', design: 'weekly', mode: 'light', quote: '', second: '', name: PEOPLE[0].name, date: '', shift: 0, showDate: true, day: 0, photoUrl: PEOPLE[0].photos[0], zoom: 1, dx: 0, dy: 0 };

/** Wraps the selected words in *stars*, or takes the stars away again. */
function highlight(el, value, onChange) {
    let [a, b] = [el.selectionStart, el.selectionEnd];
    if (a === b) return false;
    while (/\s/.test(value[a] || '') && a < b) a++;
    while (/\s/.test(value[b - 1] || '') && b > a) b--;
    const part = value.slice(a, b);
    if (value[a - 1] === '*' && value[b] === '*') onChange(value.slice(0, a - 1) + part + value.slice(b + 1));
    else if (part.includes('*')) onChange(value.slice(0, a) + part.replaceAll('*', '') + value.slice(b));
    else if (part.trim()) onChange(`${value.slice(0, a)}*${part.replace(/\n+/g, '*\n*')}*${value.slice(b)}`);
    return true;
}

const pill = 'ui-press inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-bold transition-colors disabled:opacity-50';

export default function FlyerForm({ item, onAgain }) {
    const router = useRouter();
    const { showError, showSuccess } = useModal();
    const saver = useSaver({ col: 'gallery_photos', item, back: BACK, noun: 'Flyer', onAgain });
    const [form, set, patch] = useForm(() => ({ ...START, date: item ? '' : today(), ...(item?.flyer || {}), ...(item?.flyer ? { design: designOf(item.flyer.design, item.flyer.kind).id, zoom: Math.max(1, item.flyer.zoom || 1) } : {}) }));
    const [file, setFile] = useState(null);
    const [step, setStep] = useState('make');
    const [size, setSize] = useState(item?.flyer?.size || 'auto'); // auto: square, or portrait when the words need it
    const [drawn, setDrawn] = useState({ fits: true, size: 'square' }); // what the last drawing came out as
    const { fits, size: real } = drawn;
    const [tried, setTried] = useState(false);
    const [busy, setBusy] = useState('');
    const [caption, setCaption] = useState(null);
    const [toSite, setToSite] = useState(true);
    const [pub, setPub] = usePub(item);
    const social = useSocial();
    const [saved] = useItems('gallery_photos');
    const [albums] = useItems('gallery_albums');
    const quoteBox = useRef(null);

    const people = useMemo(() => peopleFrom(saved), [saved]);
    const pictures = people.find((p) => p.name === form.name)?.photos || [];
    const source = file || sameOrigin(form.photoUrl) || null;
    const { photo, error: photoError, loading } = usePhoto(source);

    const ramadan = form.kind === 'ramadan';
    const line = form.date ? dateLine(form.date, { shift: form.shift, arabic: isArabic(form.name) }) : '';
    const auto = ramadanDay(form.date, form.shift);
    const day = form.day || auto || 1;
    const data = { kind: form.kind, mode: form.mode, quote: form.quote, second: form.second, name: form.name, date: form.showDate ? line : '', ramadanDay: day, zoom: form.zoom, dx: form.dx, dy: form.dy };
    const sample = form.quote.trim() ? data : { ...data, quote: 'The words you type appear here.' };
    // Every look of every design of this kind; a kind with one look needs no choice.
    const choices = DESIGNS.filter((d) => d.kind === form.kind).flatMap((d) => (d.modes.length ? d.modes : [{ id: '', label: d.label }]).map((m) => ({ design: d.id, mode: m.id, label: m.label })));
    const chosen = (c) => form.design === c.design && (!c.mode || form.mode === c.mode);
    const design = designOf(form.design, form.kind);
    const words = (key) => (v) => { setSize('auto'); set(key)(v); };
    const text = caption ?? captionFor({ ...form, dateLine: line, ramadan });
    const notify = useNotify({ kind: 'gallery_photos', title: ALBUM, body: plain(form.quote), item, on: false });
    const filename = `AEF-${ramadan ? `ramadan-${day}` : 'quote'}-${form.date || today()}`;

    const setKind = (kind) => patch({ kind, design: DESIGNS.find((d) => d.kind === kind).id, showDate: kind === 'weekly' });
    const choosePerson = (p) => { setFile(null); patch({ name: p.name, photoUrl: p.photos[0] || '', zoom: 1, dx: 0, dy: 0 }); };
    const choosePhoto = (url) => { setFile(null); patch({ photoUrl: url, zoom: 1, dx: 0, dy: 0 }); };
    const upload = (f) => {
        const problem = checkFile(f, { types: IMAGE_TYPES, maxMB: 15 });
        if (problem) { showError({ title: 'Choose another picture', message: problem }); return; }
        setFile(f); patch({ photoUrl: '', zoom: 1, dx: 0, dy: 0 });
    };
    const move = (x, y) => patch((f) => ({ dx: Math.max(-1, Math.min(1, f.dx + x)), dy: Math.max(-1, Math.min(1, f.dy + y)) }));

    const problems = [[!form.quote.trim(), 'quote', 'the quote'], [!form.name.trim(), 'name', 'the name']].filter(([bad]) => bad);
    const next = () => {
        setTried(true);
        if (problems.length) { document.getElementById(problems[0][1])?.focus(); return; }
        if (!fits) { quoteBox.current?.querySelector('textarea')?.focus(); return; }
        setStep('share');
        requestAnimationFrame(() => document.getElementById('admin-main')?.scrollIntoView());
    };

    const make = (which) => flyerBlob({ design: form.design, size: which, data, photo });
    const run = async (name, job) => {
        setBusy(name);
        try { await job(); } catch (e) { if (e?.name !== 'AbortError') showError({ title: 'That did not work', message: e?.message || 'Please try again.' }); } finally { setBusy(''); }
    };
    const download = () => run('download', async () => {
        const url = URL.createObjectURL(await make(real));
        const a = Object.assign(document.createElement('a'), { href: url, download: `${filename}-${real}.jpg` });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
    const share = () => run('share', async () => {
        const f = new File([await make(real)], `${filename}.jpg`, { type: 'image/jpeg' });
        if (!navigator.canShare?.({ files: [f] })) throw new Error('This browser cannot share pictures. Download the flyer instead.');
        await navigator.share({ files: [f], text });
    });
    const copy = () => run('copy', async () => { await navigator.clipboard.writeText(text); showSuccess({ title: 'Copied', message: 'Paste the text under the flyer when you post it.', confirmText: 'Done' }); });

    const picture = async () => new File([await make(real)], `${filename}.jpg`, { type: 'image/jpeg' });
    // The caption is the "Text to go with it" on this page, so the card does not ask for it again.
    const toSocial = (url, id) => postSocial({ ...social, caption: text }, { media: { kind: 'image', url }, title: form.name.trim(), ...(id ? { item: { collection: 'gallery_photos', id } } : {}) });
    const postSocialOnly = () => run('post', async () => {
        const told = await toSocial(await uploadFile(await picture(), 'gallery', { asIs: true }));
        if (!told.startsWith('Posted')) throw new Error(told);
        showSuccess({ title: 'Flyer posted', message: told, confirmText: 'Done' });
    });

    const postToSite = (made = { url: '' }) => saver.save({
        pub, notify, after: (id) => (pub.status === 'Published' ? toSocial(made.url, id) : ''),
        build: async (progress) => {
            const flyerFile = await picture();
            // The speaker's picture is kept too, so it can be chosen again. A removed background must stay see-through, so it is not turned into a JPG.
            const photoUrl = file ? await uploadFile(file, 'gallery', { asIs: !!photo?.cutout && /^image\/(png|webp)$/.test(file.type) }) : form.photoUrl;
            const url = await uploadFile(flyerFile, 'gallery', { asIs: true, onProgress: progress });
            made.url = url;
            let album = albums.find((a) => a.title === ALBUM);
            if (!album) {
                const info = { title: ALBUM, description: 'Words of our scholars.', cover: url, status: 'Active', photoCount: 0 };
                album = { ...info, id: (await addDoc(collection(db, 'gallery_albums'), info)).id };
            }
            const words = plain(form.quote).replace(/\s+/g, ' ').trim();
            return {
                image: url,
                data: { url, name: `${form.name.trim()}: ${words}`.slice(0, 300), alt: words.slice(0, 140), albumId: album.id, albumTitle: album.title, flyer: { ...form, size, ramadanDay: ramadan ? day : 0, photoUrl } },
            };
        },
    });

    const post = () => (toSite ? postToSite() : postSocialOnly());

    const adjust = photo && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#F8F6F2] px-3.5 py-2.5 text-[12px] text-gray-500">
            <ZoomIn className="h-4 w-4 shrink-0 text-[#d17600]" aria-hidden="true" />
            <input type="range" min="1" max="2.5" step="0.01" value={form.zoom} onChange={(e) => patch({ zoom: Number(e.target.value) })} aria-label="Size of the picture" className="h-6 min-w-0 flex-1 accent-[#d17600]" />
            <span className="inline-flex shrink-0 items-center gap-1.5"><Move className="h-3.5 w-3.5" aria-hidden="true" /> Drag to move</span>
        </div>
    );
    const tooLong = !fits && !!form.quote.trim();
    const warning = tooLong ? 'Too long for one flyer. Please shorten the words.' : '';

    const head = (
        <div className="mb-4 flex items-center gap-3 lg:mb-6">
            <button type="button" onClick={() => (step === 'share' ? setStep('make') : router.push(BACK))} aria-label={step === 'share' ? 'Back to the words' : 'Back to the list'}
                className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#432e16] hover:text-[#d17600]"><ArrowLeft className="h-5 w-5" /></button>
            <div className="min-w-0 flex-1">
                <h1 className="truncate font-agency text-[24px] leading-tight text-[#432e16] lg:text-[30px]">{step === 'share' ? 'Your flyer is ready' : item ? 'Edit flyer' : 'New flyer'}</h1>
                <p className="truncate text-[12.5px] text-gray-500">{step === 'share' ? 'Check it, then download or post it' : 'Type the words and the flyer makes itself'}</p>
            </div>
            {step === 'make' && <button type="button" onClick={next} className={`${pill} hidden bg-[#d17600] text-white hover:bg-[#432e16] lg:inline-flex`}>Continue <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>}
        </div>
    );

    if (step === 'share') {
        return (
            <div className="mx-auto max-w-5xl pb-10 font-lato">
                {head}
                <fieldset disabled={saver.busy || !!busy} className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
                    <div className="min-w-0 space-y-3 rounded-[22px] bg-white p-3 md:p-5">
                        <Choices label="" value={real} onChange={setSize} options={Object.entries(SIZES).map(([value, s]) => ({ value, label: s.label }))} />
                        <div className={`mx-auto overflow-hidden rounded-xl shadow-[0_10px_30px_-14px_rgba(67,46,22,.45)] ${real === 'story' ? 'max-w-[320px]' : real === 'portrait' ? 'max-w-[440px]' : 'max-w-[560px]'}`}>
                            <FlyerCanvas design={form.design} size={size} data={data} photo={photo} scale={1} onMove={move} onDrawn={setDrawn} />
                        </div>
                        <p className={`text-center text-[12px] ${tooLong ? 'font-bold text-red-600' : 'text-gray-500'}`} role={tooLong ? 'alert' : undefined}>{tooLong ? `${warning}` : `${SIZES[real].w} × ${SIZES[real].h}, for ${SIZES[real].use}${size === 'auto' && real === 'portrait' ? '. Chosen for you because the words need more room.' : ''}`}</p>
                        {adjust}
                    </div>
                    <div className="min-w-0 space-y-4">
                        <Section title="Download or share" icon={Download}>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button type="button" onClick={download} disabled={tooLong} className={`${pill} bg-[#432e16] text-white hover:bg-[#d17600]`}>{busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" aria-hidden="true" />} Download</button>
                                <button type="button" onClick={share} disabled={tooLong} className={`${pill} bg-[#F8F6F2] text-[#432e16] hover:bg-[#d17600]/10`}>{busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" aria-hidden="true" />} Share</button>
                            </div>
                            <p className="text-[12px] text-gray-500">On a phone, Share opens WhatsApp, Facebook and your other apps with this flyer.</p>
                            <TextField id="caption" label="Text to go with it" rows={8} max={2000} value={text} onChange={setCaption} />
                            <button type="button" onClick={copy} className="inline-flex h-9 items-center gap-1.5 text-[12.5px] font-bold text-[#d17600] hover:text-[#432e16]"><Copy className="h-4 w-4" aria-hidden="true" /> Copy the text</button>
                        </Section>
                        <Section title="Post it" icon={Globe}>
                            <div className="flex items-center gap-3"><span className="min-w-0 flex-1"><span className="block text-[13.5px] font-bold text-[#432e16]">Website and app</span><span className="block text-[12px] text-gray-500">In the gallery, album “{ALBUM}”</span></span><Switch checked={toSite} onChange={setToSite} label="Website and app" /></div>
                        </Section>
                        {toSite && <PublishPanel value={pub} onChange={setPub} />}
                        {toSite && <NotifyField value={notify} status={pub.status} />}
                        <SocialField value={{ ...social, any: false }} kind="image" status={toSite ? pub.status : 'Published'} />
                        <button type="button" onClick={post} disabled={(!toSite && !social.any) || tooLong} className={`${pill} w-full bg-[#d17600] text-white hover:bg-[#432e16]`}>
                            {saver.busy || busy === 'post' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                            {saver.busy || busy === 'post' ? 'Posting' : !toSite ? 'Post now' : pub.status === 'Draft' ? 'Save for later' : pub.status === 'Scheduled' ? 'Schedule' : item ? 'Save changes' : 'Post now'}
                        </button>
                    </div>
                </fieldset>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-6xl pb-32 font-lato lg:pb-10">
            {head}
            <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
                <div className="min-w-0 space-y-4">
                    <Section title="Design" icon={LayoutTemplate}>
                        <Choices label="" value={form.kind} onChange={setKind} options={[{ value: 'weekly', label: 'Weekly quote', icon: MessageSquareQuote }, { value: 'ramadan', label: 'Ramadan', icon: Moon }]} />
                        {choices.length > 1 && <div role="radiogroup" aria-label="Look" className="grid grid-cols-2 gap-2.5 sm:gap-3">
                            {choices.map((d) => (
                                <button key={d.design + d.mode} type="button" role="radio" aria-checked={chosen(d)} onClick={() => patch({ design: d.design, mode: d.mode || form.mode })}
                                    className={`ui-press min-w-0 rounded-2xl p-1.5 text-left transition-colors ${chosen(d) ? 'bg-[#d17600] text-white' : 'bg-[#F8F6F2] text-[#432e16] hover:bg-[#d17600]/10'}`}>
                                    <FlyerCanvas design={d.design} size={size} data={{ ...sample, mode: d.mode }} photo={photo} scale={0.4} className="rounded-[11px]" label={d.label} />
                                    <span className="block truncate px-1 pb-0.5 pt-1.5 text-center text-[12px] font-bold">{d.label}</span>
                                </button>
                            ))}
                        </div>}
                        {ramadan && <p className="text-[12px] text-gray-500">The design for Ramadan {design.year}.</p>}
                    </Section>

                    <Section title="The words" icon={MessageSquareQuote}>
                        <div ref={quoteBox}>
                            <TextField id="quote" label="Quote" required rows={5} max={900} value={form.quote} onChange={words('quote')} placeholder="Type or paste the quote in Hausa, English or Arabic" warning={warning} error={tried && !form.quote.trim() ? 'Please type the quote.' : ''} />
                            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!highlight(document.getElementById('quote'), form.quote, words('quote'))) showError({ title: 'Select the words first', message: 'Select the words to stand out, then press Highlight.' }); }}
                                className="mt-2 inline-flex h-9 items-center gap-1.5 text-[12.5px] font-bold text-[#d17600] hover:text-[#432e16]"><Highlighter className="h-4 w-4" aria-hidden="true" /> Highlight the selected words</button>
                        </div>
                        <TextField id="second" label="Translation" note="(optional)" rows={3} max={900} value={form.second} onChange={words('second')} placeholder="The same words in a second language" />
                    </Section>

                    <Section title="Who said it" icon={User}>
                        <div className="-mb-1 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                            {people.map((p) => (
                                <button key={p.name} type="button" onClick={() => choosePerson(p)} aria-pressed={form.name === p.name}
                                    className={`ui-press inline-flex h-11 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-4 text-[12.5px] font-bold ${form.name === p.name ? 'bg-[#432e16] text-white' : 'bg-[#F8F6F2] text-[#432e16]'}`}>
                                    <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#d17600] text-white">{p.photos[0] ? <Image src={p.photos[0]} alt="" fill sizes="40px" className="object-cover object-top" /> : p.name.charAt(0)}</span>{p.name}
                                </button>
                            ))}
                            <button type="button" onClick={() => { setFile(null); patch({ name: '', photoUrl: '' }); document.getElementById('name')?.focus(); }} className="ui-press h-11 shrink-0 rounded-full bg-[#F8F6F2] px-4 text-[12.5px] font-bold text-[#d17600]">Someone else</button>
                        </div>
                        <TextField id="name" label="Name" required max={120} value={form.name} onChange={set('name')} placeholder="Title and full name" error={tried && !form.name.trim() ? 'Please type the name.' : ''} />
                        <Field label="Picture" note="(optional)" error={photoError} hint="Any ordinary photo works. The background can stay.">
                            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                                <label className="ui-press flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#e6dccf] text-[11.5px] font-bold text-[#d17600] focus-within:border-[#d17600] hover:border-[#d17600]/60">
                                    <ImagePlus className="h-5 w-5" aria-hidden="true" />Add
                                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
                                </label>
                                <button type="button" onClick={() => choosePhoto('')} aria-pressed={!file && !form.photoUrl} className={`aspect-square rounded-2xl text-[11.5px] font-bold ${!file && !form.photoUrl ? 'bg-[#432e16] text-white' : 'bg-[#F8F6F2] text-gray-500'}`}>None</button>
                                {file && photo && <Tile src={photo.img.src} on own />}
                                {pictures.map((url, i) => <Tile key={url} src={url} on={!file && form.photoUrl === url} onClick={() => choosePhoto(url)} label={`Picture ${i + 1}`} />)}
                            </div>
                        </Field>
                    </Section>

                    <Section title="Date" icon={CalendarDays}>
                        <Field label="When it was said, or when it will be posted" note="(optional)"><CustomDatePicker value={form.date} onChange={set('date')} /></Field>
                        {form.date && <Choices label="Hijri date" value={form.shift} onChange={set('shift')} hint="Move it by a day if the moon was sighted earlier or later here."
                            options={[-1, 0, 1].map((n) => ({ value: n, label: hijriDay(form.date, n) }))} />}
                        {ramadan && (
                            <Field label="Day of Ramadan" hint={form.date && !auto ? `This date is not in Ramadan (it is ${hijriDay(form.date, form.shift)}). Choose the day here.` : 'Taken from the date. The moon on the flyer follows it.'}>
                                <select id="day" value={day} onChange={(e) => patch({ day: Number(e.target.value) === auto ? 0 : Number(e.target.value) })} className="h-12 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-[14px] text-[#432e16] outline-none focus:border-[#d17600]">
                                    {Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}</option>)}
                                </select>
                            </Field>
                        )}
                        <div className="flex items-center justify-between gap-3"><span className="text-[13px] font-bold text-[#432e16]">Show the date on the flyer</span><Switch checked={form.showDate} onChange={set('showDate')} label="Show the date on the flyer" /></div>
                    </Section>
                </div>

                <aside className="hidden min-w-0 space-y-3 rounded-[22px] bg-white p-4 lg:sticky lg:top-4 lg:block">
                    <div className={`overflow-hidden rounded-xl shadow-[0_10px_30px_-14px_rgba(67,46,22,.45)] ${loading ? 'opacity-70' : ''}`}>
                        <FlyerCanvas design={form.design} size={size} data={sample} photo={photo} scale={0.8} onMove={move} onDrawn={setDrawn} />
                    </div>
                    {adjust}
                </aside>
            </div>
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 rounded-t-[22px] bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(67,46,22,.25)] lg:hidden">
                <span className="block w-12 shrink-0 overflow-hidden rounded-lg"><FlyerCanvas design={form.design} size={size} data={sample} photo={photo} scale={0.2} /></span>
                <button type="button" onClick={next} className={`${pill} flex-1 bg-[#d17600] text-white`}>See the flyer <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
            </div>
        </div>
    );
}

function Tile({ src, on, onClick, label = 'Your picture', own }) {
    return (
        <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} className={`relative aspect-square overflow-hidden rounded-2xl bg-[#F8F6F2] ring-offset-2 ${on ? 'ring-2 ring-[#d17600]' : ''}`}>
            <Image src={src} alt="" fill sizes="90px" unoptimized={own} className="object-cover object-top" />
        </button>
    );
}
