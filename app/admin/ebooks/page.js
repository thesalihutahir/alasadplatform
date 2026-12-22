"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc, where } from 'firebase/firestore';
import { deleteDoc, writeBatch } from '@/lib/adminWrites';
import { onSnapshot, getDocs } from '@/lib/adminReads';
// Global Modal & Loader
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal'; 

import StatusBadge from '@/components/admin/StatusBadge';
import CustomSelect from '@/components/CustomSelect';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, GroupCard, AdminEmpty, AdminLoading, InfoSheet, fmtDate } from '@/components/admin/kit';
import { 
    PlusCircle, Search, Edit, Trash2, Book, Library, 
    FileText, Download, Loader2, Filter, X, ArrowUpDown, 
    CalendarClock, Info, ChevronDown, Check
} from 'lucide-react';

export default function ManageEbooksPage() {
    const router = useRouter();
    const { showSuccess, showConfirm, showError } = useModal(); 

    const [activeTab, setActiveTab] = useState('books'); 
    const [isLoading, setIsLoading] = useState(true);

    // Data State
    const [books, setBooks] = useState([]);
    const [collections, setCollections] = useState([]);

    // Modal State
    const [selectedCollection, setSelectedCollection] = useState(null);
    const [selectedBook, setSelectedBook] = useState(null);

    // Filter & Sort State
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All'); 
    const [sortOrder, setSortOrder] = useState('desc'); 

    // Helper: Auto-Detect Arabic
    const getDir = (text) => {
        if (!text) return 'ltr';
        const arabicPattern = /[\u0600-\u06FF]/;
        return arabicPattern.test(text) ? 'rtl' : 'ltr';
    };

    // Helper: Format Date
    const formatUploadTime = (timestamp) => {
        if (!timestamp) return <span className="text-gray-300 italic">Processing...</span>;
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return new Intl.DateTimeFormat('en-NG', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: 'numeric', minute: 'numeric', hour12: true
        }).format(date).replace(',', '').replace(' at', ' •');
    };

    // 1. FETCH DATA
    useEffect(() => {
        setIsLoading(true);

        const qBooks = query(collection(db, "ebooks"), orderBy("createdAt", "desc"));
        const unsubBooks = onSnapshot(qBooks, (snapshot) => {
            setBooks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        const qCollections = query(collection(db, "ebook_collections"), orderBy("createdAt", "desc"));
        const unsubCollections = onSnapshot(qCollections, (snapshot) => {
            setCollections(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setIsLoading(false);
        });

        return () => {
            unsubBooks();
            unsubCollections();
        };
    }, []);

    // 2. PROCESS CONTENT
    const getProcessedContent = () => {
        const term = searchTerm.toLowerCase();
        let content = [];

        if (activeTab === 'books') {
            content = books.filter(book => {
                const matchesSearch = 
                    book.title.toLowerCase().includes(term) || 
                    (book.collection && book.collection.toLowerCase().includes(term));
                const matchesCategory = categoryFilter === 'All' || book.language === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        } else {
            const collectionsWithCounts = collections.map(col => ({
                ...col,
                realCount: books.filter(b => b.collection === col.title).length
            }));
            content = collectionsWithCounts.filter(col => {
                const matchesSearch = col.title.toLowerCase().includes(term);
                const matchesCategory = categoryFilter === 'All' || col.category === categoryFilter;
                return matchesSearch && matchesCategory;
            });
        }

        return content.sort((a, b) => {
            const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
            const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });
    };

    const filteredContent = getProcessedContent();
    const totalItems = filteredContent.length;

    // 3. ACTIONS
    const handleDelete = (id, type) => {
        const message = type === 'collection' 
            ? "Warning: Deleting this collection will NOT delete the books inside it (they will become 'Standalone'). Continue?"
            : "Move this book to the Trash? It leaves the public website immediately and can be restored for 30 days.";

        showConfirm({
            title: `Delete ${type === 'collection' ? 'Collection' : 'Book'}?`,
            message: message,
            confirmText: "Yes, Delete",
            cancelText: "Cancel",
            type: 'danger', 
            onConfirm: async () => {
                try {
                    if (type === 'book') await deleteDoc(doc(db, "ebooks", id));
                    else {
                        await deleteDoc(doc(db, "ebook_collections", id));
                        setSelectedCollection(null);
                    }
                    showSuccess({ title: "Deleted!", message: "Item deleted successfully.", confirmText: "Okay" });
                } catch (error) {
                    console.error("Error deleting:", error);
                    showError("Failed to delete.");
                }
            }
        });
    };

    const handleDeleteCollection = (targetCollection) => {
        showConfirm({
            title: "Move ENTIRE Collection to Trash?",
            message: `DANGER: This will move the collection "${targetCollection.title}" AND ALL ${targetCollection.realCount} books inside it to the Trash. Everything can be restored for 30 days.`,
            confirmText: "Yes, Delete Everything",
            cancelText: "Cancel",
            type: 'danger',
            onConfirm: async () => {
                try {
                    const q = query(collection(db, "ebooks"), where("collection", "==", targetCollection.title));
                    const snapshot = await getDocs(q);

                    const batch = writeBatch(db);
                    const colRef = doc(db, "ebook_collections", targetCollection.id);
                    batch.delete(colRef);

                    snapshot.docs.forEach((doc) => {
                        batch.delete(doc.ref);
                    });

                    await batch.commit();

                    setSelectedCollection(null);
                    showSuccess({ title: "Collection Deleted", message: "The collection and all its books were deleted.", confirmText: "Done" });

                } catch (error) {
                    console.error("Error deleting collection:", error);
                    showError("Failed to delete collection.");
                }
            }
        });
    };

    const handleEdit = (id, type) => {
        router.push(type === 'collection' ? `/admin/ebooks/collections/edit/${id}` : `/admin/ebooks/edit/${id}`);
    };

    const handleQuickView = (item) => {
        showSuccess({
            title: "Book Info",
            message: (
                <div className="text-left space-y-3 mt-2 text-sm">
                    <div dir={getDir(item.title)}>
                        <p className="text-xs font-bold text-gray-400 uppercase">Title</p>
                        <p className="font-bold text-brand-brown-dark">{item.title}</p>
                    </div>
                    {item.collection && (
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Collection</p>
                            <p className="font-medium">{item.collection}</p>
                        </div>
                    )}
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase">Uploaded On</p>
                        <p className="font-medium">{formatUploadTime(item.createdAt)}</p>
                    </div>
                    {item.fileSize && (
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">File Size</p>
                            <p className="font-medium">{item.fileSize}</p>
                        </div>
                    )}
                </div>
            ),
            confirmText: "Close"
        });
    };

    const categoryOptions = [
        { value: "All", label: "All Categories" },
        { value: "English", label: "English" },
        { value: "Hausa", label: "Hausa" },
        { value: "Arabic", label: "Arabic" }
    ];
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="eBooks" subtitle="Manage books, PDFs and collections. Tap any book for details." count={totalItems}>
                <AdminButton href="/admin/ebooks/collections/new" tone="light" icon={Library}>New collection</AdminButton>
                <AdminButton href="/admin/ebooks/new" icon={PlusCircle}>Upload book</AdminButton>
            </AdminTitle>

            <AdminToolbar
                tabs={[{ id: 'books', label: 'Books', icon: Book, count: books.length }, { id: 'collections', label: 'Collections', icon: Library, count: collections.length }]}
                activeTab={activeTab} onTab={(id) => { setActiveTab(id); setSearchTerm(''); }}
                search={searchTerm} onSearch={setSearchTerm} placeholder="Search books or collections…"
                sortDesc={sortOrder === 'desc'} onSort={() => setSortOrder((x) => (x === 'desc' ? 'asc' : 'desc'))}>
                <div className="w-40"><CustomSelect options={categoryOptions} value={categoryFilter} onChange={setCategoryFilter} icon={Filter} placeholder="Language" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : activeTab === 'books' ? (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={Book} title="No books found" text={searchTerm ? 'Try another search or language.' : 'Upload the first book.'}>
                        {!searchTerm && <AdminButton href="/admin/ebooks/new" icon={PlusCircle}>Upload book</AdminButton>}
                    </AdminEmpty>
                ) : (
                    <AdminList>
                        {filteredContent.map((book) => (
                            <AdminRow key={book.id} shape="book" icon={Book} image={book.coverUrl}
                                title={book.title} meta={[book.author, book.collection].filter(Boolean).join(' · ') || fmtDate(book.createdAt)}
                                chips={[book.language, book.access]} status={book.status && book.status !== 'Published' ? <StatusBadge status={book.status} publishAt={book.publishAt} /> : null}
                                onOpen={() => setSelectedBook(book)}
                                actions={<>
                                    <RowAction icon={Edit} label="Edit" onClick={() => handleEdit(book.id, 'book')} />
                                    <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => handleDelete(book.id, 'book')} />
                                </>} />
                        ))}
                    </AdminList>
                )
            ) : (
                filteredContent.length === 0 ? (
                    <AdminEmpty icon={Library} title="No collections found" text="Group related books into a collection.">
                        <AdminButton href="/admin/ebooks/collections/new" icon={Library}>New collection</AdminButton>
                    </AdminEmpty>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredContent.map((c) => (
                            <GroupCard key={c.id} shape="book" image={c.cover || c.coverUrl || '/fallback.webp'} title={c.title} kind={c.category} count={c.realCount} onOpen={() => setSelectedCollection(c)} />
                        ))}
                    </div>
                )
            )}

            <InfoSheet open={!!selectedBook} onClose={() => setSelectedBook(null)} shape="book" image={selectedBook?.coverUrl}
                kicker="eBook" title={selectedBook?.title} chips={[selectedBook?.language, selectedBook?.access, selectedBook?.status || 'Published']}
                facts={selectedBook ? [
                    { label: 'Author', value: selectedBook.author },
                    { label: 'Publisher', value: selectedBook.publisher },
                    { label: 'Collection', value: selectedBook.collection || 'None' },
                    { label: 'Pages', value: selectedBook.pages },
                    { label: 'File size', value: selectedBook.fileSize },
                    { label: 'Uploaded', value: fmtDate(selectedBook.createdAt, true) },
                    { label: 'Reads', value: selectedBook.reads },
                    { label: 'Downloads', value: selectedBook.downloads },
                ] : []}
                description={selectedBook?.description}
                siteHref={selectedBook ? `/media/ebooks/read/${selectedBook.id}` : undefined}
                actions={selectedBook ? [
                    (selectedBook.pdfUrl || selectedBook.fileUrl) && { label: 'Open PDF', icon: FileText, href: selectedBook.pdfUrl || selectedBook.fileUrl, external: true, tone: 'sand' },
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedBook.id, 'book') },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedBook.id; setSelectedBook(null); handleDelete(id, 'book'); } },
                ].filter(Boolean) : []} />

            <InfoSheet open={!!selectedCollection} onClose={() => setSelectedCollection(null)} shape="book" image={selectedCollection?.cover || selectedCollection?.coverUrl || '/fallback.webp'}
                kicker="Collection" title={selectedCollection?.title} chips={[selectedCollection?.category, selectedCollection && `${selectedCollection.realCount} books`]}
                facts={selectedCollection ? [{ label: 'Created', value: fmtDate(selectedCollection.createdAt) }] : []}
                description={selectedCollection?.description}
                siteHref={selectedCollection ? `/media/ebooks/collections/${selectedCollection.id}` : undefined}
                actions={selectedCollection ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => handleEdit(selectedCollection.id, 'collection') },
                    { label: 'Delete collection', icon: Trash2, tone: 'danger', onClick: () => { const id = selectedCollection.id; setSelectedCollection(null); handleDelete(id, 'collection'); } },
                    selectedCollection.realCount > 0 && { label: 'Delete all', icon: Trash2, tone: 'danger', onClick: () => handleDeleteCollection(selectedCollection) },
                ].filter(Boolean) : []}>
                {selectedCollection && (
                    <div className="space-y-1.5">
                        <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Books</p>
                        {books.filter((b) => b.collection === selectedCollection.title).length === 0 ? (
                            <p className="bg-white rounded-2xl px-4 py-6 text-center text-[13px] text-gray-400">No books in this collection yet.</p>
                        ) : books.filter((b) => b.collection === selectedCollection.title).map((b, idx) => (
                            <AdminRow key={b.id} shape="book" icon={Book} index={idx + 1} image={b.coverUrl} title={b.title} meta={b.author || fmtDate(b.createdAt)}
                                onOpen={() => { setSelectedCollection(null); setSelectedBook(b); }}
                                actions={<RowAction icon={Edit} label="Edit" onClick={() => handleEdit(b.id, 'book')} />} />
                        ))}
                    </div>
                )}
            </InfoSheet>
        </div>
    );
}
