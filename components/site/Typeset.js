'use client';

import { useEffect, useRef } from 'react';

/*
 * Typeset: wrapper for long write-ups.
 * - English / Hausa: justified, hyphenated (CSS .typeset), last line starts left.
 * - Arabic: justified from the right, and the gaps are filled with kashida (tatweel, U+0640)
 *   inside words before the browser widens the spaces. Browsers do not yet do kashida
 *   justification themselves, so this runs after layout and again on resize.
 */

const TATWEEL = '\u0640';
const ARABIC_LETTER = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FC]/;
const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
// Letters that never join to the following letter: kashida cannot come after them.
const RIGHT_JOINING = new Set('\u0621\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0671\u0672\u0673\u0675\u0676\u0677\u0688\u0689\u068A\u068B\u068C\u068D\u068E\u068F\u0690\u0691\u0692\u0693\u0694\u0695\u0696\u0697\u0698\u0699\u06C0\u06C3\u06C4\u06C5\u06C6\u06C7\u06C8\u06C9\u06CA\u06CB\u06CD\u06CF\u06D2\u06D3'.split(''));
const ALEFS = new Set('\u0622\u0623\u0625\u0627\u0671'.split(''));

// Best place for a kashida in a word: the last join, but not inside lam-alef or right after the first letter
function kashidaSlot(word) {
    const bare = word.replace(/[\u0610-\u061A\u064B-\u065F\u0670]/g, '');
    if (bare.includes('\u0644\u0644\u0647')) return -1; // never stretch the name of Allah
    if ((bare.match(/[\u0621-\u064A]/g) || []).length < 3) return -1; // short words stay as they are
    let best = -1;
    let prev = null; // index of previous base letter
    for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        if (MARK.test(ch)) continue;
        if (ch === TATWEEL) return -1; // author already elongated this word
        if (!ARABIC_LETTER.test(ch)) { prev = null; continue; }
        if (prev !== null) {
            const p = word[prev];
            const joins = !RIGHT_JOINING.has(p);
            const lamAlef = p === '\u0644' && ALEFS.has(ch);
            if (joins && !lamAlef) best = i; // insert before index i (after any marks of the previous letter)
        }
        prev = i;
    }
    return best;
}

function textNodes(root) {
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement && n.parentElement.closest('code, pre, a[href^="http"] code') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
}

function justifyBlock(block, originals, tatweelWidth) {
    const nodes = textNodes(block);
    if (!nodes.length) return;
    const width = block.clientWidth - parseFloat(getComputedStyle(block).paddingLeft) - parseFloat(getComputedStyle(block).paddingRight);
    const words = [];
    const range = document.createRange();
    for (const node of nodes) {
        if (!originals.has(node)) originals.set(node, node.nodeValue);
        const text = node.nodeValue;
        const re = /\S+/g;
        let m;
        while ((m = re.exec(text))) {
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            const rects = range.getClientRects();
            if (rects.length !== 1) continue; // skip words split across lines
            const r = rects[0];
            const endsPara = /^[ \t]*\n/.test(text.slice(m.index + m[0].length));
            words.push({ node, start: m.index, word: m[0], endsPara, top: Math.round(r.top), left: r.left, right: r.right });
        }
    }
    if (words.length < 2) return;
    // Group into lines
    const lines = [];
    for (const w of words) {
        const line = lines.find((l) => Math.abs(l.top - w.top) < 4);
        if (line) line.words.push(w); else lines.push({ top: w.top, words: [w] });
    }
    lines.sort((a, b) => a.top - b.top);
    lines.pop(); // the last line is never justified
    const inserts = new Map(); // node -> [{at, count}]
    for (const line of lines) {
        if (line.words.length < 2 || line.words[line.words.length - 1].endsPara) continue;
        const used = Math.max(...line.words.map((w) => w.right)) - Math.min(...line.words.map((w) => w.left));
        const slack = width - used;
        if (slack < tatweelWidth * 1.5) continue;
        // Fill at most 70% of the gap with kashida; the browser spreads the rest over the spaces
        let budget = Math.floor((slack * 0.7) / tatweelWidth);
        const slots = line.words
            .map((w) => ({ w, at: kashidaSlot(w.word) }))
            .filter((s) => s.at > 0)
            .sort((a, b) => b.w.word.length - a.w.word.length);
        if (!slots.length) continue;
        budget = Math.min(budget, slots.length * 3); // never more than 3 per word
        const per = new Map();
        for (let i = 0; budget > 0; i = (i + 1) % slots.length, budget--) per.set(slots[i], (per.get(slots[i]) || 0) + 1);
        for (const [s, count] of per) {
            const list = inserts.get(s.w.node) || [];
            list.push({ at: s.w.start + s.at, count });
            inserts.set(s.w.node, list);
        }
    }
    for (const [node, list] of inserts) {
        let text = node.nodeValue;
        list.sort((a, b) => b.at - a.at).forEach(({ at, count }) => { text = text.slice(0, at) + TATWEEL.repeat(count) + text.slice(at); });
        node.nodeValue = text;
    }
}

