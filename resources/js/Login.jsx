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
} from "lucide-react";
import axios from "axios";
import { BarLoader } from "react-spinners";
import SweetAlert from "./components/form/SweetAlert";
import Input from "./components/form/Input";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import '../css/app.css';
import '../css/index.css';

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

    const anchorRef = useRef(null);
    const targetOffsetRef = useRef({ x: 0, y: 0 });
    const currentOffsetRef = useRef({ x: 0, y: 0 });
    const rafRef = useRef(null);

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

        // Cursor position relative to the button's FIXED resting center
        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;

        // Trigger zone around the resting button (w-44 = 176px, h-10 = 40px)
        const triggerHalfW = 112;
        const triggerHalfH = 44;

        // Also keep dodging if cursor chases the button while it's escaped
        const btnCenterX = centerX + currentOffsetRef.current.x;
        const btnCenterY = centerY + currentOffsetRef.current.y;
        const bdx = e.clientX - btnCenterX;
        const bdy = e.clientY - btnCenterY;
        const insideRestingZone = Math.abs(dx) < triggerHalfW && Math.abs(dy) < triggerHalfH;
        const nearMovedButton = Math.abs(bdx) < 96 && Math.abs(bdy) < 32;

        if (!insideRestingZone && !nearMovedButton) {
            resetButton();
            return;
        }

        // Move opposite to the direction the mouse came from relative to resting center
        const dist = Math.hypot(dx, dy);
        let dirX = 0;
        let dirY = 1; // default down if cursor hits dead-center

        if (dist > 1) {
            dirX = -dx / dist;
            dirY = -dy / dist;
        }

        const pushX = Math.max(-90, Math.min(90, Math.round(dirX * 92)));
        const pushY = Math.max(-44, Math.min(54, Math.round(dirY * 62)));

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
    }, []);

    useEffect(() => {
        if (!isFieldsIncomplete) {
            resetButton();
        }
    }, [isFieldsIncomplete]);

    useEffect(() => {
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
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
                const redirectPath = isSuperAdmin
                    ? '/dashboard'
                    : username
                        ? `/${username}/dashboard`
                        : '/dashboard';

                sessionStorage.setItem('auth_just_logged_in', '1');
                setWelcomeInfo({
                    depot: user.depot?.name || 'Torvexpos ERP',
                    owner: user.depot?.owner_name || user.name || '',
                    email: user.email || '',
                });
                setEnteringApp(true);

                setTimeout(() => {
                    window.location.replace(redirectPath);
                }, 1850);
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? 'লগইন ব্যর্থ' : 'Login Failed',
                error.response?.data?.message || (isBn ? "ইমেইল বা পাসওয়ার্ড সঠিক নয়।" : "Invalid credentials or account inactive.")
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 overflow-hidden transition-colors duration-300"
            style={{
                background: isDark
                    ? "radial-gradient(circle at 15% 20%, rgba(58, 154, 138, 0.18), transparent 40%), radial-gradient(circle at 85% 80%, rgba(47, 108, 130, 0.22), transparent 45%), #091318"
                    : "radial-gradient(circle at 15% 20%, rgba(58, 154, 138, 0.16), transparent 42%), radial-gradient(circle at 85% 80%, rgba(104, 159, 190, 0.2), transparent 45%), #eef4f7",
            }}
        >
            {dropFromTop && <div className="auth-goodbye-exit-up" />}
            {enteringApp && (
                <div className="auth-sweep-overlay">
                    <span
                        className="auth-welcome-step-1 w-[70px] h-[70px] rounded-2xl border flex items-center justify-center mb-1 overflow-hidden"
                        style={{
                            backgroundColor: isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(59, 110, 140, 0.1)",
                            borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(59, 110, 140, 0.22)",
                        }}
                    >
                        <img
                            src="/favicon/android-chrome-192x192.png"
                            alt="Torvexpos"
                            className="w-full h-full object-contain"
                        />
                    </span>
                    <div
                        className="auth-welcome-step-1 text-xs font-semibold tracking-widest uppercase"
                        style={{ color: isDark ? "rgba(255, 255, 255, 0.72)" : "var(--text-secondary)" }}
                    >
                        {isBn ? "স্বাগতম" : "Welcome"}
                    </div>
                    <h2
                        className="auth-welcome-step-2 text-2xl sm:text-3xl font-bold tracking-tight"
                        style={{ color: isDark ? "#ffffff" : "var(--text-primary)" }}
                    >
                        {welcomeInfo.depot}
                    </h2>
                    {welcomeInfo.owner && (
                        <div
                            className="auth-welcome-step-3 text-sm sm:text-base font-medium"
                            style={{ color: isDark ? "rgba(255, 255, 255, 0.88)" : "var(--text-secondary)" }}
                        >
                            {isBn ? "মালিক: " : "Owner: "}{welcomeInfo.owner}
                        </div>
                    )}
                    {welcomeInfo.email && (
                        <div
                            className="auth-welcome-step-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs sm:text-sm mt-1"
                            style={{
                                backgroundColor: isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(59, 110, 140, 0.08)",
                                borderColor: isDark ? "rgba(255, 255, 255, 0.18)" : "rgba(59, 110, 140, 0.2)",
                                color: isDark ? "rgba(255, 255, 255, 0.9)" : "var(--text-primary)",
                            }}
                        >
                            <Mail size={13} />
                            <span>{welcomeInfo.email}</span>
                        </div>
                    )}
                </div>
            )}
            {/* Top-Right Floating Controls */}
            <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
                <button
                    type="button"
                    onClick={toggleLanguage}
                    className="h-9 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-md transition hover:-translate-y-[1px]"
                    style={{
                        backgroundColor: isDark ? "rgba(20, 36, 44, 0.78)" : "rgba(255, 255, 255, 0.78)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                    }}
                >
                    <Globe size={13} style={{ color: "var(--primary)" }} />
                    <span>{isBn ? "EN" : "বাং"}</span>
                </button>

                <button
                    type="button"
                    onClick={toggleTheme}
                    className="h-9 w-9 rounded-full border inline-flex items-center justify-center cursor-pointer backdrop-blur-md transition hover:-translate-y-[1px]"
                    style={{
                        backgroundColor: isDark ? "rgba(20, 36, 44, 0.78)" : "rgba(255, 255, 255, 0.78)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                    }}
                    aria-label="Toggle theme"
                >
                    {isDark ? <Sun size={15} style={{ color: "#F59E0B" }} /> : <Moon size={15} style={{ color: "var(--primary)" }} />}
                </button>
            </div>

            {/* Minimal Split Card */}
            <div
                className={`relative z-10 w-full max-w-[820px] rounded-xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 backdrop-blur-sm ${dropFromTop ? 'auth-login-rise-in' : ''}`}
                style={{
                    backgroundColor: isDark ? "rgba(18, 33, 40, 0.88)" : "rgba(255, 255, 255, 0.9)",
                    borderColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.08)",
                    boxShadow: isDark
                        ? "0 28px 70px rgba(0, 0, 0, 0.55)"
                        : "0 24px 60px rgba(15, 23, 42, 0.12)",
                }}
            >
                {/* LEFT VISUAL GRADIENT PANEL */}
                <div
                    className="hidden md:flex md:col-span-6 flex-col justify-between p-9 relative overflow-hidden text-white"
                    style={{
                        background: isDark
                            ? "linear-gradient(145deg, #256f7a 0%, #194d5c 35%, #0f2f3c 68%, #091820 100%)"
                            : "linear-gradient(145deg, #4b8fb3 0%, #3B6E8C 35%, #234e63 68%, #102a36 100%)",
                    }}
                >
                    {/* Soft Glowing Gradient Orbs */}
                    <div
                        className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full opacity-35 blur-2xl"
                        style={{ background: "radial-gradient(circle, #6ee7d8, transparent 70%)" }}
                    />
                    <div
                        className="pointer-events-none absolute -bottom-20 -left-12 w-64 h-64 rounded-full opacity-25 blur-3xl"
                        style={{ background: "radial-gradient(circle, #7dd3fc, transparent 70%)" }}
                    />
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.06]"
                        style={{
                            backgroundImage:
                                "radial-gradient(#ffffff 1px, transparent 1px)",
                            backgroundSize: "30px 30px",
                        }}
                    />

                    {/* Minimal Brand */}
                    <div className="relative z-10 flex flex-col items-center gap-0 w-full text-center">
                        <span className="w-[140px] h-[140px] rounded-lg flex items-center justify-center overflow-hidden bg-transparent border-0">
                            <img
                                src="/favicon/android-chrome-192x192.png"
                                alt="Torvexpos"
                                className="w-full h-full object-contain"
                            />
                        </span>
                        <span className="-mt-4 text-lg font-bold tracking-wide text-white leading-none">Torvexpos</span>
                    </div>

                    {/* Single Punchy Headline */}
                    <div className="relative z-10 my-auto py-8 text-center">
                        <h1 className="text-2xl lg:text-[29px] font-bold leading-[1.3] tracking-tight text-white">
                            {isBn
                                ? "আপনার ব্যবসার সব হিসাব এখন এক জায়গায়"
                                : "Your business accounts, effortlessly organized"}
                        </h1>
                        <div
                            className="mt-4 mx-auto h-1 w-14 rounded-full"
                            style={{ background: "linear-gradient(90deg, transparent, #5eead4, transparent)" }}
                        />
                    </div>

                    {/* Minimal Decorative Bar */}
                    <div className="relative z-10 flex items-center justify-center gap-2">
                        <span className="h-1.5 w-8 rounded-full bg-white/70" />
                        <span className="h-1.5 w-2 rounded-full bg-white/30" />
                        <span className="h-1.5 w-2 rounded-full bg-white/30" />
                    </div>
                </div>

                {/* RIGHT LOGIN FORM */}
                <div
                    className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-center"
                    onMouseMove={handleFormMouseMove}
                    onMouseLeave={resetButton}
                >
                    {/* Mobile Brand Mark */}
                    <div className="flex md:hidden flex-col items-center gap-0 mb-6">
                        <span
                            className="w-[140px] h-[140px] rounded-lg flex items-center justify-center overflow-hidden"
                            style={{ background: "transparent" }}
                        >
                            <img
                                src="/favicon/android-chrome-192x192.png"
                                alt="Torvexpos"
                                className="w-full h-full object-contain"
                            />
                        </span>
                        <span className="-mt-4 text-lg font-bold tracking-wide leading-none" style={{ color: "var(--text-primary)" }}>
                            Torvexpos
                        </span>
                    </div>

                    <div className="mb-6">
                        <h2
                            className="text-xl sm:text-2xl font-bold tracking-tight"
                            style={{ color: "var(--text-primary)" }}
                        >
                            {isBn ? "স্বাগতম" : "Sign in"}
                        </h2>
                        <p className="text-xs sm:text-[13px] mt-1" style={{ color: "var(--text-muted)" }}>
                            {isBn ? "আপনার অ্যাকাউন্টে প্রবেশ করুন" : "Enter your email and password to continue"}
                        </p>
                    </div>

                    <form className="space-y-4" onSubmit={handleLogin}>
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
                            required
                        />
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
                            required
                        />

                        <div className="pt-3 flex flex-col items-center">
                            {/* Fixed resting anchor slot — never shifts height so the string stays dead-center */}
                            <div
                                ref={anchorRef}
                                className="relative w-44 h-10 flex items-center justify-center"
                            >
                                {/* String / thread SVG locked 1:1 to button movement via rAF spring */}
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
                                            stroke={isDark ? "rgba(94, 234, 212, 0.8)" : "rgba(29, 68, 84, 0.6)"}
                                            strokeWidth="1.5"
                                            strokeDasharray="3 2"
                                        />
                                        <circle
                                            cx="0"
                                            cy="0"
                                            r="3.5"
                                            fill={isDark ? "#5eead4" : "var(--primary)"}
                                        />
                                        <circle
                                            cx={btnOffset.x}
                                            cy={btnOffset.y}
                                            r="2.5"
                                            fill={isDark ? "#5eead4" : "var(--primary)"}
                                        />
                                    </svg>
                                )}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-44 h-10 rounded text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-110 active:scale-[0.99] disabled:opacity-60 select-none"
                                    style={{
                                        background: loading
                                            ? "var(--primary-dark)"
                                            : "linear-gradient(135deg, var(--primary) 0%, #1d4454 100%)",
                                        boxShadow: "0 8px 20px -6px rgba(29, 68, 84, 0.45)",
                                        transform: `translate(${btnOffset.x}px, ${btnOffset.y}px)`,
                                        willChange: "transform",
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
                                            <ArrowRight size={14} className="opacity-85" />
                                        </>
                                    )}
                                </button>
                            </div>
                            {/* Reserved fixed height so warning message never shifts the anchor */}
                            <div className="h-5 mt-2 flex items-center justify-center">
                                {btnEscaped && isFieldsIncomplete && (
                                    <p
                                        className="text-[11px] text-center font-medium"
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