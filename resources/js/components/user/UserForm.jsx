import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, User, Mail, Lock, ShieldCheck, Building2, Check } from 'lucide-react';

const UserForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        depot_id: '',
        role_id: '',
        name: '',
        email: '',
        password: '',
        status: 0 // 0 for Inactive, 1 for Active
    });
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    useEffect(() => {
        if (initialData) {
            setFormData({ ...initialData, password: '' });
        }
    }, [initialData]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData({
            ...formData,
            [name]: type === 'checkbox' ? (checked ? 1 : 0) : value
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4  text-slate-800">
            <div className="mx-auto space-y-4">

                {/* Header section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        onClick={onCancel}
                        className="flex items-center gap-2  hover:text-[#07508f]  text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to user list
                    </button>
                    <h2 className="text-2xl font- text-slate-900 tracking-tight">
                        {initialData ? 'Update user access' : 'Create system user'}
                    </h2>
                </div>

                {/* Form card */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs    tracking-widest">Account information</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Full name */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <User size={16} className="text-[#07508f]" /> Full name
                                </label>
                                <input
                                    name="name"
                                    required
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="Enter full legal name"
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
                                    required
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="operator@enterprise.com"
                                />
                            </div>

                            {/* Password */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Lock size={16} className="text-[#07508f]" /> {initialData ? 'New password (optional)' : 'System password'}
                                </label>
                                <input
                                    name="password"
                                    type="password"
                                    required={!initialData}
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="••••••••"
                                />
                            </div>

                            {/* Depot assignment */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Building2 size={16} className="text-[#07508f]" /> Assign depot
                                </label>
                                <select
                                    name="depot_id"
                                    required
                                    value={formData.depot_id}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm appearance-none"
                                >
                                    <option value="">Select a location</option>
                                    <option value="1">Main headquarters</option>
                                    <option value="2">South regional depot</option>
                                </select>
                            </div>

                            {/* System role */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <ShieldCheck size={16} className="text-[#07508f]" /> System role
                                </label>
                                <select
                                    name="role_id"
                                    required
                                    value={formData.role_id}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm appearance-none"
                                >
                                    <option value="">Select access level</option>
                                    <option value="1">System administrator</option>
                                    <option value="2">Inventory manager</option>
                                </select>
                            </div>

                            {/* Status selection */}
                            <div className="space-y-2">
                                <label className="text-sm   block">Account status</label>
                                <div className="flex gap-4 h-12 items-center">
                                    <label className="flex items-center gap-2 cursor-pointer group">
                                        <input
                                            type="radio"
                                            name="status"
                                            checked={formData.status === 1}
                                            onChange={() => setFormData({ ...formData, status: 1 })}
                                            className="sr-only"
                                        />
                                        <div className={`w-5 h-5 border-2 flex items-center justify-center rounded-sm transition-all ${formData.status === 1 ? 'border-[#07508f] bg-[#07508f]' : ''}`}>
                                            {formData.status === 1 && <Check size={14} className="text-white" />}
                                        </div>
                                        <span className={`text-sm  ${formData.status === 1 ? 'text-slate-900' : ''}`}>Active</span>
                                    </label>

                                    <label className="flex items-center gap-2 cursor-pointer group">
                                        <input
                                            type="radio"
                                            name="status"
                                            checked={formData.status === 0}
                                            onChange={() => setFormData({ ...formData, status: 0 })}
                                            className="sr-only"
                                        />
                                        <div className={`w-5 h-5 border-2 flex items-center justify-center rounded-sm transition-all ${formData.status === 0 ? 'border-[#1A2E40] bg-[#1A2E40]' : ''}`}>
                                            {formData.status === 0 && <Check size={14} className="text-white" />}
                                        </div>
                                        <span className={`text-sm  ${formData.status === 0 ? 'text-slate-900' : ''}`}>Inactive</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={onCancel}
                                className="px-4 py-3 border border-[#E9ECEF]  rounded-sm hover:bg-slate-50  text-sm transition-all"
                            >
                                Discard changes
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d]  text-sm transition-all flex items-center justify-center gap-2"
                            >
                                <Save size={18} /> {initialData ? 'Update user profile' : 'Register system user'}
                            </button>
                        </div>
                    </form>
                </div>

                <p className="text-center text-xs  font-medium ">
                    All fields marked with an asterisk are required for system authentication.
                </p>
            </div>
        </div>
    );
};

export default UserForm;