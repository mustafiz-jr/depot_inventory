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
                currentUserRole === 'super-admin'
                    ? axios.get('/api/depot-list')
                    : Promise.resolve({ data: [] })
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
            } catch {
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
            return Swal.fire('Error!', 'Please assign a depot.', 'warning');
        }

        if (!formData.role_id) {
            return Swal.fire('Error!', 'Select a role.', 'warning');
        }

        const result = await Swal.fire({
            title: id ? 'Update User Record?' : 'Confirm Registration?',
            text: "Verify all details before saving.",
            icon: 'question',
            showCancelButton: true,
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'swal-confirm',
                cancelButton: 'swal-cancel'
            }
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
                    Swal.fire('Updated!', 'User modified.', 'success');
                } else {
                    await axios.post('/api/user-store', dataToSubmit);
                    Swal.fire('Created!', 'User registered.', 'success');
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
        <div className="" style={{ background: "var(--bg-main)" }}>
            <div className="space-y-2">

                {/* Header */}
                <div className="flex justify-between items-center">
                    <button
                        onClick={() => navigate('/user-management')}
                        className="text-small flex items-center gap-1"
                        style={{ color: "var(--primary)" }}
                    >
                        <ArrowLeft size={16} />
                        Back
                    </button>

                    <h2 className="text-heading">
                        {id ? 'Update User Access' : 'Create New User'}
                    </h2>
                </div>

                <div className="">
                    <form onSubmit={handleSubmit} className="space-y-2">

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            <Input
                                label={<span className="text-label"><User size={14} className="inline mr-1" /> Full Name *</span>}
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Full name"
                                required
                            />

                            <Input
                                label={<span className="text-label"><Mail size={14} className="inline mr-1" /> Email *</span>}
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="example@mail.com"
                                required
                            />

                            <Input
                                label={<span className="text-label"><Lock size={14} className="inline mr-1" /> Password</span>}
                                name="password"
                                type="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="••••••••"
                                required={!id}
                            />

                            {currentUserRole === 'super-admin' && (
                                <>
                                    <div className="form-group">
                                        <label className="text-label flex items-center gap-1">
                                            <ShieldCheck size={14} /> Assign Role *
                                        </label>
                                        <select
                                            name="role_id"
                                            required
                                            value={formData.role_id}
                                            onChange={handleChange}
                                            className="form-control"
                                        >
                                            <option value="">Select Role</option>
                                            {roles.map(role => (
                                                <option key={role.id} value={role.id}>{role.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="form-group">
                                        <label className="text-label flex items-center gap-1">
                                            <Building2 size={14} /> Assigned Depot *
                                        </label>
                                        <select
                                            name="depot_id"
                                            required
                                            value={formData.depot_id}
                                            onChange={handleChange}
                                            className="form-control"
                                        >
                                            <option value="">Select Depot</option>
                                            {depots.map(depot => (
                                                <option key={depot.id} value={depot.id}>{depot.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </>
                            )}

                            <div className="form-group">
                                <label className="text-label flex items-center gap-1">
                                    <Power size={14} /> Status
                                </label>
                                <select
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                    className="form-control"
                                >
                                    <option value={1}>Active</option>
                                    <option value={0}>Inactive</option>
                                </select>
                            </div>

                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-4">
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                className="btn btn-delete border-red-500 border"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary w-full font-bold flex justify-center items-center gap-2"
                            >
                                <Save size={16} />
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