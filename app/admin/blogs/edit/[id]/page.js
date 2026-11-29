"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
// Firebase
import { db, storage } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { updateDoc, serverTimestamp } from '@/lib/adminWrites';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
// Context & Components
import { useModal } from '@/context/ModalContext';
import CustomSelect from '@/components/CustomSelect'; 
import CustomDatePicker from '@/components/CustomDatePicker'; 

import { safeFileName } from '@/lib/adminUpload';
import MarkdownEditor from '@/components/admin/MarkdownEditor';
import PublishPanel, { publishFields, toLocalInput } from '@/components/admin/PublishPanel';
import VersionHistory from '@/components/admin/VersionHistory';
import { 
    ArrowLeft, Save, Loader2, UploadCloud, 
    FileText, Bell, BookOpen, 
    X, AlertTriangle, Link as LinkIcon, Building, Sparkles, Globe, Check, Eye
} from 'lucide-react';

// --- CONSTANTS ---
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

const STATUS_OPTIONS = [
    { value: 'Draft', label: 'Draft' },
    { value: 'Published', label: 'Published' },
    { value: 'Archived', label: 'Archived' }
];

const UI_TEXT = {
    English: {
        title: "Title", headline: "Headline", researchTitle: "Research Title",
        excerpt: "Excerpt / Summary", shortDesc: "Short Description", abstract: "Abstract",
        body: "Body Content", fullContent: "Full Narrative (Optional)",
        author: "Author", authors: "Authors / Contributors",
        category: "Category", type: "Research Type",
        tags: "Tags", institution: "Institution / Affiliation",
        date: "Date", year: "Publication Year",
        source: "Source", doi: "DOI / Link",
        pdfReq: "Research PDF (Required)", imgReq: "Featured Image (Recommended)",
        upload: "Click to Upload", remove: "Remove",
        phTitle: "Enter a descriptive title...", phName: "Salihu Tahir", phResearchName: "S. I. Tahir", phTags: "faith, life, ...",
        phBody: "Write your content here...", phSource: "e.g. Foundation Press",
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
        phTitle: "أدخل عنواناً واضحاً...", phName: "صالح طاهر", phResearchName: "س. إ. طاهر", phTags: "إيمان، حياة...",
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
        phTitle: "Shigar da take...", phName: "Salihu Tahir", phResearchName: "S. I. Tahir", phTags: "imani, rayuwa...",
        phBody: "Rubuta anan...", phSource: "Misali: Sanarwar Jarida",
        phHeadline: "Shigar da babban labari...", phAbstract: "Tsokaci akan bincike..."
    }
};
export default function EditContentPage() {
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const { showSuccess, showError } = useModal();

    const id = params?.id;
    // We get the type from the URL query to know which fields to render and which collection to update
    const type = searchParams.get('type') || 'articles'; 

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [uploadProgress, setUploadProgress] = useState(0);

    // --- FORM STATE ---
    const [pub, setPub] = useState({ status: 'Published', publishAt: '' });
    const [formData, setFormData] = useState({
        seoTitle: '',
        seoDescription: '',
        imageAlt: '',
        status: 'Draft',
        language: 'English',
        slug: '',
        
        // Fields (Superset of all types)
        title: '',
        author: '',
        category: '',
        body: '',
        excerpt: '',
        tags: '', 
        readTime: 0, 
        headline: '',
        eventDate: '',
        source: '',
        shortDescription: '',
        researchTitle: '',
        authors: '', 
        institution: '', 
        publicationYear: new Date().getFullYear(),
        abstract: '',
        researchType: '',
        doi: '',
    });

    // --- FILES STATE ---
    const [mainFile, setMainFile] = useState(null); // New file to upload
    const [existingFileUrl, setExistingFileUrl] = useState(null); // Existing URL
    const [filePreview, setFilePreview] = useState(null); 

    // --- HELPERS ---
    const t = UI_TEXT[formData.language] || UI_TEXT.English;
    const isRTL = formData.language === 'Arabic';

    const formatInput = (text) => {
        if (!text) return "";
        if (formData.language !== 'Arabic') {
            return text.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
        }
        return text;
    };

    // --- FETCH DATA ---
    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                const docRef = doc(db, type, id);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    if (data.trashed) {
                        showError({ title: 'This item is in the Trash', message: 'Restore it from the Trash page before editing.' });
                        router.push('/admin/trash');
                        return;
                    }
                    setFormData(prev => ({ ...prev, ...data }));
                    setPub({ status: ['Draft', 'Scheduled'].includes(data.status) ? data.status : 'Published', publishAt: toLocalInput(data.publishAt) });
                    
                    // Set existing file URL
                    if (type === 'research') {
                        setExistingFileUrl(data.pdfUrl);
                    } else {
                        setExistingFileUrl(data.featuredImage);
                    }
                    
                    // Handle tags array conversion for display if necessary
                    if (Array.isArray(data.tags)) {
                        setFormData(prev => ({ ...prev, tags: data.tags.join(', ') }));
                    }
                } else {
                    showError("Content not found");
                    router.push('/admin/blogs');
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, type, router]);

    // --- AUTOMATION ---
    useEffect(() => {
        if (type === 'articles' && formData.body) {
            const words = formData.body.trim().split(/\s+/).length;
            const time = Math.ceil(words / 200);
            setFormData(prev => ({ ...prev, readTime: time }));
        }
    }, [formData.body, type]);

    // --- VALIDATION ---
    const isFormValid = () => {
        if (type === 'articles') return formData.title && formData.author && formData.body && formData.excerpt;
        if (type === 'news') return formData.headline && formData.eventDate && formData.shortDescription;
        if (type === 'research') {
            // Check if there is a PDF (either new upload OR existing URL)
            const hasPdf = mainFile || existingFileUrl;
            return formData.researchTitle && formData.authors && formData.abstract && formData.publicationYear && hasPdf;
        }
        return false;
    };

    // --- HANDLERS ---
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleBlur = (e) => {
        const { name, value } = e.target;
        if (['title', 'headline', 'researchTitle', 'author', 'authors'].includes(name)) {
            setFormData(prev => ({ ...prev, [name]: formatInput(value) }));
        }
    };

    // Custom Component Handler
    const handleValueChange = (name, value) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        const selected = e.target.files[0];
        if (!selected) return;

        if (type === 'research' && selected.type !== 'application/pdf') {
            showError("Research requires a PDF document.");
            return;
        }
        if (type !== 'research' && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
            showError("Please upload a valid image (JPG, PNG, WEBP, SVG).");
            return;
        }

        setMainFile(selected);
        if (selected.type.startsWith('image/')) setFilePreview(URL.createObjectURL(selected));
        else setFilePreview(null);
    };

    const removeNewFile = () => {
        setMainFile(null);
        setFilePreview(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            let fileUrl = existingFileUrl; // Default to old file
            
            // Upload New File if exists
            if (mainFile) {
                const folder = type === 'research' ? 'research_pdfs' : 'blog_images';
                const storageRef = ref(storage, `${folder}/${Date.now()}_edited_${safeFileName(mainFile.name)}`);
                const uploadTask = uploadBytesResumable(storageRef, mainFile);
                
                uploadTask.on('state_changed', (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    setUploadProgress(progress);
                });

                await uploadTask;
                fileUrl = await getDownloadURL(uploadTask.snapshot.ref);
            }

            // Prepare Payload
            if (pub.status === 'Scheduled' && !pub.publishAt) {
                showError({ title: 'Choose a date and time', message: 'Pick when this should be published, or change the visibility.' });
                setIsSubmitting(false);
                return;
            }
            let payload = {
                ...publishFields(pub),
                language: formData.language,
                seoTitle: (formData.seoTitle || '').trim(),
                seoDescription: (formData.seoDescription || '').trim(),
                imageAlt: (formData.imageAlt || '').trim(),
            };

            if (type === 'articles') {
                payload = { ...payload, title: formData.title, author: formData.author, category: formData.category, body: formData.body, excerpt: formData.excerpt, tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean), featuredImage: fileUrl, readTime: formData.readTime };
            } else if (type === 'news') {
                payload = { ...payload, headline: formData.headline, eventDate: formData.eventDate, source: formData.source, shortDescription: formData.shortDescription, body: formData.body, featuredImage: fileUrl };
            } else if (type === 'research') {
                payload = { ...payload, researchTitle: formData.researchTitle, authors: formData.authors, institution: formData.institution, publicationYear: formData.publicationYear, researchType: formData.researchType, abstract: formData.abstract, doi: formData.doi, pdfUrl: fileUrl };
            }

            const docRef = doc(db, type, id);
            await updateDoc(docRef, payload);

            showSuccess({
                title: "Changes Saved",
                message: "Content has been updated successfully.",
                confirmText: "Back to List",
                onConfirm: () => router.push('/admin/blogs')
            });

        } catch (error) {
            console.error("Error:", error);
            showError("Failed to update.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) return <div className="h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 text-brand-gold animate-spin" /></div>;

    // --- DROPDOWN OPTIONS ---
    const getCategoryOptions = () => ARTICLE_CATEGORIES.map(cat => ({
        value: cat.id,
        label: formData.language === 'English' ? cat.en : formData.language === 'Arabic' ? cat.ar : cat.ha
    }));

    const getResearchTypeOptions = () => RESEARCH_TYPES.map(type => ({
        value: type.id,
        label: formData.language === 'English' ? type.en : formData.language === 'Arabic' ? type.ar : type.ha
    }));
    return (
        <div className="max-w-6xl mx-auto pb-20 font-lato">
            <VersionHistory path={`${type}/${id}`} />
            
            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 bg-gray-50 z-20 py-4 border-b border-gray-200">
                <div className="flex items-center gap-4">
                    <Link href="/admin/blogs" className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-6 h-6 text-gray-600" /></Link>
                    <div>
                        <h1 className="font-agency text-3xl text-brand-brown-dark">Edit Content</h1>
                        <p className="font-lato text-sm text-gray-500 capitalize">Editing {type}</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button 
                        type="button" 
                        onClick={handleSubmit} 
                        disabled={isSubmitting || !isFormValid()} 
                        className={`flex items-center gap-2 px-6 py-2.5 font-bold rounded-xl shadow-md transition-colors ${!isFormValid() ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-brand-gold text-white hover:bg-brand-brown-dark'}`}
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {isSubmitting ? `Saving ${Math.round(uploadProgress)}%` : 'Save Changes'}
                    </button>
                </div>
            </div>

            {/* LANGUAGE SELECTOR */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mt-6 mb-8 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-brand-gold" />
                    <span className="text-sm font-bold text-gray-700">Content Language</span>
                </div>
                <div className="flex gap-2">
                    {['English', 'Hausa', 'Arabic'].map(lang => (
                        <button key={lang} onClick={() => setFormData(prev => ({ ...prev, language: lang }))} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${formData.language === lang ? 'bg-brand-brown-dark text-white shadow-md' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}>
                            {lang}
                        </button>
                    ))}
                </div>
            </div>

            <form className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* --- LEFT COLUMN: INPUTS --- */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
                        
                        {/* ================= ARTICLES ================= */}
                        {type === 'articles' && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.title} <span className="text-red-500">*</span></label>
                                    <input type="text" name="title" value={formData.title} onChange={handleChange} onBlur={handleBlur} placeholder={t.phTitle} className={`w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-brand-gold/50 ${isRTL ? 'text-right font-tajawal' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.excerpt} <span className="text-red-500">*</span></label>
                                    <textarea name="excerpt" value={formData.excerpt} onChange={handleChange} rows="3" placeholder={t.excerpt} className={`w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50 ${isRTL ? 'text-right font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}></textarea>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.body} <span className="text-red-500">*</span></label>
                                    <MarkdownEditor id="body-editor" value={formData.body || ''} onChange={(v) => setFormData(prev => ({ ...prev, body: v }))} rows={15} isRTL={isRTL} />
                                    <div className="flex justify-between items-center mt-2 text-xs text-gray-400"><span>Markdown Supported</span><span className="flex items-center gap-1 text-brand-gold"><Sparkles className="w-3 h-3"/> {formData.readTime} min read (Auto)</span></div>
                                </div>
                            </>
                        )}

                        {/* ================= NEWS ================= */}
                        {type === 'news' && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-orange-600 uppercase mb-2">{t.headline} <span className="text-red-500">*</span></label>
                                    <input type="text" name="headline" value={formData.headline} onChange={handleChange} onBlur={handleBlur} placeholder={t.phHeadline} className={`w-full p-4 bg-orange-50/50 border border-orange-100 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${isRTL ? 'text-right font-tajawal' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.source}</label>
                                    <input type="text" name="source" value={formData.source} onChange={handleChange} placeholder={t.phSource} className={`w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${isRTL ? 'text-right' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.shortDesc} <span className="text-red-500">*</span></label>
                                    <textarea name="shortDescription" value={formData.shortDescription} onChange={handleChange} rows="3" className={`w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${isRTL ? 'text-right font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}></textarea>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.fullContent}</label>
                                    <MarkdownEditor id="body-editor" value={formData.body || ''} onChange={(v) => setFormData(prev => ({ ...prev, body: v }))} rows={10} isRTL={isRTL} />
                                </div>
                            </>
                        )}

                        {/* ================= RESEARCH ================= */}
                        {type === 'research' && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-blue-700 uppercase mb-2">{t.researchTitle} <span className="text-red-500">*</span></label>
                                    <input type="text" name="researchTitle" value={formData.researchTitle} onChange={handleChange} onBlur={handleBlur} className={`w-full p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${isRTL ? 'text-right font-tajawal' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.authors} <span className="text-red-500">*</span></label>
                                        <input type="text" name="authors" value={formData.authors} onChange={handleChange} onBlur={handleBlur} placeholder={t.phName} className={`w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${isRTL ? 'text-right' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.institution}</label>
                                        <input type="text" name="institution" value={formData.institution} onChange={handleChange} className={`w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${isRTL ? 'text-right' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.abstract} <span className="text-red-500">*</span></label>
                                    <textarea name="abstract" value={formData.abstract} onChange={handleChange} rows="6" placeholder={t.phAbstract} className={`w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${isRTL ? 'text-right font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}></textarea>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">{t.doi}</label>
                                    <div className="relative">
                                        <LinkIcon className="absolute left-3 top-3.5 w-4 h-4 text-gray-400" />
                                        <input type="text" name="doi" value={formData.doi} onChange={handleChange} className="w-full pl-10 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* --- RIGHT COLUMN: META --- */}
                <div className="space-y-6">
                    <PublishPanel value={pub} onChange={setPub} />
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-4">
                        <h4 className="font-bold text-brand-brown-dark text-sm border-b border-gray-100 pb-2">Search &amp; Sharing</h4>
                        <div>
                            <label htmlFor="seoTitle" className="block text-xs font-bold text-gray-400 uppercase mb-1">Search title <span className="font-normal normal-case">(optional)</span></label>
                            <input id="seoTitle" name="seoTitle" maxLength={70} value={formData.seoTitle || ''} onChange={handleChange} placeholder="Defaults to the title" className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                        </div>
                        <div>
                            <label htmlFor="seoDescription" className="block text-xs font-bold text-gray-400 uppercase mb-1">Search description <span className="font-normal normal-case">(optional)</span></label>
                            <textarea id="seoDescription" name="seoDescription" maxLength={160} rows={3} value={formData.seoDescription || ''} onChange={handleChange} placeholder="One or two sentences shown on Google and when shared on WhatsApp" className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            <p className="mt-1 text-[11px] text-gray-400">{(formData.seoDescription || '').length}/160</p>
                        </div>
                        {type !== 'research' && (
                            <div>
                                <label htmlFor="imageAlt" className="block text-xs font-bold text-gray-400 uppercase mb-1">Image description <span className="font-normal normal-case">(for screen readers)</span></label>
                                <input id="imageAlt" name="imageAlt" maxLength={140} value={formData.imageAlt || ''} onChange={handleChange} placeholder="Describe what the image shows" className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            </div>
                        )}
                    </div>
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-5">
                        <h4 className="font-bold text-brand-brown-dark text-sm border-b border-gray-100 pb-2">Publishing Meta</h4>
                        
                        <p className="text-[11px] text-gray-400">Visibility is set in the Publishing panel above.</p>

                        {type === 'articles' && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.author} <span className="text-red-500">*</span></label>
                                    <input type="text" name="author" value={formData.author} onChange={handleChange} onBlur={handleBlur} placeholder={t.phName} className={`w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm ${isRTL ? 'text-right' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                                <CustomSelect label={t.category} options={getCategoryOptions()} value={formData.category} onChange={(val) => handleValueChange('category', val)} placeholder="Select..." dir={isRTL ? 'rtl' : 'ltr'} />
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.tags}</label>
                                    <input type="text" name="tags" value={formData.tags} onChange={handleChange} placeholder={t.phTags} className={`w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm ${isRTL ? 'text-right' : ''}`} dir={isRTL ? 'rtl' : 'ltr'} />
                                </div>
                            </>
                        )}

                        {type === 'news' && (
                            <CustomDatePicker 
                                label={<span>{t.date} <span className="text-red-500">*</span></span>}
                                value={formData.eventDate} 
                                onChange={(val) => handleValueChange('eventDate', val)} 
                                dir={isRTL ? 'rtl' : 'ltr'}
                            />
                        )}

                        {type === 'research' && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.year} <span className="text-red-500">*</span></label>
                                    <input type="number" name="publicationYear" value={formData.publicationYear} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm" />
                                </div>
                                <CustomSelect label={t.type} options={getResearchTypeOptions()} value={formData.researchType} onChange={(val) => handleValueChange('researchType', val)} placeholder="Select..." dir={isRTL ? 'rtl' : 'ltr'} />
                            </>
                        )}
                    </div>

                    {/* File Upload */}
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                        <label className="block text-xs font-bold text-brand-brown mb-3 uppercase">
                            {type === 'research' ? t.pdfReq : t.imgReq}
                        </label>
                        
                        {/* Current File Display */}
                        {existingFileUrl && !mainFile && (
                            <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex items-center gap-3 mb-4">
                                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-green-600 flex-shrink-0">
                                    <Check className="w-4 h-4" />
                                </div>
                                <div className="flex-grow min-w-0">
                                    <p className="font-bold text-green-700 text-xs">Current File Active</p>
                                    {type !== 'research' && (
                                        <div className="relative w-full h-20 mt-2 rounded overflow-hidden">
                                            <Image src={existingFileUrl} alt="Current" fill className="object-cover" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-colors min-h-[150px] ${mainFile ? 'bg-blue-50 border-blue-300' : 'bg-gray-50 border-gray-200 hover:border-brand-gold'}`}>
                            {mainFile ? (
                                <div className="w-full relative">
                                    {filePreview ? (
                                        <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-2 shadow-sm"><Image src={filePreview} alt="Preview" fill className="object-cover" /></div>
                                    ) : (
                                        <FileText className="w-12 h-12 text-blue-600 mx-auto mb-2" />
                                    )}
                                    <p className="text-xs font-bold truncate px-2 text-brand-brown-dark">{mainFile.name}</p>
                                    <button type="button" onClick={removeNewFile} className="mt-3 text-red-500 text-xs font-bold hover:underline">Remove New File</button>
                                </div>
                            ) : (
                                <div className="relative w-full">
                                    <UploadCloud className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                                    <p className="text-sm text-gray-500 font-bold">Replace File</p>
                                    <p className="text-xs text-gray-400 mt-1">{type === 'research' ? 'PDF only' : 'JPG, PNG, WEBP, SVG'}</p>
                                    <input type="file" accept={type === 'research' ? "application/pdf" : "image/jpeg, image/png, image/webp"} onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                                </div>
                            )}
                        </div>
                        {isSubmitting && mainFile && (
                            <div className="mt-4 w-full bg-gray-200 rounded-full h-1.5 overflow-hidden"><div className="bg-brand-gold h-full transition-all duration-300" style={{width: `${uploadProgress}%`}}></div></div>
                        )}
                    </div>
                </div>
            </form>
        </div>
    );
}
