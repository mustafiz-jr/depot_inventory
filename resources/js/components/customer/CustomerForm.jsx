import React, { useState, useEffect } from 'react';// রাউটিং এর জন্য ইম্পোর্ট
import { ArrowLeft, Save, XCircle, Building2, User, Phone, Mail, MapPin, Fingerprint } from 'lucide-react';

const CustomerForm = ({ customers, onSave }) => {
    const navigate = useNavigate();
    const { id } = useParams();

    const [formData, setFormData] = useState({
        organization_name: '',
        owner_name: '',
        phone: '',
        email: '',
        address: ''
    });
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');

    useEffect(() => {
        if (id && customers) {
            const customerToEdit = customers.find(c => c.id === parseInt(id));
            if (customerToEdit) setFormData(customerToEdit);
        }
    }, [id, customers]);

    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);

        navigate('/customerList');
    };


    const handleBack = () => navigate('/customerList');

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-4">

                {/* Protocol Header */}
                <div className="flex items-center justify-between border-b pb-6">
                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            onClick={handleBack}
                            className="p-2 border bg-white hover:border-[#07508f] hover:text-[#07508f] transition-all rounded-sm group"
                        >
                            <ArrowLeft size={20} strokeWidth={2.5} />
                        </button>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tighter">
                                {id ? 'Modify Client Registry' : 'New Corporate Enrollment'}
                            </h2>
                            <p className="text-sm  text-[#07508f] tracking-[0.2em]">
                                Customer Identification Protocol
                            </p>
                        </div>
                    </div>
                    <div className="hidden md:block text-right">
                        <div className="text-sm font-black">Registry Status</div>
                        <div className="flex items-center gap-2 text-[#07508f]  text-xs">
                            <Fingerprint size={14} /> ACTIVE_ENROLLMENT
                        </div>
                    </div>
                </div>

                {/* Form Core */}
                <div className="bg-white border shadow-sm rounded-sm overflow-hidden border-t-4 border-t-[#07508f]">
                    <form onSubmit={handleSubmit} className="p-10 space-y-4">

                        {/* Section 1: Entity Identification */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-black text-slate-900 tracking-[0.15em] flex items-center gap-2">
                                <span className="w-1.5 h-1.5 bg-[#07508f] rounded-full"></span>
                                Primary Entity Details
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">
                                        <Building2 size={12} strokeWidth={3} /> Organization Name *
                                    </label>
                                    <input
                                        name="organization_name"
                                        required
                                        value={formData.organization_name}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#FBFBFB] border focus:border-[#07508f] focus:bg-white outline-none text-xs  text-slate-800 tracking-tight transition-all"
                                        placeholder="LEGAL ENTITY NAME"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">
                                        <User size={12} strokeWidth={3} /> Lead Stakeholder *
                                    </label>
                                    <input
                                        name="owner_name"
                                        required
                                        value={formData.owner_name}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#FBFBFB] border focus:border-[#07508f] focus:bg-white outline-none text-xs  text-slate-800 tracking-tight transition-all"
                                        placeholder="OWNER / REPRESENTATIVE"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Contact Matrix */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-black text-slate-900 tracking-[0.15em] flex items-center gap-2">
                                <span className="w-1.5 h-1.5 bg-[#07508f] rounded-full"></span>
                                Communication Matrix
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">
                                        <Phone size={12} strokeWidth={3} /> Primary Line
                                    </label>
                                    <input
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#FBFBFB] border focus:border-[#07508f] focus:bg-white outline-none text-xs  text-slate-800 tracking-widest transition-all"
                                        placeholder="+880 1XXX-XXXXXX"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">
                                        <Mail size={12} strokeWidth={3} /> Official Email
                                    </label>
                                    <input
                                        name="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#FBFBFB] border focus:border-[#07508f] focus:bg-white outline-none text-xs  text-slate-800 lowercase transition-all"
                                        placeholder="billing@company.com"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Geolocation */}
                        <div className="space-y-3 pt-2">
                            <label className="text-sm flex items-center gap-2">
                                <MapPin size={12} className="text-[#1A2E40]" strokeWidth={3} /> Registered Address
                            </label>
                            <textarea
                                name="address"
                                rows="3"
                                value={formData.address}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#FBFBFB] border focus:border-[#07508f] focus:bg-white outline-none text-xs  text-slate-800 tracking-wide transition-all resize-none"
                                placeholder="STREET, SUITE, AREA, CITY"
                            ></textarea>
                        </div>

                        {/* Action Bar */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-10 border-t ">
                            <button
                                type="button"
                                onClick={handleBack}
                                className="flex-1 flex items-center justify-center gap-2 p-2 border hover:bg-[#1A2E40] hover:text-white hover:border-[#1A2E40] font-black text-sm tracking-[0.2em] transition-all"
                            >
                                <XCircle size={16} /> Discard Protocol
                            </button>
                            <button
                                type="submit"
                                className="flex-1 flex items-center justify-center gap-2 p-2 bg-[#07508f] text-white font-black text-sm tracking-[0.2em] hover:bg-[#237a7a] shadow-md transition-all"
                            >
                                <Save size={16} /> {id ? 'Update Core Record' : 'Confirm Registration'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CustomerForm;