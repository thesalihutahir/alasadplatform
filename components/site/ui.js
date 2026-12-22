// Shared page building blocks, sized to match the mobile app (phone first; larger on desktop).
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

/** Dark hero card (app: DarkHero). Rounded, inset, brand-brown overlay. */
export function DarkHero({ image, title, subtitle, badge, BadgeIcon, children }) {
    return (
        <div className="px-5 md:px-8 pt-3 md:pt-6 pb-7 md:pb-12">
            <div className="ui-rise relative max-w-6xl mx-auto overflow-hidden rounded-[28px] min-h-[200px] md:min-h-[300px] flex items-center justify-center">
                <Image src={image} alt="" fill priority sizes="100vw" className="object-cover ui-zoom" />
                <div className="absolute inset-0 bg-[#432e16]/[0.82]" aria-hidden="true" />
                <div className="relative z-10 px-6 py-7 md:py-12 text-center max-w-2xl">
                    {badge && (
                        <span className="inline-flex items-center gap-1.5 mb-3 px-3 py-1 rounded-full border border-brand-gold/35 bg-brand-gold/10 text-brand-gold text-[10px] font-bold tracking-[0.16em] uppercase">
                            {BadgeIcon && <BadgeIcon className="w-3 h-3" />} {badge}
                        </span>
                    )}
                    <h1 className="font-agency text-[38px] md:text-6xl leading-none text-white">{title}</h1>
                    {subtitle && <p className="mt-2.5 text-[13.5px] md:text-base leading-relaxed text-white/80">{subtitle}</p>}
                    {children}
                </div>
            </div>
        </div>
    );
}

/** Former light hero: every page now uses the one hero card, so this forwards to DarkHero. */
export function LightHero({ image, title, subtitle, badge, BadgeIcon, children }) {
    return <DarkHero image={image} title={title} subtitle={subtitle} badge={badge} BadgeIcon={BadgeIcon}>{children}</DarkHero>;
}

/** Section heading (app: SectionTitle). */
export function SectionTitle({ title, eyebrow, subtitle, href, action = 'View All', divider = false, size = 'md', id, className = '' }) {
    const sz = size === 'sm' ? 'text-[23px] md:text-3xl' : 'text-[28px] md:text-4xl';
    return (
        <div className={`flex items-end justify-between gap-3 ${divider ? 'pb-3.5 border-b border-brand-brown-dark/[0.06]' : ''} ${className}`}>
            <div className="min-w-0">
                {eyebrow && <p className="text-brand-gold text-[11px] font-bold tracking-[0.2em] uppercase mb-1">{eyebrow}</p>}
                <h2 id={id} className={`font-agency leading-tight text-brand-brown-dark ${sz}`}>{title}</h2>
                {subtitle && <p className="text-[13px] text-gray-500 mt-1.5">{subtitle}</p>}
            </div>
            {href && (
                <Link href={href} className="shrink-0 inline-flex items-center text-[12.5px] text-gray-500 hover:text-brand-gold pb-1">
                    {action} <ChevronRight className="w-4 h-4" />
                </Link>
            )}
        </div>
    );
}
