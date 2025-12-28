import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, Truck, User, Mail, Phone, MapPin, Building2 } from 'lucide-react';

const SupplierForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        depot_id: '',
        company_name: '',
        agent_name: '',
        email: '',
        phone: '',
        address: ''
    });
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    useEffect(() => {
        if (initialData) setFormData(initialData);
    }, [initialData]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4  text-slate-800">
            <div className=" mx-auto space-y-4">

                {/* Navigation and title */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        onClick={onCancel}
                        className="flex items-center gap-2  hover:text-[#07508f]  text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to suppliers
                    </button>
                    <h2 className="text-2xl font- text-slate-900 tracking-tight text-right">
                        {initialData ? 'Update supplier profile' : 'Register new supplier'}
                    </h2>
                </div>

                {/* Form card */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs    tracking-widest">Partner identification</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Company name */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Truck size={16} className="text-[#07508f]" /> Company name
                                </label>
                                <input
                                    name="company_name"
                                    required
                                    value={formData.company_name}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="Enter legal entity name"
                                />
                            </div>

                            {/* Agent name */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <User size={16} className="text-[#07508f]" /> Contact agent name
                                </label>
                                <input
                                    name="agent_name"
                                    required
                                    value={formData.agent_name}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="Full name of representative"
                                />
                            </div>

                            {/* Email address */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Mail size={16} className="text-[#07508f]" /> Email address
                                </label>
                                <input
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="primary@company.com"
                                />
                            </div>

                            {/* Phone number */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Phone size={16} className="text-[#07508f]" /> Phone number
                                </label>
                                <input
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="01XXXXXXXXX"
                                />
                            </div>

                            {/* Depot selection */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Building2 size={16} className="text-[#07508f]" /> Assigned depot
                                </label>
                                <select
                                    name="depot_id"
                                    required
                                    value={formData.depot_id}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm appearance-none"
                                >
                                    <option value="">Select operational zone</option>
                                    <option value="101">Main headquarters</option>
                                    <option value="102">South regional depot</option>
                                </select>
                            </div>
                        </div>

                        {/* Office address */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">
                                <MapPin size={16} className="text-[#07508f]" /> Office address
                            </label>
                            <textarea
                                name="address"
                                rows="3"
                                value={formData.address}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                placeholder="Plot number, street, city, and postal code"
                            ></textarea>
                        </div>

                        {/* Form actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={onCancel}
                                className="px-4 py-3 border border-[#E9ECEF]  rounded-sm hover:bg-slate-50  text-sm transition-all flex items-center justify-center gap-2"
                            >
                                <XCircle size={18} /> Discard entries
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d]  text-sm transition-all shadow-sm flex items-center justify-center gap-2"
                            >
                                <Save size={18} /> {initialData ? 'Update supplier records' : 'Save supplier profile'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="bg-[#07508f]/5 border-l-4 border-[#07508f] p-4">
                    <p className="text-xs text-[#07508f] ">
                        Note: Verified suppliers will be visible in the procurement and asset management modules immediately after saving.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default SupplierForm;