function useKashida(ref, enabled) {
    useEffect(() => {
        const root = ref.current;
        if (!enabled || !root || typeof window === 'undefined') return undefined;
        const originals = new Map();
        const hadTatweel = root.textContent.includes(TATWEEL);
        let lastWidth = 0;
        let timer;

        const restore = () => { for (const [node, value] of originals) if (node.isConnected) node.nodeValue = value; };
        const run = () => {
            if (!root.isConnected) return;
            const w = root.clientWidth;
            if (!w || w === lastWidth) return;
            lastWidth = w;
            restore();
            root.classList.add('typeset-measure');
            const probe = document.createElement('span');
            probe.textContent = TATWEEL.repeat(20);
            probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
            root.appendChild(probe);
            const tatweelWidth = probe.getBoundingClientRect().width / 20;
            probe.remove();
            if (tatweelWidth > 0.5) {
                const blocks = root.matches('p, li, blockquote') ? [root] : [...new Set(root.querySelectorAll('p, li:not(:has(p)), div[data-typeset-block]'))];
                (blocks.length ? blocks : [root]).forEach((b) => justifyBlock(b, originals, tatweelWidth));
            }
            root.classList.remove('typeset-measure');
        };
        const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
        // Copying gives the plain words back, without the added elongation
        const onCopy = (e) => {
            if (hadTatweel) return;
            const sel = window.getSelection();
            if (!sel || !e.clipboardData) return;
            e.clipboardData.setData('text/plain', sel.toString().replaceAll(TATWEEL, ''));
            e.preventDefault();
        };

        (document.fonts?.ready || Promise.resolve()).then(run);
        const ro = new ResizeObserver(schedule);
        ro.observe(root);
        root.addEventListener('copy', onCopy);
        return () => { clearTimeout(timer); ro.disconnect(); root.removeEventListener('copy', onCopy); restore(); };
    }, [ref, enabled]);
}

// ---- Hausa: browsers have no Hausa hyphenation dictionary, so soft hyphens (U+00AD) are added
// at syllable breaks (V-CV and VC-CV, keeping digraphs like sh, ts, ky, kw, ƙw, 'y together).
const SHY = '\u00AD';
const HA_VOWEL = /[aeiouâêîôûàèìòùáéíóú]/i;
const HA_DIGRAPHS = ['sh', 'ts', 'ky', 'kw', 'gy', 'gw', 'ƙy', 'ƙw', 'fy', "'y", 'ʼy'];
function hyphenateHausaWord(word) {
    if (word.length < 7 || /[^A-Za-zƁƊƘƳɓɗƙƴ'ʼâêîôûàèìòùáéíóú]/.test(word)) return word;
    const lower = word.toLowerCase();
    const breaks = [];
    let i = 1;
    while (i < word.length - 1) {
        if (HA_VOWEL.test(lower[i - 1]) && !HA_VOWEL.test(lower[i])) {
            const two = lower.slice(i, i + 2);
            const cons = HA_DIGRAPHS.includes(two) ? 2 : 1;
            const after = lower[i + cons];
            if (after && HA_VOWEL.test(after)) breaks.push(i); // V-CV
            else if (after && !HA_VOWEL.test(after)) {
                const two2 = lower.slice(i + cons, i + cons + 2);
                const cons2 = HA_DIGRAPHS.includes(two2) ? 2 : 1;
                if (HA_VOWEL.test(lower[i + cons + cons2] || '')) breaks.push(i + cons); // VC-CV
            }
            i += cons;
        } else i += 1;
    }
    let out = '';
    let last = 0;
    for (const b of breaks) {
        if (b < 3 || word.length - b < 3) continue; // at least 3 letters on each side
        out += word.slice(last, b) + SHY;
        last = b;
    }
    return out + word.slice(last);
}
function hyphenateHausa(root) {
    for (const node of textNodes(root)) {
        const v = node.nodeValue;
        const next = v.replace(/[A-Za-zƁƊƘƳɓɗƙƴ'ʼâêîôûàèìòùáéíóú]{7,}/g, hyphenateHausaWord);
        if (next !== v) node.nodeValue = next;
    }
}
function useHausaHyphens(ref, enabled) {
    useEffect(() => {
        const root = ref.current;
        if (!enabled || !root) return undefined;
        hyphenateHausa(root);
        const onCopy = (e) => {
            const sel = window.getSelection();
            if (!sel || !e.clipboardData) return;
            e.clipboardData.setData('text/plain', sel.toString().replaceAll(SHY, ''));
            e.preventDefault();
        };
        root.addEventListener('copy', onCopy);
        return () => root.removeEventListener('copy', onCopy);
    }, [ref, enabled]);
}

// Language of a text when the page does not know it
const HAUSA_HINT = /[ɓɗƙƴƁƊƘƳ]|\b(?:wannan|kuma|shi|ita|suna|yana|tana|cikin|domin|saboda|Allah ya|wato|amma|wanda|wadda|zuwa)\b/gi;
function guessLang(text) {
    if (/[\u0600-\u06FF]/.test(text)) return 'ar';
    const hits = (text.match(HAUSA_HINT) || []).length;
    return hits >= 3 ? 'ha' : 'en';
}

function flatText(node) {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(flatText).join(' ');
    return node.props ? flatText(node.props.children) : '';
}

const LANGS = { English: 'en', Hausa: 'ha', Arabic: 'ar', en: 'en', ha: 'ha', ar: 'ar' };

export default function Typeset({ as: Tag = 'div', lang, dir, className = '', children, ...rest }) {
    const ref = useRef(null);
    const code = LANGS[lang] || (dir === 'rtl' ? 'ar' : guessLang(flatText(children).slice(0, 2000)));
    const rtl = dir === 'rtl' || code === 'ar';
    useKashida(ref, rtl);
    useHausaHyphens(ref, code === 'ha');
    return (
        <Tag ref={ref} lang={code} dir={rtl ? 'rtl' : 'ltr'} className={`typeset ${className}`} {...rest}>
            {children}
        </Tag>
    );
}
