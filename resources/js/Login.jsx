import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import {
    Lock,
    Mail,
    LogIn,
    Sun,
    Moon,
    Package2,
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
    const [enteringApp, setEnteringApp] = useState(false);
    const [welcomeInfo, setWelcomeInfo] = useState({ depot: "", owner: "", email: "" });
    const [dropFromTop] = useState(() => {
        try {
            if (sessionStorage.getItem('auth_just_logged_out') === '1') {
                sessionStorage.removeItem('auth_just_logged_out');
                return true;
            }
        } catch (_) { /* ignore */ }
        return false;
    });

    const handleLogin = async (e) => {
        e.preventDefault();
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
                }, 1750);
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
            {enteringApp && (
                <div className="auth-sweep-overlay">
                    <span className="auth-welcome-step-1 w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center backdrop-blur-sm mb-1">
                        <Package2 size={30} className="text-white" />
                    </span>
                    <div className="auth-welcome-step-1 text-xs font-semibold tracking-widest text-white/85">
                        {isBn ? "স্বাগতম" : "Welcome"}
                    </div>
                    <h2 className="auth-welcome-step-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        {welcomeInfo.depot}
                    </h2>
                    {welcomeInfo.owner && (
                        <div className="auth-welcome-step-3 text-sm sm:text-base font-medium text-white/90">
                            {isBn ? "মালিক: " : "Owner: "}{welcomeInfo.owner}
                        </div>
                    )}
                    {welcomeInfo.email && (
                        <div className="auth-welcome-step-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs sm:text-sm text-white/90 backdrop-blur-sm mt-1">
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
                className={`relative z-10 w-full max-w-[820px] rounded-xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 backdrop-blur-sm ${dropFromTop ? 'auth-login-drop-in' : ''}`}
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
                            ? "linear-gradient(155deg, #1b4d5a 0%, #0d2630 55%, #09171e 100%)"
                            : "linear-gradient(155deg, var(--primary) 0%, #1d4454 60%, #122b36 100%)",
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
                            backgroundSize: "20px 20px",
                        }}
                    />

                    {/* Minimal Brand */}
                    <div className="relative z-10 inline-flex items-center gap-2.5 w-fit">
                        <span className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-sm">
                            <Package2 size={19} className="text-white" />
                        </span>
                        <span className="text-base font-bold tracking-wide text-white">Torvexpos</span>
                    </div>

                    {/* Single Punchy Headline */}
                    <div className="relative z-10 my-auto py-8">
                        <h1 className="text-2xl lg:text-[29px] font-bold leading-[1.3] tracking-tight text-white">
                            {isBn
                                ? "আপনার ব্যবসার সব হিসাব এখন এক জায়গায়"
                                : "Your business accounts, effortlessly organized"}
                        </h1>
                        <div
                            className="mt-4 h-1 w-14 rounded-full"
                            style={{ background: "linear-gradient(90deg, #5eead4, transparent)" }}
                        />
                    </div>

                    {/* Minimal Decorative Bar */}
                    <div className="relative z-10 flex items-center gap-2">
                        <span className="h-1.5 w-8 rounded-full bg-white/70" />
                        <span className="h-1.5 w-2 rounded-full bg-white/30" />
                        <span className="h-1.5 w-2 rounded-full bg-white/30" />
                    </div>
                </div>

                {/* RIGHT LOGIN FORM */}
                <div className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-center">
                    {/* Mobile Brand Mark */}
                    <div className="flex md:hidden items-center gap-2 mb-6">
                        <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                            style={{ background: "linear-gradient(135deg, var(--primary), #1d4454)" }}
                        >
                            <Package2 size={17} />
                        </span>
                        <span className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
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
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={isBn ? "ইমেইল লিখুন" : "you@example.com"}
                            icon={Mail}
                            required
                        />
                        <Input
                            label={t("password_label", "Password")}
                            type="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            icon={Lock}
                            required
                        />

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-10 mt-2 rounded text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 hover:brightness-110 hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-60"
                            style={{
                                background: loading
                                    ? "var(--primary-dark)"
                                    : "linear-gradient(135deg, var(--primary) 0%, #1d4454 100%)",
                                boxShadow: "0 8px 20px -6px rgba(29, 68, 84, 0.45)",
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