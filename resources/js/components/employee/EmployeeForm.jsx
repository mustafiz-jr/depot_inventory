import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, User, Briefcase, Phone, MapPin, Calendar, DollarSign, Building2, ShieldCheck } from 'lucide-react';

const EmployeeForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        name: '', designation: '', phone: '', email: '', address: '', joining_date: '', salary: '', status: 'active', depot_id: ''
    });
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    useEffect(() => {
        if (initialData) setFormData(initialData);
    }, [initialData]);

    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4  text-slate-800">
            <div className=" mx-auto space-y-4">

                {/* Administrative Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button onClick={onCancel} className="flex items-center gap-2  hover:text-[#07508f]  text-sm transition-colors group">
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Exit to Directory
                    </button>
                    <div className="text-right">
                        <h2 className="text-2xl font- text-slate-900 tracking-tight ">
                            {initialData ? 'Modify Personnel Record' : 'Staff Onboarding Protocol'}
                        </h2>
                        <p className="text-sm font-black text-[#07508f]  tracking-[0.2em] mt-1">
                            Registry Node: HR-Internal-004
                        </p>
                    </div>
                </div>

                {/* Main Form Body */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden border-t-4 border-t-[#07508f]">
                    <form onSubmit={handleSubmit} className="p-10 space-y-4">

                        {/* Section 1: Professional Identity */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <ShieldCheck size={18} className="text-[#07508f]" />
                                <h3 className="text-sm  text-slate-900  tracking-wider">Professional Profile</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Full Legal Name *</label>
                                    <input name="name" required value={formData.name} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900  tracking-tight"
                                        placeholder="STAFF NAME" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Designation *</label>
                                    <input name="designation" required value={formData.designation} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900  tracking-tight"
                                        placeholder="JOB ROLE" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Assigned Depot ID *</label>
                                    <div className="relative">
                                        <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="depot_id" type="text" required value={formData.depot_id} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900"
                                            placeholder="DEP-000" />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Section 2: Contact & Logistics */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <Phone size={18} className="text-[#07508f]" />
                                <h3 className="text-sm  text-slate-900  tracking-wider">Communication & Logistics</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Official Contact Number</label>
                                    <input name="phone" value={formData.phone} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900 tracking-widest"
                                        placeholder="+880 XXXX-XXXXXX" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Email Address</label>
                                    <input name="email" type="email" value={formData.email} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900"
                                        placeholder="name@company.com" />
                                </div>
                                <div className="md:col-span-2 space-y-2">
                                    <label className="text-sm flex items-center gap-2">Permanent Address</label>
                                    <textarea name="address" rows="2" value={formData.address} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-xs  text-slate-900  resize-none"
                                        placeholder="STREET, AREA, CITY"></textarea>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Financial & Tenure */}
                        <section className="bg-[#FBFBFB] p-4 border border-[#E9ECEF] rounded-sm space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Base Monthly Salary *</label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-[#07508f]">BDT</span>
                                        <input name="salary" type="text" required value={formData.salary} onChange={handleChange}
                                            className="w-full pl-12 pr-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-black text-slate-900"
                                            placeholder="0.00" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Onboarding Date *</label>
                                    <input name="joining_date" type="date" required value={formData.joining_date} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-xs font-black text-slate-900 " />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Authorization Status</label>
                                    <select name="status" value={formData.status} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-xs font-black text-slate-900  tracking-widest cursor-pointer appearance-none">
                                        <option value="active">Active Service</option>
                                        <option value="inactive">Inactive / Suspended</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-10 border-t ">
                            <button type="button" onClick={onCancel} className="flex-1 flex items-center justify-center gap-2 p-2 border border-[#E9ECEF]  rounded-sm hover:bg-[#1A2E40] hover:text-white hover:border-[#1A2E40] font-black  text-sm tracking-[0.2em] transition-all">
                                <XCircle size={16} /> Discard Protocol
                            </button>
                            <button type="submit" className="flex-1 flex items-center justify-center gap-2 p-2 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d] font-black  text-sm tracking-[0.2em] shadow-sm transition-all">
                                <Save size={16} /> {initialData ? 'Update Core Record' : 'Confirm Personnel Onboarding'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default EmployeeForm;