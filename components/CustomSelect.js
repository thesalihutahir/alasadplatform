"use client";

import React, { useState, useEffect, useRef, useId } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Brand dropdown. Replaces the browser's native <select> everywhere.
 * options: ["A", "B"] or [{ label, value }]. Works with mouse, touch and keyboard
 * (Enter/Space/Arrows/Escape/Home/End) and closes when you tap outside.
 */
export default function CustomSelect({
    label,
    options = [],
    value,
    onChange,
    placeholder = "Select option",
    icon: Icon,
    dir,
    className,
    disabled = false,
    compact = false,
    id,
    ariaLabel,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const dropdownRef = useRef(null);
    const autoId = useId();
    const listId = `${id || autoId}-list`;

    const normalizedOptions = options.map((opt) => (typeof opt === 'object' && opt !== null ? opt : { label: opt, value: opt }));
    const selectedIndex = normalizedOptions.findIndex((opt) => opt.value === value);
    const selectedOption = normalizedOptions[selectedIndex];

    // Close on outside tap/click (pointer events cover mouse, touch and pen)
    useEffect(() => {
        const close = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false);
        };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, []);

    const open = () => { if (disabled) return; setActive(selectedIndex >= 0 ? selectedIndex : 0); setIsOpen(true); };
    const choose = (opt) => { onChange(opt.value); setIsOpen(false); };

    const onKeyDown = (e) => {
        if (disabled) return;
        if (!isOpen) {
            if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(); }
            return;
        }
        if (e.key === 'Escape') { e.preventDefault(); setIsOpen(false); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(normalizedOptions.length - 1, i + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
        else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
        else if (e.key === 'End') { e.preventDefault(); setActive(normalizedOptions.length - 1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (normalizedOptions[active]) choose(normalizedOptions[active]); }
        else if (e.key === 'Tab') setIsOpen(false);
    };

    return (
        <div className={`relative ${className || ''}`} ref={dropdownRef}>
            {label && <label id={`${listId}-label`} className="block text-xs font-bold text-gray-500 uppercase mb-2">{label}</label>}

            <div
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls={listId}
                aria-label={label ? undefined : ariaLabel}
                id={id}
                aria-labelledby={label ? `${listId}-label` : undefined}
                aria-disabled={disabled}
                tabIndex={disabled ? -1 : 0}
                onKeyDown={onKeyDown}
                onClick={() => (isOpen ? setIsOpen(false) : open())}
                className={`w-full ${compact ? 'px-3 py-2 text-xs' : 'px-3 py-3 text-sm'} bg-white border rounded-xl flex justify-between items-center gap-2 transition-all outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/40
                ${disabled ? 'bg-gray-100 cursor-not-allowed border-gray-200 opacity-60' : 'cursor-pointer border-gray-200 hover:border-brand-gold/50'}
                ${isOpen && !disabled ? 'ring-2 ring-brand-gold/20 border-brand-gold' : ''}`}
                dir={dir} lang={(dir) === 'rtl' ? 'ar' : undefined}
            >
                <div className="flex items-center gap-2 overflow-hidden">
                    {Icon && <Icon className="w-4 h-4 text-brand-gold flex-shrink-0" aria-hidden="true" />}
                    <span className={`truncate ${selectedOption ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </div>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </div>

            {isOpen && !disabled && (
                <ul
                    id={listId}
                    role="listbox"
                    className="absolute z-[60] w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-xl max-h-60 overflow-y-auto overscroll-contain animate-in fade-in zoom-in-95 duration-100 min-w-[120px] py-1"
                >
                    {normalizedOptions.length > 0 ? (
                        normalizedOptions.map((opt, i) => (
                            <li
                                key={String(opt.value)}
                                role="option"
                                aria-selected={value === opt.value}
                                onClick={() => choose(opt)}
                                onMouseEnter={() => setActive(i)}
                                className={`px-4 py-2.5 text-sm cursor-pointer flex justify-between items-center gap-2
                                ${active === i ? 'bg-brand-sand/40' : ''}
                                ${value === opt.value ? 'text-brand-brown-dark font-bold' : 'text-gray-600'}`}
                                dir={dir} lang={(dir) === 'rtl' ? 'ar' : undefined}
                            >
                                <span className="truncate">{opt.label}</span>
                                {value === opt.value && <Check className="w-3.5 h-3.5 text-brand-gold flex-shrink-0" aria-hidden="true" />}
                            </li>
                        ))
                    ) : (
                        <li className="px-4 py-3 text-xs text-gray-400 text-center">No options available</li>
                    )}
                </ul>
            )}
        </div>
    );
}
