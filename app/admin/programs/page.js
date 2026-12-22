"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
// Firebase
import { db } from '@/lib/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { deleteDoc } from '@/lib/adminWrites';
import { onSnapshot } from '@/lib/adminReads';
// Context
import { useModal } from '@/context/ModalContext';
import LogoReveal from '@/components/logo-reveal'; 

import CustomSelect from '@/components/CustomSelect';
import StatusBadge from '@/components/admin/StatusBadge';
import { AdminTitle, AdminButton, AdminToolbar, AdminList, AdminRow, RowAction, AdminEmpty, AdminLoading, InfoSheet } from '@/components/admin/kit';
import { 
    PlusCircle, Search, Edit, Trash2, Users, Target, Loader2, AlertTriangle, 
    X, Eye, Calendar, MapPin, FileText, Layers, Filter, Activity, 
    ChevronDown, Check
} from 'lucide-react';

export default function ManageProgramsPage() {
    const { showSuccess, showConfirm, showError } = useModal();
    const router = useRouter();

    // --- STATE ---
    const [programs, setPrograms] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('All');
    const [pillarFilter, setPillarFilter] = useState('All'); 
    const [searchTerm, setSearchTerm] = useState('');

    // Modal States
    const [viewProgram, setViewProgram] = useState(null); 

    // Options for Filters
    const statusOptions = [
        { value: "All", label: "All Statuses" },
        { value: "Active", label: "Active" },
        { value: "Upcoming", label: "Upcoming" },
        { value: "Completed", label: "Completed" },
        { value: "Paused", label: "Paused" }
    ];

    const pillarOptions = [
        { value: "All", label: "All Pillars" },
        { value: "Educational Support", label: "Education" },
        { value: "Community Development", label: "Community" },
        { value: "Training & Innovation", label: "Innovation" }
    ];

    // 1. Fetch Programs
    useEffect(() => {
        setIsLoading(true);
        const q = query(collection(db, "programs"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setPrograms(data);
            setIsLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // 2. Handle Delete
    const confirmDelete = (id) => {
        showConfirm({
            title: 'Move to Trash?', type: 'danger', confirmText: 'Move to Trash', cancelText: 'Cancel',
            message: 'The programme leaves the website immediately and can be restored from the Trash for 30 days.',
            onConfirm: async () => {
                try {
                    await deleteDoc(doc(db, 'programs', id));
                    setViewProgram(null);
                    showSuccess({ title: 'Moved to Trash', message: 'You can restore it from the Trash page within 30 days.' });
                } catch (error) {
                    console.error('Error deleting program:', error);
                    showError('Failed to delete program.');
                }
            },
        });
    };

    // Filter Logic
    const filteredPrograms = programs.filter(p => {
        const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
        const matchesPillar = pillarFilter === 'All' || p.category === pillarFilter;
        const matchesSearch = p.title?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesStatus && matchesPillar && matchesSearch;
    });

    const formatDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };
return (
        <div className="space-y-4 max-w-7xl mx-auto pb-12">
            <AdminTitle title="Programs" subtitle="Manage programmes under each pillar. Tap any programme for details." count={programs.length}>
                <AdminButton href="/admin/programs/new" icon={PlusCircle}>New programme</AdminButton>
            </AdminTitle>

            <AdminToolbar search={searchTerm} onSearch={setSearchTerm} placeholder="Search programmes…">
                <div className="w-36"><CustomSelect options={pillarOptions} value={pillarFilter} onChange={setPillarFilter} icon={Layers} placeholder="Pillar" /></div>
                <div className="w-36"><CustomSelect options={statusOptions} value={statusFilter} onChange={setStatusFilter} icon={Filter} placeholder="Status" /></div>
            </AdminToolbar>

            {isLoading ? <AdminLoading /> : filteredPrograms.length === 0 ? (
                <AdminEmpty icon={Target} title="No programmes found" text={searchTerm ? 'Try another search or filter.' : 'Add the first programme.'}>
                    {!searchTerm && <AdminButton href="/admin/programs/new" icon={PlusCircle}>New programme</AdminButton>}
                </AdminEmpty>
            ) : (
                <AdminList>
                    {filteredPrograms.map((p) => (
                        <AdminRow key={p.id} shape="wide" icon={Target} image={p.coverImage} title={p.title}
                            meta={[p.location, formatDate(p.createdAt)].filter(Boolean).join(' · ')}
                            chips={[p.category]} status={<StatusBadge status={p.status || 'Draft'} />}
                            onOpen={() => setViewProgram(p)}
                            actions={<>
                                <RowAction icon={Edit} label="Edit" onClick={() => router.push(`/admin/programs/edit/${p.id}`)} />
                                <RowAction icon={Trash2} label="Move to trash" tone="danger" onClick={() => confirmDelete(p.id)} />
                            </>} />
                    ))}
                </AdminList>
            )}

            <InfoSheet open={!!viewProgram} onClose={() => setViewProgram(null)} shape="wide" image={viewProgram?.coverImage}
                kicker="Programme" title={viewProgram?.title} chips={[viewProgram?.category, viewProgram?.status]}
                facts={viewProgram ? [
                    { label: 'Location', value: viewProgram.location },
                    { label: 'Beneficiaries', value: viewProgram.beneficiaries },
                    { label: 'Created', value: formatDate(viewProgram.createdAt) },
                ] : []}
                description={viewProgram?.excerpt}
                siteHref={viewProgram ? `/programs/${viewProgram.id}` : undefined}
                actions={viewProgram ? [
                    { label: 'Edit', icon: Edit, tone: 'primary', onClick: () => router.push(`/admin/programs/edit/${viewProgram.id}`) },
                    { label: 'Trash', icon: Trash2, tone: 'danger', onClick: () => confirmDelete(viewProgram.id) },
                ] : []} />
        </div>
    );
}
