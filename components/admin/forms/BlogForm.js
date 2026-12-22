"use client";

import { useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Bell, BookOpen, FileText, FolderOpen, Image as ImageIcon, Link as LinkIcon, Search, User } from 'lucide-react';
import { useModal } from '@/context/ModalContext';
import { uploadFile } from '@/lib/adminUpload';
import MarkdownEditor from '@/components/admin/MarkdownEditor';
import PublishPanel from '@/components/admin/PublishPanel';
import {
    EditorShell, Section, Field, TextField, LanguageField, SelectField, DateField, FileField, CoverField, NotifyField, Choices, LoadItem,
    useForm, useSaver, useNotify, usePub, useSameTitle, useCoverPreview, pick, saveCover, today, mb,
} from '@/components/admin/editor';

const ARTICLE_CATEGORIES = [
    { id: "Faith & Spirituality", en: "Faith & Spirituality", ar: "الإيمان والروحانيات", ha: "Imani da Ruhaniya" },
    { id: "Islam & Sufism", en: "Islam & Sufism", ar: "الإسلام والتصوف", ha: "Musulunci da Sufanci" },
    { id: "Education & Learning", en: "Education & Learning", ar: "التربية والتعليم", ha: "Ilimi da Tarbiyya" },
    { id: "Thoughts & Reflections", en: "Thoughts & Reflections", ar: "خواطر وتأملات", ha: "Tunani da Tsokaci" },
    { id: "History & Biographies", en: "History & Biographies", ar: "التاريخ والسير", ha: "Tarihi da Sira" }
];

const RESEARCH_TYPES = [
    { id: "Original Research", en: "Original Research", ar: "تحقيق", ha: "Bincike na Asali" },
    { id: "Textual Analysis", en: "Textual Analysis", ar: "شرح، تحليل، تفسير", ha: "Sharhi da Fashin Baki" },
    { id: "Literature Review", en: "Literature Review", ar: "دراسة نقدية", ha: "Bitaryar Ayyuka" },
    { id: "Comparative Study", en: "Comparative Study", ar: "مقارنة", ha: "Binciken Gwama" },
    { id: "Historical Research", en: "Historical Research", ar: "دراسة تاريخية", ha: "Binciken Tarihi" },
    { id: "Case Study", en: "Case Study", ar: "دراسة حالة", ha: "Nazarin Keɓaɓɓen Yanayi" },
    { id: "Theoretical / Conceptual Study", en: "Theoretical / Conceptual Study", ar: "تأصيل وتصور", ha: "Nazarin Tushe da Hasashe" },
    { id: "Applied Research", en: "Applied Research", ar: "دراسة تطبيقية", ha: "Bincike na Aiwatarwa" },
    { id: "Methodological Study", en: "Methodological Study", ar: "منهجية", ha: "Nazarin Manhaja" }
];

