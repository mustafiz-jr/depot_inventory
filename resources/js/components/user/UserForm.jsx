import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, XCircle, Building2, User, Mail, Lock, ShieldCheck, Power } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input';

const UserForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const currentUserRole = localStorage.getItem('user_role');
    const currentUserDepotId = localStorage.getItem('depot_id');

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role_id: '',
        depot_id: '',
        status: 1
    });

    const [depots, setDepots] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchDependencies = useCallback(async () => {
        try {
            const [roleRes, depotRes] = await Promise.all([
                axios.get('/api/role-list'),
                currentUserRole === 'super-admin' ? axios.get('/api/depots') : Promise.resolve({ data: [] })
            ]);
            setRoles(roleRes.data);
            if (depotRes) setDepots(depotRes.data);
        } catch (error) {
            console.error("Dependency fetch error:", error);
        }
    }, [currentUserRole]);

    const fetchUserData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/user-show/${id}`);
                const userData = response.data.data;
                setFormData({
                    name: userData.name || '',
                    email: userData.email || '',
                    password: '',
                    role_id: userData.role_id || '',
                    depot_id: userData.depot_id || '',
                    status: userData.status
                });
            } catch (error) {
                Swal.fire('Error!', 'Could not load user data.', 'error');
                navigate('/user-management');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDependencies();
        fetchUserData();

        if (!id && currentUserRole !== 'super-admin' && currentUserDepotId) {
            setFormData(prev => ({ ...prev, depot_id: currentUserDepotId }));
        }
    }, [fetchDependencies, fetchUserData, id, currentUserRole, currentUserDepotId]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (currentUserRole === 'super-admin' && !formData.depot_id) {
            return Swal.fire('Error!', 'Please assign a depot to this user.', 'warning');
        }
        if (!formData.role_id) {
            return Swal.fire('Error!', 'Please select a user role.', 'warning');
        }

        const result = await Swal.fire({
            title: id ? 'Update User Record?' : 'Confirm Registration?',
            text: "Please verify all entity details before saving.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Confirm!'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };

                if (currentUserRole !== 'super-admin') {
                    dataToSubmit.depot_id = currentUserDepotId;
                }

                if (id && !dataToSubmit.password) {
                    delete dataToSubmit.password;
                }

                if (id) {
                    await axios.put(`/api/user-update/${id}`, dataToSubmit);
                    Swal.fire('Updated!', 'User profile modified.', 'success');
                } else {
                    await axios.post('/api/user-store', dataToSubmit);
                    Swal.fire('Created!', 'New user registered successfully.', 'success');
                }
                navigate('/user-management');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Failed to save user.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-2">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        onClick={() => navigate('/user-management')}
                        className="flex items-center gap-2 hover:text-[#07508f] text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to User List
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900">
                        {id ? 'Update User Access' : 'Create New User'}
                    </h2>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Name */}
                            <Input
                                label={<span><User size={16} className="inline mr-1 text-[#07508f]" /> Full Name *</span>}
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Enter user's full name"
                                required
                            />

                            {/* Email */}
                            <Input
                                label={<span><Mail size={16} className="inline mr-1 text-[#07508f]" /> Email Address *</span>}
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="example@domain.com"
                                required
                            />

                            {/* Password */}
                            <Input
                                label={<span><Lock size={16} className="inline mr-1 text-[#07508f]" /> Password {id && '(Leave blank to keep current)'}</span>}
                                name="password"
                                type="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="••••••••"
                                required={!id}
                            />

                            {/* Role Selection */}
                            {currentUserRole != 'super-admin' ? '' :
                                <div className="flex flex-col gap-1">
                                    <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                        <ShieldCheck size={16} className="text-[#07508f]" /> Assign Role *
                                    </label>
                                    <select
                                        name="role_id"
                                        required
                                        value={formData.role_id}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white"
                                    >
                                        <option value="">Select Role</option>
                                        {roles.map(role => (
                                            <option key={role.id} value={role.id}>{role.name}</option>
                                        ))}
                                    </select>
                                </div>
                            }


                            {/* Depot Selection - Super Admin Only */}
                            {currentUserRole === 'super-admin' && (
                                <div className="flex flex-col gap-1">
                                    <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                        <Building2 size={16} className="text-[#07508f]" /> Assigned Depot *
                                    </label>
                                    <select
                                        name="depot_id"
                                        required
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white"
                                    >
                                        <option value="">Select Depot</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id}>{depot.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Status Selection */}
                            <div className="flex flex-col">
                                <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                    <Power size={16} className="text-[#07508f]" /> Account Status
                                </label>
                                <select
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white"
                                >
                                    <option value={1}>Active</option>
                                    <option value={0}>Inactive</option>
                                </select>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={() => navigate('/user-management')}
                                className="px-4 py-3 border border-[#E9ECEF] rounded-sm hover:bg-slate-50 text-sm font-bold transition-all flex items-center justify-center gap-2 flex-1"
                            >
                                <XCircle size={18} /> Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#064073] text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 flex-1"
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update User' : 'Register User')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default UserForm;