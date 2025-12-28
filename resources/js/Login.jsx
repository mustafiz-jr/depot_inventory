import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Lock, Mail, LogIn, ShieldCheck } from "lucide-react";
import axios from "axios";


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

                localStorage.setItem('user_name', user.name);
                localStorage.setItem('user_email', user.email);
                localStorage.setItem('user_role', formattedRole);
                localStorage.setItem('role_name', roleNameRaw);
                localStorage.setItem('role_id', user.role_id);
                if (user.depot) {
                    localStorage.setItem('depot_id', user.depot.id);
                    localStorage.setItem('depot_name', user.depot.name);
                }

                window.location.href = response.data.redirect;
            }
        } catch (error) {
            console.error("Login Error:", error);
            alert(error.response?.data?.message || "Login failed. Please check credentials.");
        } finally {
            setLoading(false);
        }

    };
    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB] p-4">
            <div className="w-[95%] lg:w-[50%] m-auto bg-white rounded-sm border border-black/5 overflow-hidden">

                {/* Header Section */}
                <div className="bg-[#07508f] p-4 text-white text-center relative overflow-hidden">
                    <div className="relative z-10">
                        <h2 className="text-2xl font-black tracking-[0.2em]  leading-none">Admin</h2>
                        <p className="text-sm  opacity-70 tracking-[0.3em] mt-2 ">Enter your information to Logged in!</p>
                    </div>
                    {/* Decorative Background Element */}
                    <div className="absolute -bottom-6 -right-6 opacity-10">
                        <ShieldCheck size={120} strokeWidth={1} />
                    </div>
                </div>

                <div className="p-4 border border-gray-400 rounded-b">
                    {/* Simple Title instead of Tabs */}
                    <div className="mb-8 border-b border-gray-100">
                        <div className="pb-3 text-sm font-black tracking-widest  text-[#07508f] border-b-2 border-[#07508f] w-fit">
                            Sign In
                        </div>
                    </div>

                    {/* Logic: Added onSubmit handler */}
                    <form className="space-y-4" onSubmit={handleLogin}>
                        {/* Email Field */}
                        <div className="relative group">
                            <label className="text-sm font-black text-gray-500  tracking-widest mb-1.5 block">Email Address</label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
                                    <Mail size={16} strokeWidth={2.5} />
                                </span>
                                <input
                                    required
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full bg-slate-50 border border-gray-200 py-2.5 pl-10 pr-4 text-xs  focus:outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm"
                                    placeholder="username"
                                />
                            </div>
                        </div>

                        {/* Password Field */}
                        <div className="relative group">
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="text-sm font-black text-gray-500  tracking-widest block">Password</label>
                                <a href="#" className="text-sm  text-[#07508f] hover:underline  tracking-tighter">Lost Access?</a>
                            </div>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
                                    <Lock size={16} strokeWidth={2.5} />
                                </span>
                                <input
                                    required
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-slate-50 border border-gray-200 py-2.5 pl-10 pr-4 text-xs  focus:outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        {/* Submit Button - Logic: Added disabled state during loading */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#07508f] hover:bg-[#1A2E40] text-white py-3 mt-4 flex items-center justify-center gap-3 transition-all active:scale-95 group rounded-sm disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            <span className="text-sm font-black tracking-[0.2em] ">
                                {loading ? "Authorizing..." : "Authorize Session"}
                            </span>
                            <LogIn size={16} />
                        </button>
                    </form>

                    {/* Footer Info */}
                    <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col items-center gap-4">
                        <div className="flex items-center gap-2 text-sm font-black tracking-widest text-emerald-600 ">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                            Secure Protocol Active
                        </div>
                        <p className="text-sm  text-gray-400 tracking-[0.3em] ">© 2025 Mustafizur Rahman</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;

// Root rendering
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