const UI_TEXT = {
    English: {
        title: "Title", headline: "Headline", researchTitle: "Research Title",
        excerpt: "Short summary", shortDesc: "Short description", abstract: "Abstract",
        body: "Text", fullContent: "Full story (optional)",
        author: "Author", authors: "Authors / Contributors",
        category: "Category", type: "Research Type",
        tags: "Tags", institution: "Institution / Affiliation",
        date: "Date", year: "Publication Year",
        source: "Source", doi: "DOI / Link",
        pdfReq: "Research PDF (Required)", imgReq: "Featured Image (Recommended)",
        upload: "Click to Upload", remove: "Remove",
        phTitle: "A clear, short title", phName: "e.g. Salihu Tahir", phResearchName: "e.g. S. I. Tahir", phTags: "faith, life, ...",
        phBody: "Write here…", phSource: "e.g. Foundation Press",
        phHeadline: "Enter a catchy headline...", phAbstract: "Summary of the research..."
    },
    Arabic: {
        title: "العنوان", headline: "العنوان الرئيسي", researchTitle: "عنوان البحث",
        excerpt: "مقتطف / ملخص", shortDesc: "وصف قصير", abstract: "الملخص",
        body: "المحتوى", fullContent: "التفاصيل الكاملة (اختياري)",
        author: "المؤلف", authors: "المؤلفون / المساهمون",
        category: "التصنيف", type: "نوع البحث",
        tags: "الوسوم", institution: "المؤسسة / الانتماء",
        date: "التاريخ", year: "سنة النشر",
        source: "المصدر", doi: "رابط دائم / DOI",
        pdfReq: "ملف البحث (مطلوب)", imgReq: "صورة بارزة (موصى به)",
        upload: "اضغط للرفع", remove: "حذف",
        phTitle: "أدخل عنواناً واضحاً...", phName: "مثلاً: صالح طاهر", phResearchName: "مثلاً: طاهر بن صالح", phTags: "إيمان، حياة...",
        phBody: "اكتب المحتوى هنا...", phSource: "مثلاً: بيان صحفي",
        phHeadline: "أدخل عنواناً جذاباً...", phAbstract: "ملخص البحث..."
    },
    Hausa: {
        title: "Taken Rubutu", headline: "Babban Labari", researchTitle: "Taken Bincike",
        excerpt: "Takaitaccen Bayani", shortDesc: "Gajeren Bayani", abstract: "Tsokaci",
        body: "Abun Ciki", fullContent: "Cikakken Bayani (Na Zabi)",
        author: "Marubuci", authors: "Marubuta / Masu Bada Gudummawa",
        category: "Rukuni", type: "Nau'in Bincike",
        tags: "Alamomi (Tags)", institution: "Cibiya / Kungiya",
        date: "Kwanan Wata", year: "Shekarar Wallafa",
        source: "Majiya", doi: "Adireshin Yanar Gizo / DOI",
        pdfReq: "Takardar Bincike (Dole)", imgReq: "Hoto (Abin So)",
        upload: "Danna don Dorawa", remove: "Cire",
        phTitle: "Shigar da take...", phName: "Misali: Salihu Tahir", phResearchName: "Misali: S. I. Tahir", phTags: "imani, rayuwa...",
        phBody: "Rubuta anan...", phSource: "Misali: Sanarwar Jarida",
        phHeadline: "Shigar da babban labari...", phAbstract: "Tsokaci akan bincike..."
    }
};

const CODE = { English: 'en', Hausa: 'ha', Arabic: 'ar' };
const TITLE = { articles: 'title', news: 'headline', research: 'researchTitle' };
const KINDS = [{ value: 'articles', label: 'Article', icon: FileText }, { value: 'news', label: 'News', icon: Bell }, { value: 'research', label: 'Research', icon: BookOpen }];
const FIELDS = {
    language: 'English', seoTitle: '', seoDescription: '', imageAlt: '', title: '', author: '', category: 'Faith & Spirituality', body: '', excerpt: '',
    headline: '', eventDate: '', source: '', shortDescription: '', researchTitle: '', authors: '', institution: '', publicationYear: '', abstract: '', researchType: 'Original Research', doi: '',
};
// Which fields each kind saves.
const SAVED = {
    articles: ['title', 'author', 'category', 'body', 'excerpt'],
    news: ['headline', 'eventDate', 'source', 'shortDescription', 'body'],
    research: ['researchTitle', 'authors', 'institution', 'publicationYear', 'researchType', 'abstract', 'doi'],
};
const slugOf = (text) => text.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/-{2,}/g, '-');
const minutes = (body) => (body.trim() ? Math.ceil(body.trim().split(/\s+/).length / 200) : 0);

