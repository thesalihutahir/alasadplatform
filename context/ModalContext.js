"use client";

import React, { createContext, useContext, useState } from 'react';
import SuccessModal from '@/components/SuccessModal';

const ModalContext = createContext();

export function ModalProvider({ children }) {
    const [modalConfig, setModalConfig] = useState({
        isOpen: false,
        type: 'success', // 'success' or 'danger'
        title: '',
        message: '',
        confirmText: 'Continue',
        cancelText: 'Cancel', // New prop
        onConfirm: null,
        onCancel: null, // New prop
    });

    const closeModal = () => {
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
    };

    // 1. Existing Success Modal
    const showSuccess = ({ title, message, confirmText, onConfirm, cancelText, onCancel }) => {
        setModalConfig({
            isOpen: true,
            type: 'success',
            title,
            message,
            confirmText: confirmText || "Continue",
            cancelText: cancelText || null, // optional second button, for example "Add another"
            onCancel: cancelText ? () => { onCancel?.(); closeModal(); } : null,
            onConfirm: () => {
                if (onConfirm) onConfirm();
                closeModal();
            }
        });
    };

    // 2. NEW: Confirm/Delete Modal
    const showConfirm = ({ title, message, confirmText = "Confirm", cancelText = "Cancel", onConfirm, type = 'danger' }) => {
        setModalConfig({
            isOpen: true,
            type, // usually 'danger' for deletes
            title,
            message,
            confirmText,
            cancelText,
            onConfirm: () => {
                if (onConfirm) onConfirm();
                closeModal();
            },
            onCancel: closeModal // Default cancel just closes
        });
    };

    // 3. Error / notice dialog (replaces the browser's alert())
    const showError = (input) => {
        const cfg = typeof input === 'string' ? { message: input } : (input || {});
        setModalConfig({
            isOpen: true,
            type: 'error',
            onCancel: null,
            title: cfg.title || 'Something went wrong',
            message: cfg.message || 'Please try again.',
            confirmText: cfg.confirmText || 'OK',
            cancelText: null,
            onConfirm: () => {
                if (cfg.onConfirm) cfg.onConfirm();
                closeModal();
            }
        });
    };

    return (
        <ModalContext.Provider value={{ showSuccess, showConfirm, showError }}>
            {children}
            <SuccessModal 
                isOpen={modalConfig.isOpen}
                onClose={closeModal}
                type={modalConfig.type} // Pass the type
                title={modalConfig.title}
                message={modalConfig.message}
                confirmText={modalConfig.confirmText}
                cancelText={modalConfig.cancelText}
                onConfirm={modalConfig.onConfirm}
                onCancel={modalConfig.onCancel}
            />
        </ModalContext.Provider>
    );
}

export function useModal() {
    return useContext(ModalContext);
}
