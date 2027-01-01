import React, { useState, useRef, useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import {
    Lock,
    Mail,
    LogIn,
    Sun,
    Moon,
    Globe,
    ArrowRight,
    ShieldCheck,
    Layers,
    Activity,
} from "lucide-react";
import axios from "axios";
import { BarLoader } from "react-spinners";
import SweetAlert from "./components/form/SweetAlert";
import { isSafeSlug, isSafeInternalPath } from "./utils/security";
import Input from "./components/form/Input";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import '../css/app.css';
import '../css/index.css';
import '../css/motion.css';
import Glass3DOverlay from './components/Glass3DOverlay';

axios.defaults.withCredentials = true;
axios.defaults.baseURL = window.location.origin;

const Login = () => {
    const { t, lang, toggleLanguage } = useLanguage();
    const { isDark, toggleTheme } = useTheme();
    const isBn = lang === "bn";

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [btnOffset, setBtnOffset] = useState({ x: 0, y: 0 });
    const [btnEscaped, setBtnEscaped] = useState(false);
    const [enteringApp, setEnteringApp] = useState(false);
    const [loginErrorPulse, setLoginErrorPulse] = useState(false);

    const anchorRef = useRef(null);
    const formPanelRef = useRef(null);
    const targetOffsetRef = useRef({ x: 0, y: 0 });
    const currentOffsetRef = useRef({ x: 0, y: 0 });
    const rafRef = useRef(null);
    const errorTimerRef = useRef(null);

    const isFieldsIncomplete = !email.trim() || !password.trim();

    const startSpringLoop = () => {
        if (rafRef.current) return;
        const step = () => {
            const cur = currentOffsetRef.current;
            const tgt = targetOffsetRef.current;
            const dx = tgt.x - cur.x;
            const dy = tgt.y - cur.y;

            if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) {
                currentOffsetRef.current = { x: tgt.x, y: tgt.y };
                setBtnOffset({ x: tgt.x, y: tgt.y });
                rafRef.current = null;
                return;
            }

            const next = {
                x: cur.x + dx * 0.24,
                y: cur.y + dy * 0.24,
            };
            currentOffsetRef.current = next;
            setBtnOffset(next);
            rafRef.current = requestAnimationFrame(step);
        };
        rafRef.current = requestAnimationFrame(step);
    };

    const setTargetOffset = (x, y) => {
        targetOffsetRef.current = { x, y };
        startSpringLoop();
    };

    const resetButton = () => {
        setTargetOffset(0, 0);
        setBtnEscaped(false);
    };

    const handleFormMouseMove = (e) => {
        if (!isFieldsIncomplete || loading || !anchorRef.current) {
            if (btnEscaped) resetButton();
            return;
        }

        const rect = anchorRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;

        const triggerHalfW = 114;
        const triggerHalfH = 44;

        const btnCenterX = centerX + currentOffsetRef.current.x;
        const btnCenterY = centerY + currentOffsetRef.current.y;
        const bdx = e.clientX - btnCenterX;
        const bdy = e.clientY - btnCenterY;
        const insideRestingZone = Math.abs(dx) < triggerHalfW && Math.abs(dy) < triggerHalfH;
        const nearMovedButton = Math.abs(bdx) < 98 && Math.abs(bdy) < 32;

        if (!insideRestingZone && !nearMovedButton) {
            resetButton();
            return;
        }

        const dist = Math.hypot(dx, dy);
        let dirX = 0;
        let dirY = 1;

        if (dist > 1) {
            dirX = -dx / dist;
            dirY = -dy / dist;
        }

        const panelWidth = formPanelRef.current?.clientWidth || window.innerWidth;
        const maxSafePushX = Math.min(82, Math.max(0, Math.floor((panelWidth - 230) / 2)));
        const pushX = Math.max(-maxSafePushX, Math.min(maxSafePushX, Math.round(dirX * 86)));
        const pushY = Math.max(-36, Math.min(44, Math.round(dirY * 50)));

        setTargetOffset(pushX, pushY);
        setBtnEscaped(true);
    };

    useEffect(() => {
        try {
            const expiredMsg = sessionStorage.getItem('auth_expired_msg');
            if (expiredMsg) {
                sessionStorage.removeItem('auth_expired_msg');
                SweetAlert.error(
                    isBn ? 'কনট্রাক্ট মেয়াদোত্তীর্ণ' : 'Contract Expired',
                    isBn
                        ? 'আপনার কনট্রাক্টের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে সফটওয়্যার মালিককে সাবস্ক্রিপশন ফি পরিশোধ করে কনট্রাক্ট নবায়ন করুন।'
                        : expiredMsg
                );
            }
        } catch (_) { /* ignore */ }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!isFieldsIncomplete) {
            resetButton();
        }
    }, [isFieldsIncomplete]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
        };
    }, []);

    const [welcomeInfo, setWelcomeInfo] = useState({ depot: "", owner: "", email: "" });
    const [dropFromTop, setDropFromTop] = useState(() => {
        try {
            if (sessionStorage.getItem('auth_just_logged_out') === '1') {
                sessionStorage.removeItem('auth_just_logged_out');
                return true;
            }
        } catch (_) { /* ignore */ }
        return false;
    });

    useEffect(() => {
        if (!dropFromTop) return;
        const timer = setTimeout(() => setDropFromTop(false), 680);
        return () => clearTimeout(timer);
    }, [dropFromTop]);

    const handleLogin = async (e) => {
        e.preventDefault();
        if (isFieldsIncomplete) {
            setBtnEscaped(true);
            return;
        }
        setLoading(true);

        try {
            await axios.get('/sanctum/csrf-cookie');
            const response = await axios.post('/api/login', {
                email,
                password
            });

            if (response.data.status === 'success') {
                const user = response.data.user;
                const roleNameRaw = user.role?.name || "";
                const formattedRole = roleNameRaw.toLowerCase().replace(/\s+/g, '-');

                localStorage.setItem('user_name', user.name);
                localStorage.setItem('user_email', user.email);
                localStorage.setItem('user_role', formattedRole);
                localStorage.setItem('role_name', roleNameRaw);
                localStorage.setItem('role_id', user.role_id);

                if (user.depot) {
                    localStorage.setItem('depot_id', user.depot.id);
                    localStorage.setItem('depot_name', user.depot.name);
                    localStorage.setItem('owner_name', user.depot.owner_name);
                    localStorage.setItem('depot_username', user.depot.username);
                } else {
                    localStorage.removeItem('depot_id');
                    localStorage.removeItem('depot_name');
                    localStorage.removeItem('owner_name');
                    localStorage.removeItem('depot_username');
                }

                const isSuperAdmin = roleNameRaw.toLowerCase() === 'super-admin';
                const username = user.depot?.username;
                const rawRedirect = isSuperAdmin
                    ? '/dashboard'
                    : isSafeSlug(username)
                        ? `/${username}/dashboard`
                        : '/dashboard';
                const redirectPath = isSafeInternalPath(rawRedirect) ? rawRedirect : '/dashboard';

                sessionStorage.setItem('auth_just_logged_in', '1');
                setWelcomeInfo({
                    depot: user.depot?.name || 'Torvexpos ERP',
                    owner: user.depot?.owner_name || user.name || '',
                    email: user.email || '',
                });
                setEnteringApp(true);

                setTimeout(() => {
                    window.location.replace(redirectPath);
                }, 1400);
            }
        } catch (error) {
            setLoginErrorPulse(false);
            if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
            requestAnimationFrame(() => {
                setLoginErrorPulse(true);
                errorTimerRef.current = setTimeout(() => setLoginErrorPulse(false), 500);
            });

            SweetAlert.error(
                isBn ? 'লগইন ব্যর্থ' : 'Login Failed',
                error.response?.data?.message || (isBn ? "ইমেইল বা পাসওয়ার্ড সঠিক নয়।" : "Invalid credentials or account inactive.")
            );
        } finally {
            setLoading(false);
        }
    };

    const features = [
        {
            icon: Activity,
            title: isBn ? "রিয়েল-টাইম লেজার" : "Live Ledger Sync",
            desc: isBn ? "প্রতিটি বিক্রয় ও আদায় সাথে সাথে আপডেট" : "Instant cash, bank & party balances",
        },
        {
            icon: Layers,
            title: isBn ? "স্টক ও পে-রোল" : "Inventory & Payroll",
            desc: isBn ? "ডিপো স্টক, কমিশন ও হাজিরা নিয়ন্ত্রণ" : "Stock tracking, commissions & attendance",
        },
        {
            icon: ShieldCheck,
            title: isBn ? "নিরাপদ অ্যাক্সেস" : "Protected Access",
            desc: isBn ? "রোল ও ডিপো-ভিত্তিক এনক্রিপ্টেড সুরক্ষা" : "Role & depot isolated security",
        },
    ];

    return (
        <div className="login-soft-stage">
            <style>{`
                .login-soft-stage {
                    --neu-bg: #e8eff4;
                    --neu-surface: #e8eff4;
                    --neu-surface-deep: #dfe8ef;
                    --neu-light: rgba(255, 255, 255, 0.94);
                    --neu-dark: rgba(154, 173, 189, 0.56);
                    --neu-inset-dark: rgba(152, 172, 188, 0.52);
                    --neu-inset-light: rgba(255, 255, 255, 0.92);
                    --neu-bevel: rgba(255, 255, 255, 0.72);
                    --neu-edge-soft: rgba(16, 32, 44, 0.05);

                    position: relative;
                    min-height: 100dvh;
                    width: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 72px 16px 28px;
                    overflow-x: hidden;
                    background:
                        radial-gradient(ellipse 68% 54% at 14% 12%, rgba(255, 255, 255, 0.66), transparent 62%),
                        radial-gradient(ellipse 60% 54% at 88% 88%, rgba(59, 110, 140, 0.08), transparent 60%),
                        var(--neu-bg);
                }

                :root[data-theme="dark"] .login-soft-stage {
                    --neu-bg: #132129;
                    --neu-surface: #132129;
                    --neu-surface-deep: #0f1b22;
                    --neu-light: rgba(42, 68, 82, 0.56);
                    --neu-dark: rgba(3, 9, 13, 0.8);
                    --neu-inset-dark: rgba(2, 7, 11, 0.82);
                    --neu-inset-light: rgba(44, 72, 86, 0.36);
                    --neu-bevel: rgba(120, 180, 190, 0.12);
                    --neu-edge-soft: rgba(0, 0, 0, 0.25);

                    background:
                        radial-gradient(ellipse 64% 52% at 15% 14%, rgba(58, 154, 138, 0.09), transparent 60%),
                        radial-gradient(ellipse 58% 56% at 88% 86%, rgba(4, 12, 17, 0.45), transparent 62%),
                        var(--neu-bg);
                }

                /* Floating Top-Right Soft UI Controls */
                .login-soft-ctrl {
                    height: 40px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    border-radius: 14px;
                    background: var(--neu-surface);
                    color: var(--text-primary);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        5px 5px 12px var(--neu-dark),
                        -4px -4px 10px var(--neu-light);
                    cursor: pointer;
                    transition: transform 0.16s ease, box-shadow 0.18s ease, color 0.18s ease;
                }
                .login-soft-ctrl:hover {
                    transform: translateY(-1px);
                    color: var(--primary);
                }
                .login-soft-ctrl:active {
                    transform: translateY(0) scale(0.97);
                    box-shadow:
                        inset 2.5px 2.5px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light);
                }

                /* Main Sculpted Soft UI Shell */
                .login-soft-shell {
                    width: 100%;
                    max-width: 920px;
                    border-radius: 32px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        18px 20px 44px var(--neu-dark),
                        -14px -14px 36px var(--neu-light),
                        inset 0 1px 0 var(--neu-bevel);
                    padding: 12px;
                    animation: loginSoftEnter 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                @keyframes loginSoftEnter {
                    from { opacity: 0; transform: translateY(10px) scale(0.988); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }

                .login-soft-shell--shake {
                    animation: loginSoftShake 0.42s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
                }

                @keyframes loginSoftShake {
                    0%, 100% { transform: translateX(0); }
                    20% { transform: translateX(-8px); }
                    40% { transform: translateX(7px); }
                    60% { transform: translateX(-5px); }
                    80% { transform: translateX(3px); }
                }

                .login-soft-shell--entering {
                    opacity: 0;
                    transform: scale(0.98);
                    transition: opacity 0.2s ease, transform 0.2s ease;
                }

                /* Left Raised (Embossed / Uchu) Brand Panel */
                .login-soft-brand-panel {
                    border-radius: 24px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        10px 12px 26px var(--neu-dark),
                        -8px -8px 20px var(--neu-light),
                        inset 0 1px 0 var(--neu-bevel);
                }

                /* Soft UI Raised Emblem Pedestal */
                .login-soft-emblem-outer {
                    width: 82px;
                    height: 82px;
                    border-radius: 24px;
                    padding: 8px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        7px 8px 18px var(--neu-dark),
                        -6px -6px 14px var(--neu-light);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .login-soft-emblem-inner {
                    width: 100%;
                    height: 100%;
                    border-radius: 17px;
                    padding: 6px;
                    background: var(--neu-surface);
                    box-shadow:
                        inset 2.5px 2.5px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .login-soft-emblem-sm {
                    width: 66px;
                    height: 66px;
                    border-radius: 20px;
                    padding: 6px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        6px 6px 14px var(--neu-dark),
                        -5px -5px 12px var(--neu-light);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                /* Soft Pill Badge */
                .login-soft-pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    padding: 6px 12px;
                    border-radius: 999px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        3px 3px 8px var(--neu-dark),
                        -3px -3px 8px var(--neu-light);
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: 0.06em;
                    text-transform: uppercase;
                    color: var(--primary);
                }

                /* Soft Raised Feature Mini-Cards */
                .login-soft-feature {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 10px 12px;
                    border-radius: 16px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        4px 4px 10px var(--neu-dark),
                        -3px -3px 8px var(--neu-light);
                }
                .login-soft-feature-icon {
                    width: 34px;
                    height: 34px;
                    border-radius: 11px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    color: var(--primary);
                    background: var(--neu-surface);
                    box-shadow:
                        inset 2px 2px 5px var(--neu-inset-dark),
                        inset -2px -2px 5px var(--neu-inset-light);
                }

                /* Right Recessed (Carved / Nichu) Sign-In Form Panel */
                .login-soft-form-panel {
                    border-radius: 24px;
                    background: var(--neu-surface-deep);
                    border: 1px solid var(--neu-edge-soft);
                    box-shadow:
                        inset 5px 5px 12px var(--neu-inset-dark),
                        inset -5px -5px 12px var(--neu-inset-light);
                }

                .login-soft-input .neu-input-label {
                    font-size: 12px !important;
                    font-weight: 600 !important;
                    color: var(--text-secondary) !important;
                    margin-bottom: 6px !important;
                }
                .login-soft-input input.form-control {
                    height: 46px !important;
                    min-height: 46px !important;
                    border-radius: 15px !important;
                    font-size: 13.5px !important;
                    padding-left: 44px !important;
                    padding-right: 44px !important;
                    background: var(--neu-surface) !important;
                    color: var(--text-primary) !important;
                    border: 1px solid var(--neu-bevel) !important;
                    box-shadow:
                        inset 3.5px 3.5px 8px var(--neu-inset-dark),
                        inset -3.5px -3.5px 8px var(--neu-inset-light) !important;
                    transition: box-shadow 0.18s ease, border-color 0.18s ease !important;
                }
                .login-soft-input input.form-control:focus {
                    outline: none !important;
                    border-color: color-mix(in srgb, var(--primary) 55%, transparent) !important;
                    box-shadow:
                        inset 3.5px 3.5px 8px var(--neu-inset-dark),
                        inset -3.5px -3.5px 8px var(--neu-inset-light),
                        0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent) !important;
                }
                .login-soft-input .neu-input-icon {
                    left: 10px !important;
                    width: 26px !important;
                    height: 26px !important;
                    border-radius: 9px !important;
                    background: var(--neu-surface) !important;
                    color: var(--primary) !important;
                    box-shadow:
                        2px 2px 5px var(--neu-dark),
                        -2px -2px 5px var(--neu-light) !important;
                }
                .login-soft-input .neu-input-toggle {
                    right: 8px !important;
                    color: var(--text-muted) !important;
                    border-radius: 9px !important;
                    transition: color 0.16s ease, box-shadow 0.16s ease !important;
                }
                .login-soft-input .neu-input-toggle:hover {
                    color: var(--primary) !important;
                }

                /* Tactile Soft UI Primary Submit Button */
                .login-soft-submit {
                    width: 100%;
                    height: 46px;
                    border-radius: 15px;
                    border: 1px solid color-mix(in srgb, var(--primary) 40%, rgba(255, 255, 255, 0.35));
                    background: linear-gradient(
                        145deg,
                        color-mix(in srgb, var(--primary) 90%, #ffffff),
                        var(--primary-dark)
                    );
                    color: #ffffff;
                    font-size: 13.5px;
                    font-weight: 700;
                    letter-spacing: 0.02em;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    cursor: pointer;
                    box-shadow:
                        7px 8px 18px color-mix(in srgb, var(--primary) 38%, var(--neu-dark)),
                        -5px -5px 13px var(--neu-light),
                        inset 0 1px 0 rgba(255, 255, 255, 0.32);
                    transition: filter 0.18s ease, box-shadow 0.18s ease;
                }
                .login-soft-submit:hover:not(:disabled) {
                    filter: brightness(1.06);
                }
                .login-soft-submit:active:not(:disabled) {
                    filter: brightness(0.97);
                    box-shadow:
                        inset 3px 3px 8px rgba(0, 0, 0, 0.28),
                        inset -2px -2px 6px rgba(255, 255, 255, 0.14);
                }
                .login-soft-submit:disabled {
                    opacity: 0.78;
                    cursor: wait;
                }

                /* Quiet Raised Security Footer Pill inside recessed form panel */
                .login-soft-trust {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 10px 14px;
                    border-radius: 14px;
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        3px 3px 8px var(--neu-dark),
                        -3px -3px 8px var(--neu-light);
                    font-size: 11.5px;
                    line-height: 1.4;
                    color: var(--text-muted);
                    text-align: center;
                }

                /* SweetAlert matches sculpted Soft UI surface */
                body .swal2-container {
                    z-index: 99999 !important;
                    pointer-events: auto !important;
                }
                body .swal2-popup.neu-swal-popup {
                    background: var(--neu-surface, #e8eff4) !important;
                    color: var(--text-primary) !important;
                    border: 1px solid var(--neu-bevel, rgba(255, 255, 255, 0.68)) !important;
                    border-radius: 22px !important;
                    box-shadow: 12px 14px 30px rgba(146, 166, 184, 0.6), -8px -8px 20px rgba(255, 255, 255, 0.9) !important;
                    pointer-events: auto !important;
                }
                body .swal2-popup.neu-swal-popup .swal2-confirm {
                    opacity: 1 !important;
                    pointer-events: auto !important;
                    cursor: pointer !important;
                    color: #ffffff !important;
                    background-color: var(--danger, #b91c1c) !important;
                }
                :root[data-theme="dark"] body .swal2-popup.neu-swal-popup {
                    box-shadow: 12px 14px 32px rgba(2, 6, 9, 0.85), -6px -6px 18px rgba(40, 66, 80, 0.45) !important;
                }

                @media (min-width: 768px) {
                    .login-soft-stage {
                        padding: 28px 24px;
                    }
                    .login-soft-shell {
                        padding: 14px;
                    }
                }

                @media (max-width: 767px) {
                    .login-soft-shell {
                        max-width: 430px;
                        border-radius: 28px;
                        padding: 8px;
                    }
                    .login-soft-form-panel {
                        border-radius: 22px;
                    }
                }

                @media (max-width: 390px) {
                    .login-soft-stage {
                        padding: 66px 10px 20px;
                    }
                    .login-soft-trust {
                        flex-wrap: wrap;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .login-soft-shell,
                    .login-soft-shell--shake {
                        animation: none !important;
                        transition: none !important;
                    }
                }
            `}</style>

            {dropFromTop && <div className="auth-goodbye-exit-up" />}

            {enteringApp && (
                <Glass3DOverlay
                    variant="welcome"
                    title={welcomeInfo.depot || (isBn ? "স্বাগতম" : "Welcome")}
                    subtitle={
                        welcomeInfo.email ||
                        (welcomeInfo.owner
                            ? `${isBn ? "মালিক: " : "Owner: "}${welcomeInfo.owner}`
                            : "")
                    }
                    tagline={
                        welcomeInfo.owner
                            ? isBn
                                ? `স্বাগতম, ${welcomeInfo.owner} — ড্যাশবোর্ড প্রস্তুত হচ্ছে…`
                                : `Welcome back, ${welcomeInfo.owner} — preparing your workspace…`
                            : isBn
                                ? "ড্যাশবোর্ড প্রস্তুত হচ্ছে…"
                                : "Preparing your workspace…"
                    }
                    duration={1850}
                />
            )}

            {/* Top-Right Floating Soft UI Controls */}
            <div className="fixed top-4 right-4 z-30 flex items-center gap-2.5">
                <button
                    type="button"
                    onClick={toggleLanguage}
                    className="login-soft-ctrl px-3.5 text-xs font-semibold"
                    aria-label={isBn ? "Switch to English" : "বাংলায় পরিবর্তন করুন"}
                >
                    <Globe size={14} style={{ color: "var(--primary)" }} />
                    <span>{isBn ? "EN" : "বাং"}</span>
                </button>

                <button
                    type="button"
                    onClick={toggleTheme}
                    className="login-soft-ctrl w-10"
                    aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                >
                    {isDark
                        ? <Sun size={15} style={{ color: "var(--warning)" }} />
                        : <Moon size={15} style={{ color: "var(--primary)" }} />}
                </button>
            </div>

            {/* Pure Soft UI Split Login Card (Zero 3D Background Clutter) */}
            <div
                className={`login-soft-shell ${loginErrorPulse ? "login-soft-shell--shake" : ""} ${enteringApp ? "login-soft-shell--entering" : ""} ${dropFromTop ? "auth-login-rise-in" : ""}`}
            >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-stretch">
                    {/* LEFT SCULPTED SOFT UI BRAND PANEL (Desktop & Tablet) */}
                    <div className="hidden md:flex md:col-span-5 login-soft-brand-panel flex-col justify-between p-7 lg:p-8 gap-6">
                        <div className="flex items-center justify-between gap-2">
                            <span className="login-soft-pill">
                                <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: "var(--success)" }}
                                    aria-hidden="true"
                                />
                                {isBn ? "স্মার্ট ডিপো" : "Smart Depot"}
                            </span>
                        </div>

                        <div className="flex flex-col items-start gap-4 my-auto">
                            <div className="login-soft-emblem-outer">
                                <div className="login-soft-emblem-inner">
                                    <img
                                        src="/favicon/android-chrome-192x192.png"
                                        alt="Torvexpos"
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                            </div>

                            <div>
                                <div
                                    className="text-xs font-bold uppercase tracking-[0.18em] mb-1.5"
                                    style={{ color: "var(--primary)" }}
                                >
                                    Torvexpos
                                </div>
                                <h2
                                    className="text-[22px] lg:text-[25px] font-bold tracking-tight leading-[1.32]"
                                    style={{ color: "var(--text-primary)" }}
                                >
                                    {isBn
                                        ? "আপনার ব্যবসার সব হিসাব এখন এক জায়গায়"
                                        : "Your business accounts, effortlessly organized"}
                                </h2>
                                <p
                                    className="mt-2.5 text-xs lg:text-[13px] leading-[1.6]"
                                    style={{ color: "var(--text-secondary)" }}
                                >
                                    {isBn
                                        ? "ডিপো স্টক, ডেইলি ক্যাশ ও লাভ-ক্ষতি—সবকিছু পরিষ্কার ও সহজ নিয়ন্ত্রণে।"
                                        : "Depot inventory, daily cash ledger, and analytics in one calm workspace."}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            {features.map((feat) => {
                                const Icon = feat.icon;
                                return (
                                    <div key={feat.title} className="login-soft-feature">
                                        <div className="login-soft-feature-icon">
                                            <Icon size={15} strokeWidth={2.2} />
                                        </div>
                                        <div className="min-w-0">
                                            <div
                                                className="text-xs font-bold leading-snug"
                                                style={{ color: "var(--text-primary)" }}
                                            >
                                                {feat.title}
                                            </div>
                                            <div
                                                className="text-[11px] leading-snug truncate"
                                                style={{ color: "var(--text-muted)" }}
                                            >
                                                {feat.desc}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* RIGHT SIGN-IN FORM PANEL */}
                    <div
                        ref={formPanelRef}
                        className="md:col-span-7 login-soft-form-panel flex flex-col justify-center p-6 sm:p-8 lg:p-11"
                        onMouseMove={handleFormMouseMove}
                        onMouseLeave={resetButton}
                    >
                        {/* Mobile Compact Brand Header */}
                        <div className="flex md:hidden flex-col items-center text-center mb-6 gap-2.5">
                            <div className="login-soft-emblem-sm">
                                <div className="login-soft-emblem-inner">
                                    <img
                                        src="/favicon/android-chrome-192x192.png"
                                        alt="Torvexpos"
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                            </div>
                            <div>
                                <div
                                    className="text-lg font-bold tracking-tight leading-tight"
                                    style={{ color: "var(--text-primary)" }}
                                >
                                    Torvexpos
                                </div>
                                <span className="login-soft-pill mt-1.5">
                                    <span
                                        className="w-1.5 h-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: "var(--success)" }}
                                        aria-hidden="true"
                                    />
                                    {isBn ? "স্মার্ট ডিপো ইআরপি" : "Smart Depot ERP"}
                                </span>
                            </div>
                        </div>

                        {/* Heading */}
                        <div className="mb-6 text-center md:text-left">
                            <div
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] mb-1.5"
                                style={{ color: "var(--primary)" }}
                            >
                                <Lock size={12} strokeWidth={2.4} />
                                <span>{isBn ? "নিরাপদ প্রবেশ" : "Secure Access"}</span>
                            </div>
                            <h1
                                className="text-2xl sm:text-[28px] font-bold tracking-tight leading-[1.28]"
                                style={{ color: "var(--text-primary)" }}
                            >
                                {isBn ? "স্বাগতম" : "Sign in"}
                            </h1>
                            <p
                                className="text-xs sm:text-[13.5px] mt-1.5 leading-[1.5]"
                                style={{ color: "var(--text-muted)" }}
                            >
                                {isBn
                                    ? "চালিয়ে যেতে আপনার ইমেইল ও পাসওয়ার্ড দিন"
                                    : "Enter your email and password to continue"}
                            </p>
                        </div>

                        {/* Form */}
                        <form className="space-y-4" onSubmit={handleLogin}>
                            <div className="login-soft-input">
                                <Input
                                    label={t("email_address", "Email Address")}
                                    type="email"
                                    name="email"
                                    value={email}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setEmail(val);
                                        if (val.trim() && password.trim()) {
                                            setBtnOffset({ x: 0, y: 0 });
                                            setBtnEscaped(false);
                                        }
                                    }}
                                    placeholder={isBn ? "ইমেইল লিখুন" : "you@example.com"}
                                    icon={Mail}
                                    autoComplete="email"
                                    required
                                />
                            </div>

                            <div className="login-soft-input">
                                <Input
                                    label={t("password_label", "Password")}
                                    type="password"
                                    name="password"
                                    value={password}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setPassword(val);
                                        if (email.trim() && val.trim()) {
                                            setBtnOffset({ x: 0, y: 0 });
                                            setBtnEscaped(false);
                                        }
                                    }}
                                    placeholder="••••••••"
                                    icon={Lock}
                                    autoComplete="current-password"
                                    required
                                />
                            </div>

                            <div className="pt-2.5 flex flex-col items-center">
                                <div
                                    ref={anchorRef}
                                    className="relative w-full max-w-[13.5rem] h-[46px] flex items-center justify-center"
                                >
                                    {(Math.abs(btnOffset.x) > 0.5 || Math.abs(btnOffset.y) > 0.5) && (
                                        <svg
                                            className="pointer-events-none absolute top-1/2 left-1/2 overflow-visible"
                                            style={{ width: 0, height: 0, zIndex: 10 }}
                                            aria-hidden="true"
                                        >
                                            <line
                                                x1="0"
                                                y1="0"
                                                x2={btnOffset.x}
                                                y2={btnOffset.y}
                                                stroke="var(--primary)"
                                                strokeOpacity="0.22"
                                                strokeWidth="4"
                                                strokeLinecap="round"
                                            />
                                            <line
                                                x1="0"
                                                y1="0"
                                                x2={btnOffset.x}
                                                y2={btnOffset.y}
                                                stroke="var(--primary)"
                                                strokeOpacity="0.72"
                                                strokeWidth="1.5"
                                                strokeDasharray="4 3"
                                                strokeLinecap="round"
                                            />
                                            <circle cx="0" cy="0" r="3" fill="var(--primary)" fillOpacity="0.75" />
                                            <circle cx={btnOffset.x} cy={btnOffset.y} r="3" fill="var(--primary)" />
                                        </svg>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="login-soft-submit"
                                        style={{
                                            transform: `translate(${btnOffset.x}px, ${btnOffset.y}px)`,
                                            position: "relative",
                                            zIndex: 20,
                                        }}
                                    >
                                        {loading ? (
                                            <div className="flex items-center justify-center w-full px-6">
                                                <BarLoader
                                                    color="#ffffff"
                                                    width="100%"
                                                    height={3}
                                                    speedMultiplier={1.2}
                                                    loading={loading}
                                                    cssOverride={{ borderRadius: "4px" }}
                                                />
                                            </div>
                                        ) : (
                                            <>
                                                <LogIn size={16} />
                                                <span>{t("login_btn", "Login")}</span>
                                                <ArrowRight size={14} className="opacity-90" />
                                            </>
                                        )}
                                    </button>
                                </div>

                                <div className="h-5 mt-2 flex items-center justify-center">
                                    {btnEscaped && isFieldsIncomplete && (
                                        <p
                                            className="text-[11px] text-center font-semibold"
                                            style={{ color: "var(--warning)" }}
                                        >
                                            {isBn
                                                ? "আগে ইমেইল ও পাসওয়ার্ড পূরণ করুন!"
                                                : "Please fill in email and password first!"}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </form>

                        {/* Mobile compact feature dots */}
                        <div className="flex md:hidden flex-wrap items-center justify-center gap-2 mt-2 mb-4">
                            {features.map((feat) => {
                                const Icon = feat.icon;
                                return (
                                    <span
                                        key={feat.title}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                                        style={{
                                            backgroundColor: "var(--neu-surface-deep)",
                                            color: "var(--text-secondary)",
                                            boxShadow: "inset 1.5px 1.5px 3.5px var(--neu-inset-dark), inset -1.5px -1.5px 3.5px var(--neu-inset-light)",
                                        }}
                                    >
                                        <Icon size={11} style={{ color: "var(--primary)" }} />
                                        <span>{feat.title}</span>
                                    </span>
                                );
                            })}
                        </div>

                        {/* Quiet Security Assurance Footer */}
                        <div className="login-soft-trust mt-2 md:mt-6">
                            <ShieldCheck size={14} style={{ color: "var(--primary)", flexShrink: 0 }} />
                            <span>
                                {isBn
                                    ? "এনক্রিপ্টেড সেশন ও ডিপো-ভিত্তিক অ্যাক্সেস সুরক্ষা"
                                    : "Protected with encrypted session & depot access control"}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;

const rootElement = document.getElementById("login");
if (rootElement) {
    ReactDOM.createRoot(rootElement).render(
        <React.StrictMode>
            <ThemeProvider>
                <LanguageProvider>
                    <BrowserRouter>
                        <Login />
                    </BrowserRouter>
                </LanguageProvider>
            </ThemeProvider>
        </React.StrictMode>
    );
}
