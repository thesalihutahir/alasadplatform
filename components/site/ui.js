// Shared page building blocks, sized to match the mobile app (phone first; larger on desktop).
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

/** Dark hero card (app: DarkHero). Rounded, inset, brand-brown overlay. */
export function DarkHero({ image, title, subtitle, badge, BadgeIcon, children }) {
    return (
        <div className="px-5 md:px-8 pt-3 md:pt-6 pb-7 md:pb-12">
            <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[28px] min-h-[220px] md:min-h-[300px] flex items-center justify-center">
                <Image src={image} alt="" fill priority sizes="100vw" className="object-cover" />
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

/** Light hero (app: LightHero). Photo fading into the sand page, title, gold bar, subtitle. */
export function LightHero({ image, title, subtitle }) {
    return (
        <div>
            <div className="relative h-[190px] md:h-[300px] overflow-hidden">
                <Image src={image} alt="" fill priority sizes="100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#F8F6F2]/0 via-[#F8F6F2]/40 to-[#F8F6F2]" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-3 md:bottom-8 px-6 text-center">
                    <h1 className="font-agency text-[40px] md:text-6xl leading-none text-brand-brown-dark">{title}</h1>
                </div>
            </div>
            <div className="w-16 h-1 rounded bg-brand-gold mx-auto" aria-hidden="true" />
            {subtitle && <p className="max-w-xl mx-auto px-8 pt-4 pb-2 text-center text-[13.5px] md:text-base leading-relaxed text-gray-600">{subtitle}</p>}
        </div>
    );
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
