"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { deleteDoc } from '@/lib/adminWrites';
import { onSnapshot } from '@/lib/adminReads';
// Global Modal & Loader
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal';

import StatusBadge from '@/components/admin/StatusBadge';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { 
    PlusCircle, Search, Edit, Trash2, 
    FileText, Bell, BookOpen, 
    Filter, X, ArrowUpDown, Calendar,
    Globe, ChevronDown, Check, Eye, User, Layers
} from 'lucide-react';

export default function ManageBlogsPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('articles'); 
    const [isLoading, setIsLoading] = useState(true);
    const [contentList, setContentList] = useState([]);
    
    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [languageFilter, setLanguageFilter] = useState('All'); 
    const [statusFilter, setStatusFilter] = useState('All');
    const [visible, setVisible] = useState(20); // simple paging: show 20 at a time
    const [sortOrder, setSortOrder] = useState('desc');

    // Modal State
    const [viewItem, setViewItem] = useState(null);

    // Helper: Auto-Detect Arabic
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    // Helper: Format Date
    const formatDate = (timestamp) => {
        if (!timestamp) return <span className="text-gray-300 italic">...</span>;
        
        let date;
        // Handle Firestore Timestamp (has toDate method)
        if (typeof timestamp.toDate === 'function') {
            date = timestamp.toDate();
        } 
        // Handle Firestore object serialization (has seconds property)
        else if (timestamp.seconds) {
            date = new Date(timestamp.seconds * 1000);
        } 
        // Handle standard Date strings or objects
        else {
            date = new Date(timestamp);
        }

        // Safety check for invalid dates
        if (isNaN(date.getTime())) return <span className="text-gray-300 italic">Invalid Date</span>;

        return new Intl.DateTimeFormat('en-NG', {
            day: 'numeric', month: 'short', year: 'numeric'
        }).format(date);
    };

    // 1. FETCH DATA BASED ON TAB
    useEffect(() => {
        setIsLoading(true);
        const collectionName = activeTab; 
        
        const q = query(collection(db, collectionName), orderBy("createdAt", "desc"));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setContentList(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [activeTab]);

    // 2. PROCESS CONTENT
    const filteredContent = contentList.filter(item => {
        const title = item.title || item.headline || item.researchTitle || '';
        const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase());
        
        const itemLang = item.language || 'English'; 
        const matchesLanguage = languageFilter === 'All' || itemLang === languageFilter;

        const matchesStatus = statusFilter === 'All' || (item.status || 'Published') === statusFilter;

        return matchesSearch && matchesLanguage && matchesStatus;
    }).sort((a, b) => {
        // Robust Date Parser for Sorting
        const getDate = (d) => {
            if (!d) return new Date(0); // Default to epoch if missing
            if (typeof d.toDate === 'function') return d.toDate();
            if (d.seconds) return new Date(d.seconds * 1000);
            return new Date(d);
        };

        const dateA = getDate(a.createdAt);
        const dateB = getDate(b.createdAt);
        
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });
    
    // 3. DELETE ACTION
    const handleDelete = (id) => {
        showConfirm({
            title: "Move to Trash?",
            message: "It will be moved to the Trash, where it can be restored for 30 days.",
            type: 'danger',
            confirmText: "Move to Trash",
            cancelText: "Cancel",
            onConfirm: async () => {
                try {
                    await deleteDoc(doc(db, activeTab, id));
                    showSuccess({ title: "Moved to Trash", message: "You can restore it from the Trash page within 30 days.", confirmText: "Okay" });
                    if(viewItem) setViewItem(null); // Close modal if open
                } catch (error) {
                    console.error("Delete error:", error);
                    showError({ title: "Could not delete", message: error.message || "Failed to delete." });
                }
            }
        });
    };

    // 4. EDIT ACTION
    const handleEdit = (id) => {
        router.push(`/admin/blogs/edit/${id}?type=${activeTab}`);
    };

    const statusOptions = [
        { value: 'All', label: 'All status' },
        { value: 'Published', label: 'Published' },
        { value: 'Draft', label: 'Draft' },
        { value: 'Scheduled', label: 'Scheduled' },
    ];

    const languageOptions = [
        { value: "All", label: "All Langs" },
        { value: "English", label: "English" },
        { value: "Hausa", label: "Hausa" },
        { value: "Arabic", label: "Arabic" }
    ];
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Articles & Publications" subtitle="Manage articles, news and research. Tap any item for details." count={contentList.length}>
                <AdminButton href="/admin/blogs/new" icon={PlusCircle}>Create new</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'articles', label: 'Articles', icon: FileText }, { id: 'news', label: 'News', icon: Bell }, { id: 'research', label: 'Research', icon: BookOpen }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setVisible(20); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder={`Search ${activeTab}…`}
                sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((x) => (x === 'desc' ? 'asc' : 'desc'))}>
                <div className="w-32"><CustomSelect options={languageOptions} value={languageFilter} onChange={setLanguageFilter} icon={Globe} placeholder="Language" /></div>
                <div className="w-32 hidden sm:block"><CustomSelect options={statusOptions} value={statusFilter} onChange={setStatusFilter} icon={Filter} placeholder="Status" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : filteredContent.length === 0 ? (
                <AdminEmpty icon={FileText} title="Nothing found" text={searchTerm ? 'Try another search or filter.' : 'Create the first one.'}>
                    {!searchTerm && <AdminButton href="/admin/blogs/new" icon={PlusCircle}>Create new</AdminButton>}
                </AdminEmpty>
            ) : (
                <>
                    <AdminList>
                        {filteredContent.slice(0, visible).map((item) => {
                            const title = item.title || item.headline || item.researchTitle || 'Untitled';
                            return (
                                <AdminRow key={item.id} shape={activeTab === 'research' ? 'square' : 'wide'} icon={activeTab === 'research' ? BookOpen : FileText}
                                    image={activeTab === 'research' ? undefined : (item.featuredImage || item.coverImage)}
                                    title={title} meta={[item.author, fmtDate(item.createdAt)].filter(Boolean).join(' · ')}
                                    chips={[item.language || 'English', item.category || item.researchType]}
                                    status={item.status && item.status !== 'Published' ? <StatusBadge status={item.status} publishAt={item.publishAt} /> : null}
                                    onOpen={() => setViewItem(item)}
                                    actions={<>
                                        <RowAction icon={Edit} label="Edit" onClick={() => handleEdit(item.id)} />
                                        <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => handleDelete(item.id)} />
                                    </>} />
                            );
                        })}
                    </AdminList>
                    {visible < filteredContent.length && (
                        <div className="text-center"><AdminButton tone="light" onClick={() => setVisible((n) => n + 20)}>Show more ({filteredContent.length - visible} left)</AdminButton></div>
                    )}
                </>
            )}

            <InfoSheet open={!!viewItem} onClose={() => setViewItem(null)} shape="wide"
                image={activeTab === 'research' ? undefined : (viewItem?.featuredImage || viewItem?.coverImage)}
                kicker={activeTab === 'research' ? 'Research' : activeTab === 'news' ? 'News' : 'Article'}
                title={viewItem ? (viewItem.title || viewItem.headline || viewItem.researchTitle) : ''}
                chips={[viewItem?.language || 'English', viewItem?.category || viewItem?.researchType, viewItem?.status || 'Published']}
                facts={viewItem ? [
                    { label: 'Author', value: viewItem.author },
                    { label: 'Created', value: fmtDate(viewItem.createdAt, true) },
                    { label: 'Event date', value: viewItem.eventDate },
                    { label: 'Views', value: viewItem.views },
                ] : []}
                description={viewItem ? (viewItem.excerpt || viewItem.shortDescription || viewItem.abstract || String(viewItem.body || viewItem.content || '').replace(/[#*_>`]/g, '').slice(0, 600)) : ''}
                siteHref={viewItem ? `/blogs/read/${viewItem.id}` : undefined}
                actions={viewItem ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(viewItem.id) },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => handleDelete(viewItem.id) },
                ] : []} />
        </div>
    );
}
