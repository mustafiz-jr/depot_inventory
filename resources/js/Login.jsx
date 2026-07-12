import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Lock, Mail, LogIn, ShieldCheck } from "lucide-react";
import axios from "axios";
import { BarLoader } from "react-spinners";
import SweetAlert from "./components/form/SweetAlert";
import Input from "./components/form/Input";
import '../css/app.css';
import '../css/index.css';

axios.defaults.withCredentials = true;
axios.defaults.baseURL = "http://depot_inventory.test";

const Login = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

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
                let redirectPath;
                if (isSuperAdmin) {
                    redirectPath = '/dashboard';
                } else {
                    const username = user.depot?.username;
                    if (username) {
                        redirectPath = `/${username}/dashboard`;
                    } else {
                        redirectPath = '/dashboard';
                    }
                }

                SweetAlert.success('Access Granted', `Welcome back, ${user.name}!`);

                window.location.replace(redirectPath);
            }
        } catch (error) {
            SweetAlert.error(
                'Login Failed',
                error.response?.data?.message || "Invalid credentials or account inactive."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen max-h-screen p-2 md:p-4"
            style={{ background: "var(--bg-main)" }}>

            <div className="w-full max-w-[450px] md:max-w-[500px] ui-card rounded-md">
                <div className="p-3 md:p-6 text-center relative overflow-hidden rounded"
                    style={{ background: "var(--primary)", color: "var(--text-light)" }}>
                    <div className="relative z-10">
                        <h2 className="text-title" style={{ color: "var(--text-light)" }}>
                            Admin Portal
                        </h2>
                        <p className="text-small" style={{ color: "var(--accent)" }}>
                            Secure Protocol Authorization
                        </p>
                    </div>
                    <div className="absolute -bottom-4 -right-4 opacity-10">
                        <ShieldCheck size={120} strokeWidth={1} />
                    </div>
                </div>

                <div className="p-3 md:p-6">
                    <form className="space-y-2" onSubmit={handleLogin}>
                        <Input
                            label="Email Address"
                            type="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter your email"
                            icon={Mail}
                        />
                        <Input
                            label="Password"
                            type="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            icon={Lock}
                        />

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-primary w-full"
                            style={{
                                background: loading ? "var(--primary-dark)" : "var(--primary)",
                            }}
                        >
                            {loading ? (
                                <div className="flex flex-col items-center justify-center w-full p-2">
                                    <BarLoader
                                        color="var(--accent)"
                                        width="100%"
                                        height={3}
                                        speedMultiplier={1.2}
                                        loading={loading}
                                        cssOverride={{
                                            borderRadius: "4px",
                                            maxWidth: "90%",
                                        }}
                                    />
                                </div>
                            ) : (
                                <div className="flex items-center justify-center gap-3">
                                    <span className="text-small" style={{ color: "var(--text-light)" }}>
                                        Login
                                    </span>
                                    <LogIn size={18} />
                                </div>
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
            <BrowserRouter>
                <Login />
            </BrowserRouter>
        </React.StrictMode>
    );
}