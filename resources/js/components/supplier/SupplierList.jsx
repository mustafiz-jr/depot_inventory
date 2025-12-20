import React, { useState } from 'react';
import { Trash2, Plus, Search, Truck, User, Phone, Mail, MapPin, Building2, ArrowLeft } from 'lucide-react';
import SupplierForm from './SupplierForm'; // নিশ্চিত করুন ফাইলটি ইমপোর্ট করা আছে

const SupplierList = () => {
    // লজিক কন্ট্রোল করার জন্য স্টেট
    const [view, setView] = useState('list'); // 'list' অথবা 'form'
    const [editingSupplier, setEditingSupplier] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const [suppliers, setSuppliers] = useState([
        { id: 1, company_name: "Fresh foods distribution", agent_name: "Abdul Karim", email: "karim@freshfoods.com", phone: "01711223344", address: "Tejgaon industrial area, Dhaka", depot_id: "Main headquarters" },
        { id: 2, company_name: "Square consumer goods", agent_name: "Tanvir Ahmed", email: "sales@square.com", phone: "01822334455", address: "Pabna road, Ishwardi", depot_id: "South regional depot" }
    ]);

    // ডিলিট লজিক
    const handleDelete = (id) => {
        if (window.confirm("Are you sure you want to delete this supplier?")) {
            setSuppliers(suppliers.filter(s => s.id !== id));
        }
    };

    // সেভ বা আপডেট লজিক
    const handleSave = (formData) => {
        if (editingSupplier) {
            // এডিট মুড
            setSuppliers(suppliers.map(s => s.id === editingSupplier.id ? { ...formData, id: s.id } : s));
        } else {
            // নতুন অ্যাড মুড
            setSuppliers([...suppliers, { ...formData, id: Date.now() }]);
        }
        setView('list');
        setEditingSupplier(null);
    };

    // যদি ভিউ 'form' হয়, তবে SupplierForm দেখাবে
    if (view === 'form') {
        return (
            <div className="space-y-6">
                <button
                    onClick={() => { setView('list'); setEditingSupplier(null); }}
                    className="flex items-center gap-2  hover:text-[#07508f] text-xs font-black  tracking-widest transition-all"
                >
                    <ArrowLeft size={16} /> Back to list
                </button>
                <SupplierForm
                    initialData={editingSupplier}
                    onSave={handleSave}
                    onCancel={() => { setView('list'); setEditingSupplier(null); }}
                />
            </div>
        );
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className="max-w-[1400px] mx-auto space-y-8">

                {/* Header section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Suppliers ledger</h2>
                        <p className="text-sm  mt-1">Managing {suppliers.length} active supply chain partners</p>
                    </div>
                    <button
                        onClick={() => { setEditingSupplier(null); setView('form'); }}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-6 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow"
                    >
                        <Plus size={18} /> Add new supplier
                    </button>
                </div>

                {/* Filter section */}
                <div className="bg-white border border-[#E9ECEF] p-4 rounded-sm flex items-center gap-4">
                    <Search className="" size={18} />
                    <input
                        type="text"
                        placeholder="Search by company name or agent..."
                        className="w-full outline-none text-sm  bg-transparent"
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Table section */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Company and agent</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Contact details</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Operational location</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {suppliers
                                    .filter(s => s.company_name.toLowerCase().includes(searchTerm.toLowerCase()) || s.agent_name.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((supplier) => (
                                        <tr key={supplier.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 bg-slate-100 flex items-center justify-center text-[#07508f] rounded-sm">
                                                        <Truck size={20} />
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-900 text-sm">{supplier.company_name}</div>
                                                        <div className="text-xs  flex items-center gap-1.5 mt-0.5">
                                                            <User size={12} className="" /> {supplier.agent_name}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="text-sm space-y-1.5">
                                                    <div className="flex items-center gap-2  font-semibold">
                                                        <Phone size={14} className="text-[#07508f]" /> {supplier.phone}
                                                    </div>
                                                    <div className="flex items-center gap-2  text-xs">
                                                        <Mail size={14} /> {supplier.email}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="text-sm  flex items-start gap-2 max-w-[280px] leading-relaxed">
                                                    <MapPin size={16} className=" shrink-0 mt-0.5" />
                                                    <span>{supplier.address}</span>
                                                </div>
                                                <div className="text-[11px] mt-2 font-bold text-[#07508f] flex items-center gap-1.5 ">
                                                    <Building2 size={12} /> {supplier.depot_id}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end items-center gap-4">
                                                    <button
                                                        onClick={() => { setEditingSupplier(supplier); setView('form'); }}
                                                        className="text-xs font-black text-[#07508f] hover:underline underline-offset-4 transition-all  tracking-widest"
                                                    >
                                                        Edit info
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(supplier.id)}
                                                        className="p-2  hover:text-[#1A2E40] transition-colors"
                                                        title="Remove supplier"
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
                </div>
            </div>
        </div>
    );
};

export default SupplierList;