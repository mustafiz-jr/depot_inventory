import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Lock, Mail, LogIn, ShieldCheck } from "lucide-react";
import axios from "axios";
import Swal from "sweetalert2";
import Input from "./components/form/Input";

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
                email: email,
                password: password
            });

            if (response.data.status === 'success') {
                const user = response.data.user;
                const roleNameRaw = user.role?.name || "";
                const formattedRole = roleNameRaw.toLowerCase().replace(/\s+/g, '-');

                // Set Local Storage
                localStorage.setItem('user_name', user.name);
                localStorage.setItem('user_email', user.email);
                localStorage.setItem('user_role', formattedRole);
                localStorage.setItem('role_name', roleNameRaw);
                localStorage.setItem('role_id', user.role_id);
                if (user.depot) {
                    localStorage.setItem('depot_id', user.depot.id);
                    localStorage.setItem('depot_name', user.depot.name);
                    localStorage.setItem('owner_name', user.depot.owner_name);
                }

                Swal.fire({
                    icon: 'success',
                    title: 'Access Granted',
                    text: `Welcome back, ${user.name}!`,
                    timer: 1500,
                    showConfirmButton: false,
                    background: '#fff',
                    iconColor: '#07508f'
                }).then(() => {
                    window.location.href = response.data.redirect;
                });
            }
        } catch (error) {
            Swal.fire({
                icon: 'error',
                title: 'Login Failed',
                text: error.response?.data?.message || "Invalid credentials or account inactive.",
                confirmButtonColor: '#07508f',
                background: '#fff'
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB] p-2 md:p-4">
            {/* Main Container: No Shadow, Flat Border */}
            <div className="w-full max-w-[450px] md:max-w-[500px] bg-white rounded-sm border border-gray-200 overflow-hidden shadow-none">

                {/* Header Section */}
                <div className="bg-[#07508f] p-6 md:p-8 text-white text-center relative overflow-hidden">
                    <div className="relative z-10">
                        <h2 className="text-2xl md:text-3xl font-black  tracking-tighter">Admin Portal</h2>
                        <p className="text-[10px] md:text-xs opacity-80 tracking-[0.2em] mt-1 font-light ">
                            Secure Protocol Authorization
                        </p>
                    </div>
                    <div className="absolute -bottom-4 -right-4 opacity-10">
                        <ShieldCheck size={120} strokeWidth={1} />
                    </div>
                </div>

                {/* Form Section */}
                <div className="p-3 md:p-6">
                    <form className="space-y-2" onSubmit={handleLogin}>

                        {/* Email Field Using Reusable Input */}
                        <Input
                            label="Email Address"
                            type="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter your email"
                            icon={Mail}
                        />

                        {/* Password Field Using Reusable Input (Toggle logic built-in) */}
                        <Input
                            label="Password"
                            type="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            icon={Lock}
                        />

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#07508f] hover:bg-[#053a69] text-white py-3 md:py-3.5 mt-4 flex items-center justify-center gap-3 transition-all active:scale-[0.98] group rounded-sm disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            <span className="text-xs md:text-sm font-black tracking-[0.2em] ">
                                {loading ? "Authorizing..." : "Login"}
                            </span>
                            <LogIn size={18} className={loading ? 'animate-pulse' : ''} />
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Login;

// Root rendering logic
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