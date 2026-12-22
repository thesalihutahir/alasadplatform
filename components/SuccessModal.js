"use client";

import React, { useEffect, useRef } from 'react';
import { Check, AlertTriangle, Trash2 } from 'lucide-react';

export default function SuccessModal({ 
    isOpen, 
    onClose, 
    type = 'success', 
    title, 
    message, 
    onConfirm, 
    onCancel, 
    confirmText = "Continue", 
    cancelText
}) {
    const confirmRef = useRef(null);

    // Keyboard: Escape closes, and the primary button receives focus.
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') (onCancel || onClose)?.(); };
        window.addEventListener('keydown', onKey);
        confirmRef.current?.focus();
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onCancel, onClose]);

    if (!isOpen) return null;

    const isDanger = type === 'danger';
    const isError = type === 'error' || type === 'warning';
    const tone = isDanger
        ? { ring: 'bg-red-50 text-red-500', btn: 'bg-red-600 hover:bg-red-700', Icon: Trash2 }
        : isError
        ? { ring: 'bg-amber-50 text-amber-600', btn: 'bg-[#432e16] hover:bg-[#d17600]', Icon: AlertTriangle }
        : { ring: 'bg-[#d17600]/10 text-[#d17600]', btn: 'bg-[#d17600] hover:bg-[#432e16]', Icon: Check };
    const Icon = tone.Icon;

    return (
        <div role={isError || isDanger ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-message"
            className="ui-fade fixed inset-0 z-[500] flex items-end sm:items-center justify-center bg-[#2a1c0c]/55 backdrop-blur-[2px] sm:p-4"
            onMouseDown={(e) => { if (e.target === e.currentTarget) (onCancel || onClose)?.(); }}>
            <div className="ui-sheet bg-white w-full sm:max-w-[380px] rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden">
                <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-gray-200 sm:hidden" aria-hidden="true" />
                <div className="px-6 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-6 text-center">
                    <div className={`mx-auto flex items-center justify-center w-14 h-14 rounded-2xl mb-4 ${tone.ring}`}>
                        <Icon className="w-6 h-6" strokeWidth={2.5} />
                    </div>
                    <h3 id="modal-title" className="font-agency text-[24px] leading-tight text-[#432e16] mb-1.5">
                        {title || 'Done'}
                    </h3>
                    <div id="modal-message" className="font-lato text-[13.5px] text-gray-500 leading-relaxed mb-6">
                        {message || 'Action completed successfully.'}
                    </div>
                    <div className="flex gap-2.5">
                        {cancelText && (
                            <button type="button" onClick={onCancel || onClose}
                                className="ui-press flex-1 h-12 rounded-full bg-[#F8F6F2] text-[#432e16] font-bold text-[13.5px] hover:bg-gray-100 transition-colors">
                                {cancelText}
                            </button>
                        )}
                        <button type="button" ref={confirmRef} onClick={onConfirm || onClose}
                            className={`ui-press flex-1 h-12 rounded-full text-white font-bold text-[13.5px] transition-colors ${tone.btn}`}>
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
