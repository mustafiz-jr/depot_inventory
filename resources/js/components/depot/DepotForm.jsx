import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Building2, User, Mail, Phone, MapPin, Lock, ShieldCheck, Clock, Power } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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
        deactivation_scheduled_at: '',
        status: 1,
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
                    deactivation_scheduled_at: data.deactivation_scheduled_at || '',
                    status: data.status ?? 1,
                });
            } catch (error) {
                SweetAlert.error('Error!', 'Failed to retrieve depot details.');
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

        const result = await SweetAlert.confirm(
            id ? 'Update Depot?' : 'Register Depot?',
            id ? "Updates will affect login credentials." : "This will create a new depot account."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };


                if (!dataToSubmit.deactivation_scheduled_at) {
                    delete dataToSubmit.deactivation_scheduled_at;
                }

                if (id && !dataToSubmit.password) {
                    delete dataToSubmit.password;
                }

                delete dataToSubmit.status;

                if (id) {
                    await axios.put(`/api/depot-update/${id}`, dataToSubmit);
                    SweetAlert.toast('Depot updated successfully.', 'success');
                } else {
                    await axios.post('/api/depot-store', dataToSubmit);
                    SweetAlert.toast('New Depot Registered successfully.', 'success');
                }
                navigate('/depot-management');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Transaction failed.';
                SweetAlert.error('Error!', errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                {/* Header Section */}
                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate('/depot-management')}
                        className='back-btn'
                    >
                        <ArrowLeft size={16} /> Back to list
                    </button>
                    <h2 className='page-title'>
                        {id ? 'Modify Depot' : 'Register New Depot'}
                    </h2>
                </div>

                <div className=''>
                    <form onSubmit={handleSubmit} className="space-y-2">
                        {/* Section 1: Entity Information */}
                        <div className="space-y-2">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <Input
                                    label='Depot Name'
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label="System Username"
                                    name="username"
                                    value={formData.username}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label='Owner Name'
                                    name="owner_name"
                                    value={formData.owner_name}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label='Contact Number'
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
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
                                ></textarea>
                            </div>
                        </div>

                        {/* Section 2: Credentials */}
                        <div className="p-4">
                            <h3 className="text-xs font-bold border-l-4 pl-2 tracking-wide mb-4" style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}>
                                Account Credentials
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <Input
                                    label='Login Email/Username'
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                    className="form-control"
                                />
                                <Input
                                    label='Password'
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

                        <div className="p-4 border-t border-gray-200">
                            <h3 className="text-xs font-bold border-l-4 pl-2 tracking-wide mb-4" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>
                                <Clock size={14} className="inline mr-1" /> Deactivation Schedule
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <div className="form-group">
                                    <label className="text-label flex items-center gap-1 mb-1">
                                        <Clock size={14} /> Schedule Deactivation
                                    </label>
                                    <input
                                        type="datetime-local"
                                        name="deactivation_scheduled_at"
                                        value={formData.deactivation_scheduled_at}
                                        onChange={handleChange}
                                        className="form-control"
                                    />
                                    <small className="text-xs text-gray-500">
                                        Set date & time when this depot will be automatically deactivated.
                                        Leave blank to remove schedule.
                                    </small>
                                </div>

                                {id && (
                                    <div className="form-group flex items-end">
                                        <div className="w-full p-3 rounded-lg border" style={{ borderColor: formData.status === 1 ? 'var(--success)' : 'var(--danger)' }}>
                                            <div className="flex items-center gap-2">
                                                <Power size={16} className={formData.status === 1 ? 'active-badge' : 'inactive-badge'} />
                                                <span className="font-medium">
                                                    Current Status: {formData.status === 1 ? ' Active' : ' Inactive'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                Use the "Toggle Status" button in the depot list to change.
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex gap-3">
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