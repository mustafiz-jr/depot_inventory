import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Building2, User, Phone, MapPin, Mail, Lock } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Input from '../form/Input';

const DepotForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const [loading, setLoading] = useState(false);
    const isEditMode = !!id;

    const [formData, setFormData] = useState({
        name: '',
        username: '',
        owner_name: '',
        phone: '',
        address: '',
        email: '',
        password: '',
    });

    const fetchDepotData = useCallback(async () => {
        if (!isEditMode) return;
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
            });
        } catch (error) {
            SweetAlert.error('Error!', 'Failed to retrieve depot details.');
            navigate('/depot-management');
        } finally {
            setLoading(false);
        }
    }, [id, isEditMode, navigate]);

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
            setFormData({ ...formData, [name]: value });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isEditMode) {
            if (!formData.email) {
                return SweetAlert.error('Error', 'Email is required.');
            }
            if (!formData.password || formData.password.length < 6) {
                return SweetAlert.error('Error', 'Password must be at least 6 characters.');
            }
        }

        const confirmMsg = isEditMode
            ? 'This will update depot information only. User email/password will not be changed.'
            : 'This will create a new depot with an admin user account.';

        const result = await SweetAlert.confirm(
            isEditMode ? 'Update Depot?' : 'Register Depot?',
            confirmMsg
        );

        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            let payload = {};

            if (isEditMode) {
                payload = {
                    name: formData.name,
                    username: formData.username,
                    owner_name: formData.owner_name,
                    phone: formData.phone,
                    address: formData.address,
                };
                await axios.put(`/api/depot-update/${id}`, payload);
                SweetAlert.toast('Depot updated successfully.', 'success');
            } else {
                payload = {
                    name: formData.name,
                    username: formData.username,
                    owner_name: formData.owner_name,
                    phone: formData.phone,
                    address: formData.address,
                    email: formData.email,
                    password: formData.password,
                    password_confirmation: formData.password, 
                };
                await axios.post('/api/depot-store', payload);
                SweetAlert.toast('New Depot Registered successfully.', 'success');
            }

            navigate('/depot-management');
        } catch (error) {
            const errorMsg = error.response?.data?.message || 'Transaction failed.';
            SweetAlert.error('Error!', errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate('/depot-management')}
                        className="back-btn"
                    >
                        <ArrowLeft size={16} /> Back to list
                    </button>
                    <h2 className="page-title">
                        {isEditMode ? 'Modify Depot' : 'Register New Depot'}
                    </h2>
                </div>

                <form onSubmit={handleSubmit} className="space-y-2">
                    <div className="space-y-2">
                        <h3 className="text-xs font-bold border-l-4 pl-2 tracking-wide mb-2" style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}>
                            <Building2 size={14} className="inline mr-1" /> Depot Information
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <Input
                                label="Depot Name"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                icon={Building2}
                            />
                            <Input
                                label="System Username"
                                name="username"
                                value={formData.username}
                                onChange={handleChange}
                                required
                                icon={Building2}
                            />
                            <Input
                                label="Owner Name"
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                required
                                icon={User}
                            />
                            <Input
                                label="Contact Number"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                                icon={Phone}
                            />
                        </div>
                        <div className="form-group">
                            <label className="text-label flex items-center gap-1 mb-1">
                                <MapPin size={14} /> Company Location
                            </label>
                            <textarea
                                name="address"
                                rows="3"
                                value={formData.address}
                                onChange={handleChange}
                                className="form-control resize-none"
                                placeholder="Complete street address"
                            />
                        </div>
                    </div>

                    {!isEditMode && (
                        <div className="p-4 border border-gray-200 rounded">
                            <h3 className="text-xs font-bold border-l-4 pl-2 tracking-wide mb-4" style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}>
                                <Lock size={14} className="inline mr-1" /> Admin Account Credentials
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <Input
                                    label="Login Email"
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                    icon={Mail}
                                />
                                <Input
                                    label="Password"
                                    name="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required
                                    placeholder="Min 6 characters"
                                    icon={Lock}
                                />
                            </div>
                            <p className="text-xs text-gray-500 mt-2">
                                ⚠️ The user will be created with <strong>Admin</strong> role by default.
                                You can change roles later from the User Management section.
                            </p>
                        </div>
                    )}

                    {isEditMode && (
                        <div className="p-3 bg-gray-50 border border-gray-200 rounded">
                            <p className="text-sm text-gray-600">
                                <strong>Note:</strong> To update the login email or password,
                                please use the <strong>User Management</strong> section.
                            </p>
                            {formData.email && (
                                <p className="text-sm text-gray-500 mt-1">
                                    Current login email: <strong>{formData.email}</strong>
                                </p>
                            )}
                        </div>
                    )}

                    <div className="flex gap-3 pt-2">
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
                            {loading ? 'Processing...' : (isEditMode ? 'Update Depot' : 'Register Depot')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default DepotForm;