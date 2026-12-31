/**
 * Shared Motion DNA for Torvexpos Glassy Soft-3D Auth Overlays
 * Single source of truth for Welcome (Login) & Goodbye (Logout) rituals.
 *
 * GPU-Only Performance Rules:
 *  - Animate ONLY `transform` and `opacity` (NO animated `filter: blur()`).
 *  - Separate `overflow: hidden` clip layers from `preserve-3d` layers.
 *  - Keep `translateZ` on static wrapper layers so Framer Motion never fights inline `transform`.
 */

export const GLASS_EASE = [0.22, 1, 0.36, 1];

export const TIMING_BUDGETS = {
    welcome: 1850,
    goodbye: 1650,
    reducedFade: 320,
};

export const tiltSpring = {
    type: 'spring',
    stiffness: 110,
    damping: 20,
    mass: 0.9,
};

export const iconPopSpring = {
    type: 'spring',
    stiffness: 240,
    damping: 22,
    mass: 0.8,
};

export const auroraConfig = {
    blobOne: {
        initial: { scale: 1, x: -10, y: -6, opacity: 0.78 },
        animate: { scale: 1.06, x: 8, y: 10, opacity: 0.94 },
        transition: {
            duration: 8,
            ease: 'easeInOut',
            repeat: Infinity,
            repeatType: 'reverse',
        },
    },
    blobTwo: {
        initial: { scale: 1, x: 10, y: 8, opacity: 0.74 },
        animate: { scale: 1.06, x: -10, y: -8, opacity: 0.9 },
        transition: {
            duration: 8,
            ease: 'easeInOut',
            repeat: Infinity,
            repeatType: 'reverse',
            delay: 0.6,
        },
    },
};

export const specularSweep = {
    initial: { x: '-130%', opacity: 0 },
    animate: {
        x: '150%',
        opacity: [0, 0.95, 0.95, 0],
        transition: {
            duration: 0.9,
            delay: 0.08,
            ease: 'easeOut',
            times: [0, 0.2, 0.72, 1],
        },
    },
};

export const glassOverlayVariants = {
    welcome: {
        curtain: {
            initial: { opacity: 0 },
            animate: { opacity: 1, transition: { duration: 0.22, ease: GLASS_EASE } },
            exit: { opacity: 0, transition: { duration: 0.2, ease: GLASS_EASE } },
        },
        outerPlane: {
            initial: { opacity: 0, scale: 0.94 },
            animate: {
                opacity: 1,
                scale: 1,
                transition: { duration: 0.32, delay: 0.06, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                scale: 0.97,
                transition: { duration: 0.2, ease: GLASS_EASE },
            },
        },
        innerCard: {
            initial: { opacity: 0, scale: 0.93, y: 8 },
            animate: {
                opacity: 1,
                scale: 1,
                y: 0,
                transition: { duration: 0.34, delay: 0.14, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                scale: 0.97,
                y: -4,
                transition: { duration: 0.2, ease: GLASS_EASE },
            },
        },
        icon: {
            initial: { opacity: 0, scale: 0.76, y: 10 },
            animate: {
                opacity: 1,
                scale: 1,
                y: 0,
                transition: { ...iconPopSpring, delay: 0.26 },
            },
            exit: {
                opacity: 0,
                scale: 0.92,
                transition: { duration: 0.16, ease: GLASS_EASE },
            },
        },
        title: {
            initial: { opacity: 0, y: 10 },
            animate: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.3, delay: 0.36, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                y: -5,
                transition: { duration: 0.16, ease: GLASS_EASE },
            },
        },
        subtitle: {
            initial: { opacity: 0, y: 8 },
            animate: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.26, delay: 0.44, ease: GLASS_EASE },
            },
            exit: { opacity: 0, transition: { duration: 0.14, ease: GLASS_EASE } },
        },
        word: (i = 0) => ({
            initial: { opacity: 0, y: 5 },
            animate: {
                opacity: 1,
                y: 0,
                transition: {
                    duration: 0.24,
                    delay: 0.48 + Math.min(i, 10) * 0.042,
                    ease: GLASS_EASE,
                },
            },
            exit: { opacity: 0, transition: { duration: 0.12, ease: GLASS_EASE } },
        }),
    },

    goodbye: {
        curtain: {
            initial: { opacity: 0 },
            animate: { opacity: 1, transition: { duration: 0.22, ease: GLASS_EASE } },
            exit: { opacity: 0, transition: { duration: 0.24, ease: GLASS_EASE } },
        },
        outerPlane: {
            initial: { opacity: 0, scale: 0.92 },
            animate: {
                opacity: 1,
                scale: 1,
                transition: { duration: 0.34, delay: 0.04, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                scale: 0.97,
                transition: { duration: 0.24, ease: GLASS_EASE },
            },
        },
        innerCard: {
            initial: { opacity: 0, scale: 0.92, y: -6 },
            animate: {
                opacity: 1,
                scale: 1,
                y: 0,
                transition: { duration: 0.34, delay: 0.1, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                scale: 0.97,
                y: 6,
                transition: { duration: 0.24, ease: GLASS_EASE },
            },
        },
        icon: {
            initial: { opacity: 0, x: -6, rotate: -6, scale: 0.9 },
            animate: {
                opacity: 1,
                x: [0, 4, 0],
                rotate: [0, 6, -3, 0],
                scale: 1,
                transition: {
                    duration: 0.65,
                    delay: 0.18,
                    ease: GLASS_EASE,
                },
            },
            exit: {
                opacity: 0,
                x: 8,
                scale: 0.92,
                transition: { duration: 0.2, ease: GLASS_EASE },
            },
        },
        title: {
            initial: { opacity: 0, y: 10 },
            animate: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.28, delay: 0.24, ease: GLASS_EASE },
            },
            exit: {
                opacity: 0,
                y: 5,
                transition: { duration: 0.18, ease: GLASS_EASE },
            },
        },
        subtitle: {
            initial: { opacity: 0, y: 6 },
            animate: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.24, delay: 0.32, ease: GLASS_EASE },
            },
            exit: { opacity: 0, transition: { duration: 0.14, ease: GLASS_EASE } },
        },
        word: (i = 0) => ({
            initial: { opacity: 0, y: 4 },
            animate: {
                opacity: 1,
                y: 0,
                transition: {
                    duration: 0.22,
                    delay: 0.36 + Math.min(i, 10) * 0.04,
                    ease: GLASS_EASE,
                },
            },
            exit: {
                opacity: 0,
                y: 3,
                transition: {
                    duration: 0.14,
                    delay: Math.min(i, 8) * 0.02,
                    ease: GLASS_EASE,
                },
            },
        }),
    },
};
