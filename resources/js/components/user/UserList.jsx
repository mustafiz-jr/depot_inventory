import React, { useState } from 'react';
import { Trash2, Plus, Search, User, Shield, Mail, CheckCircle, XCircle, Building2, ArrowLeft } from 'lucide-react';
import UserForm from './UserForm';

const UserList = () => {
    const [view, setView] = useState('list');
    const [editingUser, setEditingUser] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    const [users, setUsers] = useState([
        { id: 1, name: "Sajid Ahmed", email: "sajid@admin.com", depot_id: "Main headquarters", role_id: "System administrator", status: 1 },
        { id: 2, name: "Kamal Hossain", email: "kamal@depot.com", depot_id: "South regional depot", role_id: "Inventory manager", status: 0 }
    ]);

    const handleDelete = (id) => {
        if (window.confirm("Are you sure you want to remove this user?")) {
            setUsers(users.filter(u => u.id !== id));
        }
    };

    const handleSave = (formData) => {
        if (editingUser) {
            setUsers(users.map(u => u.id === editingUser.id ? { ...formData, id: u.id } : u));
        } else {
            setUsers([...users, { ...formData, id: Date.now() }]);
        }
        setView('list');
        setEditingUser(null);
    };


    if (view === 'form') {
        return (
            <div className="p-4 space-y-3">
                <button
                    onClick={() => { setView('list'); setEditingUser(null); }}
                    className="flex items-center gap-2  hover:text-[#07508f] text-sm font-black  tracking-[0.2em] transition-all"
                >
                    <ArrowLeft size={14} strokeWidth={3} /> Return to operator list
                </button>
                <UserForm
                    initialData={editingUser}
                    onSave={handleSave}
                    onCancel={() => { setView('list'); setEditingUser(null); }}
                />
            </div>
        );
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4  text-slate-800">
            <div className="mx-auto space-y-4">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font- text-slate-900 tracking-tight ">User management</h2>
                        <p className="text-sm  mt-1  text-sm  tracking-widest">Directing and monitoring {users.length} system operators</p>
                    </div>
                    <button
                        onClick={() => { setEditingUser(null); setView('form'); }}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-3 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow"
                    >
                        <Plus size={18} strokeWidth={3} /> Add new user
                    </button>
                </div>

                {/* Filter Bar */}
                <div className="bg-white border border-[#E9ECEF] p-4 rounded-sm flex items-center gap-4 shadow-sm border-l-4 border-l-[#07508f]">
                    <Search className="" size={18} strokeWidth={3} />
                    <input
                        type="text"
                        placeholder="SEARCH BY NAME OR EMAIL ADDRESS..."
                        className="w-full outline-none text-sm font-black  bg-transparent  tracking-widest"
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Data Table */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="p-2 text-sm font-black tracking-widest">User details</th>
                                    <th className="p-2 text-sm font-black tracking-widest">Access and location</th>
                                    <th className="p-2 text-sm font-black tracking-widest text-center">Current status</th>
                                    <th className="p-2 text-sm font-black text-[#07508f]  tracking-widest text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {users
                                    .filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((user) => (
                                        <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-3 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 bg-slate-50 border  flex items-center justify-center  rounded-sm">
                                                        <User size={20} />
                                                    </div>
                                                    <div>
                                                        <div className="font-black text-slate-900 text-xs  tracking-tight">{user.name}</div>
                                                        <div className="text-sm  flex items-center gap-1.5 mt-0.5  ">
                                                            <Mail size={12} className="" /> {user.email}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-5">
                                                <div className="flex items-center gap-2 text-sm font-black   tracking-tight">
                                                    <Shield size={14} strokeWidth={3} className="text-[#07508f]" /> {user.role_id}
                                                </div>
                                                <div className="text-sm mt-1.5   flex items-center gap-1.5  tracking-widest">
                                                    <Building2 size={12} /> {user.depot_id}
                                                </div>
                                            </td>
                                            <td className="px-3 py-5 text-center">
                                                {user.status === 1 ? (
                                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#07508f]/10 text-[#07508f] rounded-full text-sm font-black  tracking-widest border border-[#07508f]/20">
                                                        <CheckCircle size={12} strokeWidth={3} /> Active
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100  rounded-full text-sm font-black  tracking-widest">
                                                        <XCircle size={12} strokeWidth={3} /> Disabled
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-5">
                                                <div className="flex justify-end items-center gap-4">
                                                    <button
                                                        onClick={() => { setEditingUser(user); setView('form'); }}
                                                        className="text-sm font-black text-[#07508f] hover:underline underline-offset-4 transition-all  tracking-widest"
                                                    >
                                                        Edit profile
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(user.id)}
                                                        className="p-2  hover:text-[#1A2E40] transition-colors"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                    {/* Footer */}
                    <div className="p-2 border-t border-[#E9ECEF] bg-[#FBFBFB] flex justify-between items-center">
                        <p className="text-sm  font-black  tracking-widest ">Monitoring {users.length} operators</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserList;