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
            text: id ? "Updates will affect login credentials." : "This will create a new depot account.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--danger)',
            confirmButtonText: 'Yes, Proceed'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                if (id) {
                    await axios.put(`/api/depot-update/${id}`, formData);
                    Swal.fire('Success!', 'Depot updated.', 'success');
                } else {
                    await axios.post('/api/depot-store', formData);
                    Swal.fire('Created!', 'New Depot established.', 'success');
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
        <div className="bg-[#F4F7F9] p-2 md:p-4">
            <div className=" mx-auto space-y-2">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => navigate('/depot-management')}
                        className="text-xs font-bold flex items-center gap-1 hover:opacity-80 transition-all"
                        style={{ color: 'var(--primary)' }}
                    >
                        <ArrowLeft size={16} /> BACK TO LIST
                    </button>
                    <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                        {id ? 'Modify Depot' : 'Register New Depot'}
                    </h2>
                </div>

                <div className=" overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                    {/* Sub-header */}
                    <div className="px-4 py-2 border-b flex items-center gap-2" style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border)' }}>
                        <ShieldCheck size={16} style={{ color: 'var(--primary)' }} />
                        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                            Depot & Administrative Account Details
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-2">
                        {/* Section 1: Entity Information */}
                        <div className="space-y-2">
                            <h3 className="text-xs font-bold border-l-4 pl-2 uppercase tracking-wide" style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}>
                                Entity Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label={<span className="text-label"><Building2 size={14} className="inline mr-1" /> Depot Name *</span>}
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label={<span className="text-label"><ShieldCheck size={14} className="inline mr-1" /> System Username *</span>}
                                    name="username"
                                    value={formData.username}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label={<span className="text-label"><User size={14} className="inline mr-1" /> Owner Name *</span>}
                                    name="owner_name"
                                    value={formData.owner_name}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label={<span className="text-label"><Phone size={14} className="inline mr-1" /> Contact Phone *</span>}
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                            </div>
                            <div className="form-group">
                                <label className="text-label flex items-center gap-1 mb-1">
                                    <MapPin size={14} /> Physical Address
                                </label>
                                <textarea
                                    name="address"
                                    rows="2"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="form-control resize-none"
                                    placeholder="Complete street address"
                                ></textarea>
                            </div>
                        </div>

                        {/* Section 2: Credentials */}
                        <div className="p-4 rounded-md border" style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border)' }}>
                            <h3 className="text-xs font-bold border-l-4 pl-2 uppercase tracking-wide mb-4" style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}>
                                Account Credentials
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label={<span className="text-label"><Mail size={14} className="inline mr-1" /> Login Email *</span>}
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label={<span className="text-label"><Lock size={14} className="inline mr-1" /> {id ? 'Reset Password' : 'Password *'}</span>}
                                    name="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required={!id}
                                    placeholder={id ? "Leave blank to keep current" : "Min 6 chars"}
                                    className="form-control"
                                />
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex flex-col md:flex-row gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => navigate('/depot-management')}
                                className="btn btn-delete border-red-500 border"
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2"
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update Depot' : 'Register Depot')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DepotForm;