/** Articles, news and research papers. */
export default function BlogForm({ kind: fixed, item, onAgain }) {
    const { showError } = useModal();
    const [kind, setKind] = useState(fixed || 'articles');
    const noun = KINDS.find((k) => k.value === kind).label;
    const saver = useSaver({ col: kind, item, back: '/admin/blogs', noun, onAgain });
    const [form, set] = useForm(pick(item, { ...FIELDS, eventDate: today(), publicationYear: new Date().getFullYear() }));
    const [tags, setTags] = useState(Array.isArray(item?.tags) ? item.tags.join(', ') : item?.tags || '');
    const [cover, setCover] = useState({ url: item?.featuredImage || '', file: null });
    const [paper, setPaper] = useState(null);
    const [pub, setPub] = usePub(item);
    const titleField = TITLE[kind];
    const title = form[titleField];
    const notify = useNotify({ kind, title, body: kind === 'articles' ? form.excerpt : kind === 'news' ? form.shortDescription : form.abstract, item });
    const same = useSameTitle(kind, title, item?.id, titleField);
    const coverUrl = useCoverPreview(cover);
    const t = UI_TEXT[form.language] || UI_TEXT.English;
    const rtl = form.language === 'Arabic';
    const dir = rtl ? 'rtl' : 'ltr';
    const names = (list) => list.map((x) => ({ value: x.id, label: x[CODE[form.language]] || x.en }));
    const current = paper ? { name: paper.name, size: mb(paper.size) } : item?.pdfUrl ? { name: 'Research paper (PDF)' } : null;
    const text = (name, props = {}) => <TextField id={name} value={form[name]} onChange={set(name)} dir={dir} {...props} />;

    const choosePaper = (f) => {
        if (f.type !== 'application/pdf') { showError({ title: 'Choose another file', message: 'The research paper must be a PDF.' }); return; }
        if (f.size > 50 * 1048576) { showError({ title: 'That file is too large', message: `It is ${mb(f.size)}. The limit is 50 MB.` }); return; }
        setPaper(f);
    };
    const build = async (onProgress) => {
        const data = { language: form.language, seoTitle: form.seoTitle.trim(), seoDescription: form.seoDescription.trim(), imageAlt: form.imageAlt.trim() };
        SAVED[kind].forEach((k) => { data[k] = typeof form[k] === 'string' ? form[k].trim() : form[k]; });
        if (!item) data.slug = slugOf(title);
        if (kind === 'research') data.pdfUrl = paper ? await uploadFile(paper, 'research_pdfs', { onProgress }) : item?.pdfUrl || '';
        else data.featuredImage = await saveCover(cover, 'blog_images');
        if (kind === 'articles') { data.tags = tags.split(/[,،]/).map((x) => x.trim()).filter(Boolean); data.readTime = minutes(form.body); }
        return { data, image: data.featuredImage };
    };
    const NEED = {
        articles: [['excerpt', 'a summary', !form.excerpt.trim()], ['body-editor', 'the text', !form.body.trim()], ['author', 'the author', !form.author.trim()]],
        news: [['shortDescription', 'a short description', !form.shortDescription.trim()], ['when', 'a date', !form.eventDate]],
        research: [['authors', 'the authors', !form.authors.trim()], ['abstract', 'the abstract', !form.abstract.trim()], ['paper', 'the PDF', !current], ['publicationYear', 'the year', !String(form.publicationYear).trim()]],
    };

    return (
        <EditorShell title={item ? `Edit ${noun.toLowerCase()}` : `New ${noun.toLowerCase()}`} subtitle={item ? title : 'Write for the website and the app'} saver={saver} pub={pub} notify={notify}
            watch={[form, tags, cover, paper, pub]} need={[[titleField, 'a title', !title.trim()], ...NEED[kind]]}
            onSave={(p) => saver.save({ pub: p, notify, build })}
            side={<>
                {kind !== 'research' && (
                    <Section title="Picture" icon={ImageIcon}>
                        <CoverField value={cover} onChange={setCover} hint="A wide picture (16:9) looks best." />
                        {(cover.file || cover.url) && <TextField id="imageAlt" label="Describe the picture" note="(optional)" max={140} value={form.imageAlt} onChange={set('imageAlt')} placeholder="What does it show?" />}
                    </Section>
                )}
                <Section title="Organise" icon={FolderOpen} id="when">
                    {kind === 'articles' && <>
                        {text('author', { label: t.author, required: true, icon: User, max: 160 })}
                        <SelectField id="category" label={t.category} dir={dir} value={form.category} onChange={set('category')} options={names(ARTICLE_CATEGORIES)} />
                        <TextField id="tags" label={t.tags} hint="Separate them with commas." dir={dir} max={300} value={tags} onChange={setTags} placeholder={t.phTags} />
                    </>}
                    {kind === 'news' && <DateField label={t.date} required dir={dir} value={form.eventDate} onChange={set('eventDate')} />}
                    {kind === 'research' && <>
                        {text('publicationYear', { label: t.year, required: true, inputMode: 'numeric', max: 4 })}
                        <SelectField id="researchType" label={t.type} dir={dir} value={form.researchType} onChange={set('researchType')} options={names(RESEARCH_TYPES)} />
                    </>}
                </Section>
                <PublishPanel value={pub} onChange={setPub} />
                <NotifyField value={notify} status={pub.status} image={kind === 'research' ? '' : coverUrl} />
                <Section title="Search and sharing" hint="Optional. For Google and WhatsApp." icon={Search}>
                    <TextField id="seoTitle" label="Title" max={70} value={form.seoTitle} onChange={set('seoTitle')} placeholder="Same as above if empty" />
                    <TextField id="seoDescription" label="Description" rows={3} max={160} value={form.seoDescription} onChange={set('seoDescription')} placeholder="One or two sentences" />
                </Section>
            </>}>
            <Section>
                {!item && <Choices label="What are you writing?" value={kind} onChange={setKind} options={KINDS} />}
                <LanguageField value={form.language} onChange={set('language')} />
            </Section>
            <Section title={noun} icon={KINDS.find((k) => k.value === kind).icon}>
                {text(titleField, { label: kind === 'articles' ? t.title : kind === 'news' ? t.headline : t.researchTitle, required: true, big: true, max: 200, placeholder: kind === 'news' ? t.phHeadline : t.phTitle, warning: same ? 'This title has already been used.' : '' })}
                {kind === 'articles' && <>
                    {text('excerpt', { label: t.excerpt, required: true, rows: 3, max: 400 })}
                    <Field id="body-editor" label={t.body} required dir={dir} hint={form.body ? `${minutes(form.body)} min read` : ''}><MarkdownEditor value={form.body} onChange={set('body')} rows={15} placeholder={t.phBody} isRTL={rtl} /></Field>
                </>}
                {kind === 'news' && <>
                    {text('shortDescription', { label: t.shortDesc, required: true, rows: 3, max: 400 })}
                    <Field id="body-editor" label={t.fullContent} dir={dir}><MarkdownEditor value={form.body} onChange={set('body')} rows={10} placeholder={t.phBody} isRTL={rtl} /></Field>
                    {text('source', { label: t.source, max: 200, placeholder: t.phSource })}
                </>}
                {kind === 'research' && <>
                    {text('authors', { label: t.authors, required: true, max: 300, placeholder: t.phResearchName })}
                    {text('institution', { label: t.institution, max: 200 })}
                    {text('abstract', { label: t.abstract, required: true, rows: 7, max: 5000, placeholder: t.phAbstract })}
                    <TextField id="doi" label={t.doi} icon={LinkIcon} max={300} value={form.doi} onChange={set('doi')} />
                </>}
            </Section>
            {kind === 'research' && <Section title="Paper" icon={BookOpen}><FileField id="paper" required current={current} onPick={choosePaper} onRemove={paper ? () => setPaper(null) : null} accept="application/pdf" title="Choose the PDF" hint="PDF, up to 50 MB" icon={BookOpen} /></Section>}
        </EditorShell>
    );
}

/** The edit page's address carries the kind: /admin/blogs/edit/<id>?type=news */
export function EditBlogPage() {
    const { id } = useParams();
    const type = useSearchParams().get('type');
    const kind = TITLE[type] ? type : 'articles';
    return <LoadItem col={kind} id={id} back="/admin/blogs">{(item) => <BlogForm kind={kind} item={item} />}</LoadItem>;
}
