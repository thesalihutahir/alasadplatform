// The chairman's message on the About page (and in the public app).
// Super Admins edit it in Admin > Settings > Chairman's Message; it is stored in Firestore
// at general_settings/chairman. The website and the apps read that document and fall back
// to these defaults, field by field, until it has been saved.
//
// Shape: { photo, name, role, signature, en: { quote, message }, ha: { quote, message }, ar: { quote, message } }
// photo: an uploaded image URL (https://...) or a site path (/images/...).
// message: paragraphs separated by a blank line. Hausa and Arabic are optional:
// when empty, that language shows the English text.

export const CHAIRMAN_LIMITS = { name: 90, role: 60, signature: 60, quote: 280, message: 3000 };

export const CHAIRMAN_LABELS = {
    en: { kicker: 'From the Chairman', heading: 'A word from our Chairman' },
    ha: { kicker: 'Daga Shugaba', heading: 'Sakon Shugaban Gidauniya' },
    ar: { kicker: 'كلمة الرئيس', heading: 'كلمة رئيس المؤسسة' },
};

export const DEFAULT_CHAIRMAN = {
    photo: '/images/chairman/sheikh2.webp',
    name: 'Sheikh Goni Dr. Muneer Ja‘afar Katsina',
    role: 'Chairman',
    signature: 'الشيخ منير جعفر',
    en: {
        quote: 'Islamic education is not merely the transfer of information, it is the cultivation of hearts, minds and conduct.',
        message: [
            'Al-Asad Education Foundation was established with the conviction that true reform begins with sound knowledge, sincere intention and consistent action. Our efforts have remained focused on teaching Islam with depth, balance and relevance, while addressing the real needs of people and communities.',
            'Education should inspire responsibility, humility and service, not arrogance or division. Our work is a trust, and we remain committed to fulfilling it with integrity and excellence, seeking the pleasure of Allah above all.',
        ].join('\n\n'),
    },
    ha: { quote: '', message: '' },
    ar: { quote: '', message: '' },
};

const str = (v) => (typeof v === 'string' && v.trim() ? v : '');

/** Merge a saved document over the defaults. Returns the shared fields plus text for each language. */
export function mergeChairman(saved) {
    const s = saved || {};
    const out = {
        photo: str(s.photo) || DEFAULT_CHAIRMAN.photo,
        name: str(s.name) || DEFAULT_CHAIRMAN.name,
        role: str(s.role) || DEFAULT_CHAIRMAN.role,
        signature: typeof s.signature === 'string' ? s.signature : DEFAULT_CHAIRMAN.signature,
    };
    for (const id of ['en', 'ha', 'ar']) {
        const v = s[id] || {};
        const d = DEFAULT_CHAIRMAN[id];
        out[id] = { quote: str(v.quote) || d.quote, message: str(v.message) || d.message };
    }
    return out;
}

/** Text to show for a language: its own when written, otherwise English. */
export function chairmanText(c, lang) {
    const own = c[lang] || {};
    if (lang !== 'en' && (own.quote || own.message)) return { ...own, lang };
    return { ...c.en, lang: 'en' };
}
