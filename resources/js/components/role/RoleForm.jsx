import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, Shield, Key, FileText, ToggleRight } from 'lucide-react';
const userName = localStorage.getItem("user_name");
const userRole = localStorage.getItem("user_role");
const userEmail = localStorage.getItem('user_email');
const userRoleId = localStorage.getItem('role_id');
const depotName = localStorage.getItem('depot_name');
const RoleForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        name: '',
        slug: '',
        description: '',
        is_active: true
    });

    useEffect(() => {
        if (initialData) setFormData(initialData);
    }, [initialData]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData({
            ...formData,
            [name]: type === 'checkbox' ? checked : value
        });
    };

    const handleNameChange = (e) => {
        const nameValue = e.target.value;
        const slugValue = nameValue.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
        setFormData({ ...formData, name: nameValue, slug: slugValue });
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
                        Back to roles
                    </button>
                    <h2 className="text-2xl font- text-slate-900 tracking-tight text-right">
                        {initialData ? 'Edit role configuration' : 'Define new system role'}
                    </h2>
                </div>

                {/* Form card */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs    tracking-widest">Permission architecture</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Role Name */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Shield size={16} className="text-[#07508f]" /> Role name
                                </label>
                                <input
                                    name="name"
                                    required
                                    value={formData.name}
                                    onChange={handleNameChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="e.g. Regional manager"
                                />
                            </div>

                            {/* Role Slug (System Key) */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    <Key size={16} className="text-[#07508f]" /> Role slug (System key)
                                </label>
                                <input
                                    name="slug"
                                    readOnly
                                    value={formData.slug}
                                    className="w-full px-4 py-3 bg-slate-100 border border-[#E9ECEF] rounded-sm outline-none   text-xs cursor-not-allowed"
                                    placeholder="auto-generated-slug"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">
                                <FileText size={16} className="text-[#07508f]" /> Role description
                            </label>
                            <textarea
                                name="description"
                                rows="3"
                                value={formData.description}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                placeholder="Define the operational scope and access limits for this role..."
                            ></textarea>
                        </div>

                        {/* Active Status Toggle */}
                        <div className="flex items-center gap-4 p-4 bg-slate-50 border border-[#E9ECEF] rounded-sm w-fit">
                            <div className="flex items-center gap-2 text-sm  ">
                                <ToggleRight size={20} className={formData.is_active ? "text-[#07508f]" : ""} />
                                <span>Role status: {formData.is_active ? 'Active' : 'Disabled'}</span>
                            </div>
                            <input
                                type="checkbox"
                                name="is_active"
                                checked={formData.is_active}
                                onChange={handleChange}
                                className="w-5 h-5 accent-[#07508f] cursor-pointer"
                            />
                        </div>

                        {/* Form actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={onCancel}
                                className="px-4 py-3 border border-[#E9ECEF]  rounded-sm hover:bg-slate-50  text-sm transition-all flex items-center justify-center gap-2"
                            >
                                <XCircle size={18} /> Discard changes
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d]  text-sm transition-all shadow-sm flex items-center justify-center gap-2"
                            >
                                <Save size={18} /> {initialData ? 'Update role configuration' : 'Confirm role creation'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="bg-[#1A2E40]/5 border-l-4 border-[#1A2E40] p-4">
                    <p className="text-xs text-[#1A2E40]  leading-relaxed">
                        Security warning: Altering role definitions can lead to immediate permission shifts for all users assigned to this key. Ensure the role slug matches your backend permission logic.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default RoleForm;