import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'framer-motion';
import {
    GLASS_EASE,
    TIMING_BUDGETS,
    auroraConfig,
    glassOverlayVariants,
    specularSweep,
    tiltSpring,
} from '../motion/glass3d';

const DefaultWelcomeIcon = () => (
    <svg
        viewBox="0 0 64 64"
        width="38"
        height="38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ filter: 'drop-shadow(0 5px 10px var(--glass-icon-glow))' }}
    >
        <circle cx="32" cy="32" r="26" stroke="var(--primary)" strokeWidth="2.4" strokeOpacity="0.32" />
        <circle cx="32" cy="32" r="20" stroke="var(--primary)" strokeWidth="1.8" strokeOpacity="0.18" />
        <path
            d="M21 33.2L28.5 40.5L43.5 24"
            stroke="var(--primary)"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const DefaultGoodbyeIcon = () => (
    <svg
        viewBox="0 0 64 64"
        width="38"
        height="38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ filter: 'drop-shadow(0 5px 10px var(--glass-icon-glow))' }}
    >
        <rect
            x="14"
            y="10"
            width="24"
            height="44"
            rx="5"
            stroke="var(--primary)"
            strokeWidth="2.6"
            strokeOpacity="0.45"
        />
        <path
            d="M32 32H52M52 32L44 24M52 32L44 40"
            stroke="var(--primary)"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const Glass3DOverlay = ({
    variant = 'welcome',
    icon,
    title,
    subtitle,
    tagline,
    duration,
    onComplete,
}) => {
    const prefersReduced = useReducedMotion();
    const overlayRef = useRef(null);
    const prevFocusRef = useRef(null);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    const [isExiting, setIsExiting] = useState(false);
    const [animatingWillChange, setAnimatingWillChange] = useState(true);
    const [isTouch, setIsTouch] = useState(false);

    const budget = TIMING_BUDGETS[variant] || TIMING_BUDGETS.welcome;
    const totalDuration = Math.min(duration ?? budget, budget);
    const exitStartMs = Math.max(240, totalDuration - (variant === 'welcome' ? 230 : 270));
    const variants = glassOverlayVariants[variant] || glassOverlayVariants.welcome;

    const rotX = useMotionValue(0);
    const rotY = useMotionValue(0);
    const springRotX = useSpring(rotX, tiltSpring);
    const springRotY = useSpring(rotY, tiltSpring);

    const words = useMemo(
        () => (tagline ? String(tagline).trim().split(/\s+/).filter(Boolean) : []),
        [tagline]
    );

    useEffect(() => {
        if (typeof window === 'undefined') return;
        setIsTouch(Boolean(window.matchMedia?.('(pointer: coarse)')?.matches));
    }, []);

    // Focus trap & restore + single-shot timers + performance.now() marks (ESC intentionally ignored)
    useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        prevFocusRef.current = document.activeElement;
        overlayRef.current?.focus?.({ preventScroll: true });

        const startMark = typeof performance !== 'undefined' ? performance.now() : 0;
        if (typeof performance !== 'undefined' && performance.mark) {
            performance.mark(`glass3d:${variant}:start`);
        }

        const handleKeyDown = (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                overlayRef.current?.focus?.({ preventScroll: true });
            }
        };
        document.addEventListener('keydown', handleKeyDown);

        const settleTimer = setTimeout(() => setAnimatingWillChange(false), 880);
        const exitTimer = setTimeout(() => setIsExiting(true), exitStartMs);
        const doneTimer = setTimeout(() => {
            if (typeof performance !== 'undefined' && performance.mark) {
                performance.mark(`glass3d:${variant}:end`);
            }
            if (onCompleteRef.current) {
                const elapsed = typeof performance !== 'undefined' ? performance.now() - startMark : totalDuration;
                onCompleteRef.current(elapsed);
            }
        }, totalDuration);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            clearTimeout(settleTimer);
            clearTimeout(exitTimer);
            clearTimeout(doneTimer);
            if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
                try {
                    prevFocusRef.current.focus({ preventScroll: true });
                } catch (_) {
                    /* ignore */
                }
            }
        };
    }, [variant, totalDuration, exitStartMs]);

    // Gentle auto-drift on touch devices (+-2 deg, 6s loop)
    useEffect(() => {
        if (!isTouch || prefersReduced || isExiting) return undefined;
        let rafId = 0;
        const t0 = performance.now();
        const tick = (now) => {
            const elapsed = (now - t0) / 1000;
            const angle = (elapsed / 6) * Math.PI * 2;
            rotY.set(Math.sin(angle) * 2);
            rotX.set(Math.cos(angle) * 1.4);
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [isTouch, prefersReduced, isExiting, rotX, rotY]);

    const handlePointerMove = (e) => {
        if (isTouch || prefersReduced || isExiting) return;
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        const nx = (e.clientX / w - 0.5) * 2;
        const ny = (e.clientY / h - 0.5) * 2;
        rotY.set(Math.max(-6, Math.min(6, nx * 6)));
        rotX.set(Math.max(-6, Math.min(6, -ny * 6)));
    };

    const handlePointerLeave = () => {
        rotX.set(0);
        rotY.set(0);
    };

    const phase = isExiting ? 'exit' : 'animate';
    const renderedIcon =
        icon ?? (variant === 'goodbye' ? <DefaultGoodbyeIcon /> : <DefaultWelcomeIcon />);

    if (typeof document === 'undefined') return null;

    if (prefersReduced) {
        return createPortal(
            <motion.div
                ref={overlayRef}
                tabIndex={-1}
                role="status"
                aria-live="polite"
                aria-busy="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: isExiting ? 0 : 1 }}
                transition={{ duration: Math.min(TIMING_BUDGETS.reducedFade / 1000, 0.36), ease: GLASS_EASE }}
                className="fixed inset-0 z-[10000] flex items-center justify-center p-4 outline-none backdrop-blur-md"
                style={{ backgroundColor: 'var(--glass-bg)' }}
            >
                <div className="glass-3d-card relative flex flex-col items-center text-center gap-3 px-8 py-9 w-[min(420px,92vw)]">
                    <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center border"
                        style={{
                            background: 'var(--glass-icon-well)',
                            borderColor: 'var(--glass-rim)',
                        }}
                    >
                        {renderedIcon}
                    </div>
                    {title && (
                        <h2 className="glass-3d-title-grad text-xl sm:text-2xl font-bold tracking-tight">
                            {title}
                        </h2>
                    )}
                    {subtitle && (
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] break-all leading-[1.45]">
                            {subtitle}
                        </p>
                    )}
                    {tagline && (
                        <p className="text-xs sm:text-[13px] font-medium text-[var(--text-secondary)] leading-[1.5]">
                            {tagline}
                        </p>
                    )}
                </div>
            </motion.div>,
            document.body
        );
    }

    return createPortal(
        <motion.div
            ref={overlayRef}
            tabIndex={-1}
            role="status"
            aria-live="polite"
            aria-busy="true"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            variants={variants.curtain}
            initial="initial"
            animate={phase}
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 overflow-hidden outline-none backdrop-blur-md backdrop-saturate-150"
            style={{ backgroundColor: 'var(--glass-bg)' }}
        >
            {/* Atmosphere Layer: pure radial-gradient blobs (no expensive blur-3xl repaints) */}
            <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full"
                style={{ background: 'var(--glass-aurora-1)', willChange: 'transform, opacity' }}
                initial={auroraConfig.blobOne.initial}
                animate={auroraConfig.blobOne.animate}
                transition={auroraConfig.blobOne.transition}
            />
            <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 -right-24 w-[520px] h-[520px] rounded-full"
                style={{ background: 'var(--glass-aurora-2)', willChange: 'transform, opacity' }}
                initial={auroraConfig.blobTwo.initial}
                animate={auroraConfig.blobTwo.animate}
                transition={auroraConfig.blobTwo.transition}
            />

            {/* Subtle film grain overlay (~4.5% opacity) */}
            <div aria-hidden="true" className="glass-3d-grain absolute inset-0" />

            {/* Dedicated 3D Stage (separated from backdrop-blur curtain to prevent Chromium flicker) */}
            <div className="relative flex items-center justify-center" style={{ perspective: '1200px' }}>
                <motion.div
                    variants={variants.outerPlane}
                    initial="initial"
                    animate={phase}
                    className="glass-3d-outer-plane relative p-2.5 sm:p-3 w-[min(452px,94vw)]"
                    style={{
                        transformStyle: 'preserve-3d',
                        rotateX: springRotX,
                        rotateY: springRotY,
                        willChange: animatingWillChange ? 'transform' : 'auto',
                    }}
                >
                    {/* Static Z-elevation wrapper for inner card (40px) — keeps preserve-3d clean */}
                    <div style={{ transform: 'translateZ(40px)', transformStyle: 'preserve-3d' }}>
                        <motion.div
                            variants={variants.innerCard}
                            initial="initial"
                            animate={phase}
                            className="glass-3d-card relative flex flex-col items-center text-center gap-3 px-7 py-8 sm:px-10 sm:py-9"
                            style={{
                                transformStyle: 'preserve-3d',
                                willChange: animatingWillChange ? 'transform, opacity' : 'auto',
                            }}
                        >
                            {/* Isolated overflow-hidden layer ONLY for the one-shot specular sweep */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-[28px] overflow-hidden"
                            >
                                <motion.div
                                    variants={specularSweep}
                                    initial="initial"
                                    animate="animate"
                                    className="absolute inset-y-0 -left-1/3 w-2/3"
                                    style={{ background: 'var(--glass-specular)' }}
                                />
                            </div>

                            {/* Icon Layer (static translateZ wrapper = 40px relative -> 80px total) */}
                            <div style={{ transform: 'translateZ(40px)' }}>
                                <motion.div
                                    variants={variants.icon}
                                    initial="initial"
                                    animate={phase}
                                    className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl flex items-center justify-center border"
                                    style={{
                                        background: 'var(--glass-icon-well)',
                                        borderColor: 'var(--glass-rim)',
                                        boxShadow: 'var(--neu-shadow-md), 0 0 24px var(--glass-icon-glow), var(--glass-inner-shadow)',
                                    }}
                                >
                                    {renderedIcon}
                                </motion.div>
                            </div>

                            {/* Text Layer (static translateZ wrapper = 20px relative -> 60px total) */}
                            <div
                                className="relative flex flex-col items-center gap-1.5 mt-1 w-full"
                                style={{ transform: 'translateZ(20px)' }}
                            >
                                {title && (
                                    <motion.h2
                                        variants={variants.title}
                                        initial="initial"
                                        animate={phase}
                                        className="glass-3d-title-grad text-xl sm:text-2xl font-bold tracking-tight break-words max-w-full"
                                    >
                                        {title}
                                    </motion.h2>
                                )}

                                {subtitle && (
                                    <motion.p
                                        variants={variants.subtitle}
                                        initial="initial"
                                        animate={phase}
                                        className="text-xs sm:text-sm text-[var(--text-muted)] break-all leading-[1.45]"
                                    >
                                        {subtitle}
                                    </motion.p>
                                )}

                                {words.length > 0 && (
                                    <p className="text-xs sm:text-[13px] font-medium text-[var(--text-secondary)] mt-1 flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 leading-[1.5]">
                                        {words.map((word, idx) => (
                                            <motion.span
                                                key={`${word}-${idx}`}
                                                variants={variants.word(idx)}
                                                initial="initial"
                                                animate={phase}
                                                className="inline-block"
                                            >
                                                {word}
                                            </motion.span>
                                        ))}
                                    </p>
                                )}
                            </div>
                        </motion.div>
                    </div>
                </motion.div>
            </div>
        </motion.div>,
        document.body
    );
};

export default Glass3DOverlay;
