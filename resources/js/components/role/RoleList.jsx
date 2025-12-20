import React, { useState } from 'react';
import { Trash2, Plus, Search, ShieldCheck, ShieldAlert, Key, Settings, ArrowLeft } from 'lucide-react';
import RoleForm from './RoleForm'; // নিশ্চিত করুন এই ফাইলটি তৈরি করেছেন

const RoleList = () => {
    const [view, setView] = useState('list'); // 'list' or 'form'
    const [editingRole, setEditingRole] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const [roles, setRoles] = useState([
        { id: 1, name: "Super admin", slug: "super-admin", description: "Full access to all system modules and global configuration settings.", is_active: true },
        { id: 2, name: "Inventory manager", slug: "inventory-manager", description: "General management of users, stock levels, and procurement reports.", is_active: true },
        { id: 3, name: "Depot operator", slug: "depot-operator", description: "Operational level access restricted to assigned depot activities.", is_active: true }
    ]);

    const handleDelete = (id) => {
        if (window.confirm("Warning: Deleting a role may restrict access for assigned users. Proceed?")) {
            setRoles(roles.filter(r => r.id !== id));
        }
    };

    const handleSave = (formData) => {
        if (editingRole) {
            setRoles(roles.map(r => r.id === editingRole.id ? { ...formData, id: r.id } : r));
        } else {
            setRoles([...roles, { ...formData, id: Date.now(), slug: formData.name.toLowerCase().replace(/\s+/g, '-') }]);
        }
        setView('list');
        setEditingRole(null);
    };

    if (view === 'form') {
        return (
            <div className="space-y-6">
                <button
                    onClick={() => { setView('list'); setEditingRole(null); }}
                    className="flex items-center gap-2  hover:text-[#07508f] text-[10px] font-black  tracking-[0.2em] transition-all"
                >
                    <ArrowLeft size={14} strokeWidth={3} /> Return to Security Ledger
                </button>
                <RoleForm
                    initialData={editingRole}
                    onSave={handleSave}
                    onCancel={() => { setView('list'); setEditingRole(null); }}
                />
            </div>
        );
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className="mx-auto space-y-8">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight ">System access roles</h2>
                        <p className="text-sm  mt-1  text-[10px] font-bold tracking-widest">Defined {roles.length} administrative permission levels</p>
                    </div>
                    <button
                        onClick={() => { setEditingRole(null); setView('form'); }}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-6 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow"
                    >
                        <Plus size={18} strokeWidth={3} /> Add new role
                    </button>
                </div>

                {/* Filter section */}
                <div className="bg-white border border-[#E9ECEF] p-4 rounded-sm flex items-center gap-4 shadow-sm border-l-4 border-l-[#07508f]">
                    <Search className="" size={18} strokeWidth={3} />
                    <input
                        type="text"
                        placeholder="SEARCH ROLES BY NAME OR IDENTIFIER..."
                        className="w-full outline-none text-[11px] font-black  bg-transparent  tracking-widest placeholder:"
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Role Table */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest">Role and identifier</th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest">Scope description</th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest">Status</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-[#07508f]  tracking-widest text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {roles
                                    .filter(r => r.name.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((role) => (
                                        <tr key={role.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-10 h-10 flex items-center justify-center rounded-sm border ${role.slug === 'super-admin' ? 'bg-[#1A2E40]/5 border-[#1A2E40]/20 text-[#1A2E40]' : 'bg-slate-50  text-[#07508f]'}`}>
                                                        <Settings size={20} />
                                                    </div>
                                                    <div>
                                                        <div className="font-black text-slate-900 text-xs  tracking-tight">{role.name}</div>
                                                        <div className="flex items-center gap-1.5 text-[9px]  font-bold mt-0.5  tracking-widest">
                                                            <Key size={10} /> {role.slug}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <p className="text-[11px] font-bold  max-w-md leading-relaxed  tracking-tighter">
                                                    {role.description || 'No scope description provided for this role.'}
                                                </p>
                                            </td>
                                            <td className="px-6 py-5">
                                                {role.is_active ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#07508f]/10 text-[#07508f] rounded-sm text-[9px] font-black  tracking-widest border border-[#07508f]/20">
                                                        <ShieldCheck size={12} strokeWidth={3} /> Active
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100  rounded-sm text-[9px] font-black  tracking-widest">
                                                        <ShieldAlert size={12} strokeWidth={3} /> Disabled
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end items-center gap-4">
                                                    <button
                                                        onClick={() => { setEditingRole(role); setView('form'); }}
                                                        className="text-[10px] font-black text-[#07508f]  tracking-[0.2em] hover:underline underline-offset-4"
                                                    >
                                                        Edit permissions
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(role.id)}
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

                    <div className="px-6 py-4 border-t border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-[9px]  font-black  tracking-[0.2em] italic">
                            Security notice: Role modifications affect all associated users instantly.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RoleList;