// About the foundation: the default text (English, Hausa, Arabic) and helpers.
// Super Admins edit it in Admin > Settings > About; it is stored in Firestore at
// general_settings/about. The website and the apps read that document and fall back
// to these defaults (field by field) until it has been saved.
// Shape: { established, location (English, kept for older readers), registration, photos[],
//          en|ha|ar: { established, location, tagline, summary, story, mission, vision, closing, pillars[] } }
// Facts in this text were confirmed by the owner on 22 Dec 2026. Do not add numbers,
// founding dates or partners unless the owner confirms them.

export const ABOUT_LANGS = [
    { id: 'en', label: 'English', dir: 'ltr' },
    { id: 'ha', label: 'Hausa', dir: 'ltr' },
    { id: 'ar', label: 'العربية', dir: 'rtl' },
];

export const ABOUT_LIMITS = {
    tagline: 120, summary: 700, story: 8000, mission: 450, vision: 450, closing: 450,
    pillarTitle: 60, pillarText: 320, pillars: 6, photos: 12, caption: 140,
    established: 60, location: 120, registration: 60,
};

export const DEFAULT_ABOUT = {
    established: 'early 2000s',
    location: 'Katsina, Katsina State',
    registration: 'CAC/IT/8168079',
    photos: [],
    en: {
        established: 'early 2000s',
        location: 'Katsina, Katsina State',
        tagline: 'Faith. Knowledge. Service.',
        summary: 'Al-Asad Education Foundation is an Islamic education and community organisation based in Katsina, Katsina State. Since the early 2000s it has taught the Qur\'an and Sunnah through Tahfiz and Islamiyya classes and weekly halaqat, shared knowledge through tafsir and lectures broadcast online, on radio and on television, and stood with families in need through Ramadan support, care for orphans and widows, and skills training.',
        story: [
            'Al-Asad Education Foundation began in Katsina, Katsina State, in the early 2000s as a circle of learning built around the Qur\'an and the Sunnah. What started as regular lessons has grown into a registered foundation that teaches, broadcasts and serves, with the same purpose it had at the start: to spread authentic Islamic knowledge and to see it lived in the life of the community.',
            'Education is at the heart of our work. We run Tahfiz and Islamiyya classes for children and young people, and weekly halaqat where adults study the Qur\'an, hadith and the sciences of the religion with qualified teachers. We are also working towards scholarships for students who need support to continue their studies.',
            'Our tafsir sessions and weekly lectures reach far beyond the classroom. We stream them live, mostly on Facebook, and publish every session on YouTube and on this platform, so that anyone can learn at their own pace. Every Ramadan, the foundation also sponsors the broadcast of the Ramadan Tafsir on several television and radio stations.',
            'We believe knowledge should be lived. Through Ramadan support, care for orphans and widows, and skills acquisition training, we help families meet their needs and help young people build a livelihood with dignity.',
            'The foundation is registered with the Corporate Affairs Commission (CAC/IT/8168079) and is guided by scholars and professionals who hold themselves accountable to Allah and to the communities they serve.',
        ].join('\n\n'),
        mission: 'To spread authentic Islamic knowledge from the Qur\'an and Sunnah, to raise learners of sound faith and good character, and to serve our community through education, da\'wah and practical support for those in need.',
        vision: 'A community where everyone can learn the Qur\'an and Sunnah, live by their guidance, and support one another with knowledge, compassion and dignity.',
        pillars: [
            { title: 'Education', text: 'Tahfiz and Islamiyya classes, weekly halaqat for adults, and support for students to keep learning.' },
            { title: 'Da\'wah and media', text: 'Tafsir and lectures streamed live and published online, and the Ramadan Tafsir sponsored on TV and radio.' },
            { title: 'Community service', text: 'Ramadan support, care for orphans and widows, and skills acquisition training for young people.' },
        ],
        closing: 'Al-Asad Education Foundation continues its journey with humility, purpose and trust in Allah, seeking to educate, uplift and serve, today and for generations to come.',
    },
    ha: {
        established: 'farkon shekarun 2000',
        location: 'Katsina, Jihar Katsina',
        tagline: 'Imani. Ilimi. Hidima.',
        summary: 'Gidauniyar Ilimi ta Al-Asad ƙungiya ce ta ilimin addinin Musulunci da hidimar al\'umma da ke Katsina, Jihar Katsina. Tun farkon shekarun 2000 take koyar da Alƙur\'ani da Sunnah ta makarantun Tahfiz da Islamiyya da halaƙoƙi na mako-mako, take yaɗa ilimi ta tafsiri da laccoci da ake watsawa a intanet, rediyo da talabijin, kuma take tallafa wa iyalai mabuƙata ta tallafin Ramadan, kula da marayu da zawarawa, da koyar da sana\'o\'i.',
        story: [
            'Gidauniyar Ilimi ta Al-Asad ta fara ne a Katsina, Jihar Katsina, a farkon shekarun 2000, a matsayin da\'irar karatu a kan Alƙur\'ani da Sunnah. Abin da ya fara a matsayin karatu na yau da kullum ya girma ya zama gidauniya mai rajista da ke koyarwa, take watsa shirye-shirye kuma take hidima, da manufa ɗaya tun farko: yaɗa ingantaccen ilimin Musulunci da ganin an aiwatar da shi a rayuwar al\'umma.',
            'Ilimi shi ne ginshiƙin aikinmu. Muna gudanar da makarantun Tahfiz da Islamiyya ga yara da matasa, da halaƙoƙi na mako-mako inda manya ke karatun Alƙur\'ani, Hadisi da ilimomin addini tare da malamai ƙwararru. Muna kuma aiki don samar da tallafin karatu ga ɗaliban da ke buƙatar taimako don ci gaba da karatunsu.',
            'Darussan tafsiri da laccocinmu na mako-mako suna kaiwa nesa da aji. Muna watsa su kai tsaye, galibi a Facebook, kuma muna wallafa kowane darasi a YouTube da kuma wannan dandali, domin kowa ya koya a lokacin da ya dace da shi. A kowane Ramadan kuma, gidauniyar tana ɗaukar nauyin watsa Tafsirin Ramadan a gidajen talabijin da rediyo da dama.',
            'Mun yi imani cewa ilimi ana aiki da shi ne. Ta hanyar tallafin Ramadan, kula da marayu da zawarawa, da koyar da sana\'o\'i, muna taimaka wa iyalai su biya buƙatunsu, kuma muna taimaka wa matasa su gina sana\'a cikin mutunci.',
            'Gidauniyar tana da rajista da Hukumar Rajistar Kamfanoni (CAC/IT/8168079), kuma malamai da ƙwararru ne ke jagorantarta, waɗanda suke ɗaukar kansu a matsayin masu amsa wa Allah da al\'ummar da suke yi wa hidima.',
        ].join('\n\n'),
        mission: 'Yaɗa ingantaccen ilimin Musulunci daga Alƙur\'ani da Sunnah, renon ɗalibai masu ingantaccen imani da kyawawan ɗabi\'u, da yi wa al\'ummarmu hidima ta hanyar ilimi, da\'awa da taimako na zahiri ga mabuƙata.',
        vision: 'Al\'umma inda kowa zai iya koyon Alƙur\'ani da Sunnah, ya rayu bisa shiriyarsu, kuma a taimaki juna da ilimi, tausayi da mutunci.',
        pillars: [
            { title: 'Ilimi', text: 'Makarantun Tahfiz da Islamiyya, halaƙoƙi na mako-mako ga manya, da tallafa wa ɗalibai su ci gaba da karatu.' },
            { title: 'Da\'awa da yaɗa labarai', text: 'Tafsiri da laccoci da ake watsawa kai tsaye da wallafawa a intanet, da ɗaukar nauyin Tafsirin Ramadan a talabijin da rediyo.' },
            { title: 'Hidimar al\'umma', text: 'Tallafin Ramadan, kula da marayu da zawarawa, da koyar da sana\'o\'i ga matasa.' },
        ],
        closing: 'Gidauniyar Ilimi ta Al-Asad tana ci gaba da tafiyarta cikin tawali\'u, manufa da dogaro ga Allah, tana neman ilmantarwa, ɗaukaka da hidima, a yau da kuma ga tsararraki masu zuwa.',
    },
    ar: {
        established: 'أوائل الألفية الثالثة',
        location: 'كاتسينا، ولاية كاتسينا',
        tagline: 'إيمانٌ. علمٌ. خدمةٌ.',
        summary: 'مؤسسة الأسد التعليمية مؤسسة إسلامية تعليمية ومجتمعية مقرها مدينة كاتسينا بولاية كاتسينا. منذ أوائل الألفية الثالثة وهي تعلّم القرآن والسنة من خلال حلقات التحفيظ والمدارس الإسلامية والحلقات العلمية الأسبوعية، وتنشر العلم عبر دروس التفسير والمحاضرات التي تُبث عبر الإنترنت والإذاعة والتلفاز، وتقف مع الأسر المحتاجة بدعم رمضان ورعاية الأيتام والأرامل والتدريب على المهارات.',
        story: [
            'نشأت مؤسسة الأسد التعليمية في مدينة كاتسينا بولاية كاتسينا في أوائل الألفية الثالثة حلقةً للعلم قائمة على القرآن والسنة. وما بدأ دروسًا منتظمة نما حتى صار مؤسسة مسجّلة تعلّم وتبث وتخدم، بالغاية نفسها التي قامت عليها: نشر العلم الشرعي الصحيح ورؤيته واقعًا في حياة المجتمع.',
            'التعليم في قلب عملنا. ندير حلقات التحفيظ والمدارس الإسلامية للأطفال والشباب، وحلقات علمية أسبوعية يدرس فيها الكبار القرآن والحديث وعلوم الشريعة على أيدي معلمين مؤهلين. ونسعى كذلك إلى توفير منح دراسية للطلاب المحتاجين إلى العون لمواصلة دراستهم.',
            'تصل دروس التفسير والمحاضرات الأسبوعية إلى ما هو أبعد من قاعة الدرس؛ إذ نبثها مباشرة، وغالبًا على فيسبوك، وننشر كل درس على يوتيوب وعلى هذه المنصة ليتعلم كل أحد في الوقت الذي يناسبه. وفي كل رمضان ترعى المؤسسة بث تفسير رمضان على عدد من محطات التلفاز والإذاعة.',
            'نؤمن بأن العلم يُعمل به. فمن خلال دعم رمضان ورعاية الأيتام والأرامل والتدريب على اكتساب المهارات، نعين الأسر على قضاء حاجاتها، ونعين الشباب على بناء مصدر رزق كريم.',
            'المؤسسة مسجّلة لدى هيئة الشؤون المؤسسية (CAC/IT/8168079)، ويقودها علماء ومهنيون يرون أنفسهم مسؤولين أمام الله وأمام المجتمعات التي يخدمونها.',
        ].join('\n\n'),
        mission: 'نشر العلم الشرعي الصحيح من الكتاب والسنة، وتنشئة طلاب ذوي عقيدة سليمة وخلق حسن، وخدمة مجتمعنا بالتعليم والدعوة والعون العملي للمحتاجين.',
        vision: 'مجتمعٌ يستطيع فيه كل فرد أن يتعلم القرآن والسنة، ويعيش بهديهما، ويعين بعضُه بعضًا بالعلم والرحمة والكرامة.',
        pillars: [
            { title: 'التعليم', text: 'حلقات التحفيظ والمدارس الإسلامية، وحلقات علمية أسبوعية للكبار، ودعم الطلاب لمواصلة التعلم.' },
            { title: 'الدعوة والإعلام', text: 'دروس التفسير والمحاضرات تُبث مباشرة وتُنشر عبر الإنترنت، ورعاية بث تفسير رمضان في التلفاز والإذاعة.' },
            { title: 'خدمة المجتمع', text: 'دعم رمضان، ورعاية الأيتام والأرامل، والتدريب على اكتساب المهارات للشباب.' },
        ],
        closing: 'تواصل مؤسسة الأسد التعليمية مسيرتها بتواضع وعزم وتوكل على الله، ساعيةً إلى التعليم والنهوض والخدمة، اليوم وللأجيال القادمة.',
    },
};

const TEXT_KEYS = ['tagline', 'summary', 'story', 'mission', 'vision', 'closing'];

/** Merge a saved document over the defaults, field by field, so empty fields never blank the page. */
export function mergeAbout(saved) {
    const s = saved || {};
    const out = {
        established: s.established || DEFAULT_ABOUT.established,
        location: s.location || DEFAULT_ABOUT.location,
        registration: s.registration || DEFAULT_ABOUT.registration,
        photos: Array.isArray(s.photos) ? s.photos.filter((p) => p && p.url) : [],
    };
    for (const { id } of ABOUT_LANGS) {
        const d = DEFAULT_ABOUT[id];
        const v = s[id] || {};
        const lang = {};
        for (const k of TEXT_KEYS) lang[k] = (typeof v[k] === 'string' && v[k].trim()) ? v[k] : d[k];
        // Facts per language. Older documents only have the shared (English) value: when it was
        // changed from the default and this language has no own value yet, show the shared one.
        for (const k of ['established', 'location']) {
            const own = typeof v[k] === 'string' && v[k].trim() ? v[k] : '';
            const shared = typeof s[k] === 'string' && s[k].trim() ? s[k] : '';
            lang[k] = own || (id === 'en' ? shared : '') || (shared && shared !== DEFAULT_ABOUT[k] ? shared : '') || d[k];
        }
        const pillars = Array.isArray(v.pillars) ? v.pillars.filter((p) => p && p.title) : [];
        lang.pillars = pillars.length ? pillars : d.pillars;
        out[id] = lang;
    }
    return out;
}

/** Story text as paragraphs (blank line between paragraphs). */
export const paragraphs = (text) => String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** Public partners list from general_settings/partners; empty means the section stays hidden. */
export function partnerList(saved) {
    const items = Array.isArray(saved?.items) ? saved.items : [];
    return items.filter((p) => p && p.name && p.visible !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
