import React, { useState } from "react";
import ReactDOM from "react-dom/client"; // Import thaka dorkari
import { BrowserRouter } from "react-router-dom"; // Import thaka dorkari
import { Lock, User, Mail, LogIn, UserPlus, ShieldCheck } from "lucide-react";
const Login = () => {
    const [isLogin, setIsLogin] = useState(true);

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB] p-4">
            <div className="w-[95%] lg:w-[50%] m-auto bg-white rounded-sm border border-black/5 overflow-hidden">

                {/* Header Section */}
                <div className="bg-[#07508f] p-8 text-white text-center relative overflow-hidden">
                    <div className="relative z-10">
                        <h2 className="text-2xl font-black tracking-[0.2em] uppercase leading-none">Admin</h2>
                        <p className="text-[10px] font-bold opacity-70 tracking-[0.3em] mt-2 italic">Enterprise Protocol v2.0</p>
                    </div>
                    {/* Decorative Background Element */}
                    <div className="absolute -bottom-6 -right-6 opacity-10">
                        <ShieldCheck size={120} strokeWidth={1} />
                    </div>
                </div>

                <div className="p-4 border border-gray-400 rounded-b ">
                    {/* Toggle Tabs */}
                    <div className="flex mb-8 border-b border-gray-100">
                        <button
                            onClick={() => setIsLogin(true)}
                            className={`flex-1 pb-3 text-[11px] font-black tracking-widest uppercase transition-all ${isLogin ? "text-[#07508f] border-b-2 border-[#07508f]" : "text-gray-400"}`}
                        >
                            Sign In
                        </button>
                        <button
                            onClick={() => setIsLogin(false)}
                            className={`flex-1 pb-3 text-[11px] font-black tracking-widest uppercase transition-all ${!isLogin ? "text-[#07508f] border-b-2 border-[#07508f]" : "text-gray-400"}`}
                        >
                            Register
                        </button>
                    </div>

                    <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
                        {!isLogin && (
                            <div className="relative group">
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1.5 block">Full Name</label>
                                <div className="relative">
                                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
                                        <User size={16} strokeWidth={2.5} />
                                    </span>
                                    <input
                                        type="text"
                                        className="w-full bg-slate-50 border border-gray-200 py-2.5 pl-10 pr-4 text-xs font-bold focus:outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm"
                                        placeholder="MUSTAFIZUR RAHMAN"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="relative group">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1.5 block">Email Address</label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
                                    <Mail size={16} strokeWidth={2.5} />
                                </span>
                                <input
                                    type="email"
                                    className="w-full bg-slate-50 border border-gray-200 py-2.5 pl-10 pr-4 text-xs font-bold focus:outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm"
                                    placeholder="admin@enterprise.com"
                                />
                            </div>
                        </div>

                        <div className="relative group">
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block">Access Key</label>
                                {isLogin && <a href="#" className="text-[9px] font-bold text-[#07508f] hover:underline uppercase tracking-tighter">Lost Access?</a>}
                            </div>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 group-focus-within:text-[#07508f]">
                                    <Lock size={16} strokeWidth={2.5} />
                                </span>
                                <input
                                    type="password"
                                    className="w-full bg-slate-50 border border-gray-200 py-2.5 pl-10 pr-4 text-xs font-bold focus:outline-none focus:border-[#07508f] focus:bg-white transition-all rounded-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button className="w-full bg-[#07508f] hover:bg-[#1A2E40] text-white py-3 mt-4 flex items-center justify-center gap-3 transition-all active:scale-95 group rounded-sm ">
                            <span className="text-[11px] font-black tracking-[0.2em] uppercase">
                                {isLogin ? "Authorize Session" : "Request Access"}
                            </span>
                            {isLogin ? <LogIn size={16} /> : <UserPlus size={16} />}
                        </button>
                    </form>

                    {/* Footer Info */}
                    <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col items-center gap-4">
                        <div className="flex items-center gap-2 text-[9px] font-black tracking-widest text-emerald-600 uppercase">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                            Secure Protocol Active
                        </div>
                        <p className="text-[8px] font-bold text-gray-400 tracking-[0.3em] uppercase">© 2025 Mustafizur Rahman</p>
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
            <BrowserRouter>
                {/* Ekhane AuthPage-er poriborte Login likhun */}
                <Login />
            </BrowserRouter>
        </React.StrictMode>
    );
}