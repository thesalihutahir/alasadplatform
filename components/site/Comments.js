"use client";

// Comments under a published item (any collection the database rules allow): anyone may post; admins moderate.
import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { MessageCircle, Send } from 'lucide-react';
import { db } from '@/lib/firebase';
import { reportComment } from '@/lib/reportComment';

export default function Comments({ col, postId, isArabic }) {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [authorName, setAuthorName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        // FIX: Order by createdAtClient so new comments show instantly and reliably
        const q = query(collection(db, col, postId, "comments"), orderBy("createdAtClient", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, [col, postId]);

    const handlePostComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || !authorName.trim()) return;
        setIsSubmitting(true);
        try {
            // FIX: Add createdAtClient for immediate ordering, keep serverTimestamp too
            const ref = await addDoc(collection(db, col, postId, "comments"), { 
                text: newComment, 
                author: authorName, 
                createdAt: serverTimestamp(),
                createdAtClient: Date.now()
            });
            reportComment(col, postId, ref);
            setNewComment('');
        } catch (error) { console.error("Error posting comment:", error); } 
        finally { setIsSubmitting(false); }
    };

    return (
        <div dir={isArabic ? 'rtl' : 'ltr'} lang={(isArabic ? 'rtl' : 'ltr') === 'rtl' ? 'ar' : undefined}>
            <h3 className={`font-agency text-[21px] text-brand-brown-dark mb-3 flex items-center gap-2 md:text-2xl ${isArabic ? 'font-tajawal' : ''}`}>
                <MessageCircle className="w-5 h-5 text-brand-gold" /> {isArabic ? 'التعليقات' : 'Discussion'}
            </h3>

            {/* Comment Form */}
            <form onSubmit={handlePostComment} className="mb-6">
                <div className="flex flex-col gap-4 mb-4">
                    <input 
                        type="text" 
                        value={authorName} 
                        onChange={(e) => setAuthorName(e.target.value)} 
                        placeholder={isArabic ? "الاسم" : "Your Name"} 
                        className={`w-full md:w-1/3 bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors ${isArabic ? 'font-arabic' : ''}`} 
                        required 
                    />
                    <textarea 
                        value={newComment} 
                        onChange={(e) => setNewComment(e.target.value)} 
                        placeholder={isArabic ? "شارك برأيك..." : "Join the conversation..."} 
                        rows="4"
                        className={`w-full bg-brand-sand border border-transparent rounded-2xl px-4 py-3 focus:bg-white text-sm focus:outline-none focus:border-brand-gold/50 transition-colors resize-y min-h-[100px] ${isArabic ? 'font-arabic' : ''}`} 
                        required
                    ></textarea>
                </div>
                <div className={`flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button type="submit" disabled={isSubmitting} className="bg-brand-brown-dark text-white px-8 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider hover:bg-brand-gold transition-colors flex items-center gap-2 disabled:opacity-50">
                        {isSubmitting ? 'Posting...' : <>{isArabic ? 'إرسال' : 'Post Comment'} <Send className={`w-3.5 h-3.5 ${isArabic ? 'rotate-180' : ''}`} /></>}
                    </button>
                </div>
            </form>

            {/* Comments List */}
            <div className="space-y-6">
                {comments.length > 0 ? (
                    comments.map(comment => (
                        <div key={comment.id} className="flex gap-4">
                            <div className="w-10 h-10 rounded-full bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center text-brand-gold font-bold text-sm flex-shrink-0 uppercase">
                                {comment.author.charAt(0)}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-brand-brown-dark text-sm">{comment.author}</span>
                                </div>
                                <p className={`text-gray-600 text-sm leading-relaxed ${isArabic ? 'font-arabic' : 'font-lato'}`}>{comment.text}</p>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <p className="text-gray-400 text-sm italic">{isArabic ? "كن أول من يعلق!" : "Be the first to share your thoughts."}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
