import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, XCircle, Building2, User, Mail, Phone, MapPin, Lock, ShieldCheck } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Input from '../form/Input';

const DepotForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        username: '',
        owner_name: '',
        phone: '',
        address: '',
        email: '',
        password: '',
        role_id: 2,
    });

    const fetchDepotData = useCallback(async () => {
        if (id) {
            setLoading(true);
            try {
                const response = await axios.get(`/api/depot-show/${id}`);
                const data = response.data;
                setFormData({
                    name: data.name || '',
                    username: data.username || '',
                    owner_name: data.owner_name || '',
                    phone: data.phone || '',
                    address: data.address || '',
                    email: data.user?.email || '',
                    password: '',
                    role_id: data.user?.role_id || 2,
                });
            } catch (error) {
                Swal.fire('Error!', 'Failed to retrieve depot details.', 'error');
                navigate('/depot-management');
            } finally {
                setLoading(false);
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepotData();
    }, [fetchDepotData]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (name === 'name') {
            const generatedUsername = value
                .toLowerCase()
                .replace(/\s+/g, '_')
                .replace(/[^a-z0-9_]/g, '');

            setFormData({
                ...formData,
                name: value,
                username: generatedUsername
            });
        } else {
            setFormData({
                ...formData,
                [name]: value
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await Swal.fire({
            title: id ? 'Update Depot?' : 'Register Depot?',
            text: id ? "Updates will affect login credentials for this depot." : "This will create a new depot and an admin user account.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Proceed'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                if (id) {
                    await axios.put(`/api/depot-update/${id}`, formData);
                    Swal.fire('Success!', 'Depot registry updated.', 'success');
                } else {
                    await axios.post('/api/depot-store', formData);
                    Swal.fire('Created!', 'New Depot and Admin account established.', 'success');
                }
                navigate('/depot-management');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Transaction failed.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[#F8F9FA] p-4 text-slate-800">
            <div className="mx-auto space-y-4">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/depot-management')}
                        className="text-sm text-[#07508f] font-bold mb-6 flex items-center gap-1 hover:underline"
                    >
                        <ArrowLeft size={18} /> Back to Depots
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900">
                        {id ? 'Modify Depot' : 'Register New Depot'}
                    </h2>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB] flex items-center gap-2">
                        <ShieldCheck size={16} className="text-[#07508f]" />
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Depot & Administrative Account Details</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-8">
                        {/* Section 1: Depot Identity */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-black text-[#07508f] border-l-4 border-[#07508f] pl-2">Entity Information</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                <Input
                                    label={<span><Building2 size={16} className="inline mr-1 text-[#07508f]" /> Depot Name *</span>}
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="e.g., Dhaka Central Depot"
                                    required
                                />
                                <Input
                                    label={<span><ShieldCheck size={16} className="inline mr-1 text-[#07508f]" /> System Username *</span>}
                                    name="username"
                                    value={formData.username}
                                    onChange={handleChange}
                                    placeholder="e.g., daka_01"
                                    required
                                />
                                <Input
                                    label={<span><User size={16} className="inline mr-1 text-[#07508f]" /> Owner Name *</span>}
                                    name="owner_name"
                                    value={formData.owner_name}
                                    onChange={handleChange}
                                    placeholder="Enter full name"
                                    required
                                />
                                <Input
                                    label={<span><Phone size={16} className="inline mr-1 text-[#07508f]" /> Contact Phone *</span>}
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="+880"
                                    required
                                />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                    <MapPin size={16} className="text-[#07508f]" /> Physical Address
                                </label>
                                <textarea
                                    name="address"
                                    rows="2"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                    placeholder="Complete street address"
                                ></textarea>
                            </div>
                        </div>

                        {/* Section 2: Login Credentials */}
                        <div className="space-y-4 bg-slate-50 p-4 rounded-sm border border-slate-200">
                            <h3 className="text-sm font-black text-[#07508f] border-l-4 border-[#07508f] pl-2">Admin Account Credentials</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                <Input
                                    label={<span><Mail size={16} className="inline mr-1 text-[#07508f]" /> Login Email *</span>}
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="."
                                    required
                                />
                                <Input
                                    label={<span><Lock size={16} className="inline mr-1 text-[#07508f]" /> {id ? 'Reset Password (Optional)' : 'Initial Password *'}</span>}
                                    name="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder={id ? "••••••••" : "Minimum 6 characters"}
                                    required={!id}
                                />
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-4">
                            <button
                                type="button"
                                onClick={() => navigate('/depot-management')}
                                className="px-4 py-3 border border-[#E9ECEF] rounded-sm hover:bg-slate-50 text-sm font-bold transition-all flex items-center justify-center gap-2 flex-1"
                            >
                                <XCircle size={18} /> Discard Changes
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#064073] text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 flex-1"
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update Depot Details' : 'Finalize Registration')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DepotForm;