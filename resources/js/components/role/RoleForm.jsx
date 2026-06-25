import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, XCircle, ShieldCheck, AlignLeft, ToggleLeft } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input';

const RoleForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const [formData, setFormData] = useState({
        name: '',
        description: '',
        is_active: 1
    });

    const [loading, setLoading] = useState(false);

    const fetchRoleData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/role-show/${id}`);
                const roleData = response.data.data || response.data;

                setFormData({
                    name: roleData.name || '',
                    description: roleData.description || '',
                    is_active: roleData.is_active ?? 1
                });
            } catch (error) {
                SweetAlert.error('Error!', 'Could not load role data.');
                navigate('/role-permissions');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchRoleData();
    }, [fetchRoleData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await SweetAlert.confirm(
            id ? 'Update Security Role?' : 'Define New Role?',
            "Please ensure role permissions are correctly intended."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                if (id) {
                    await axios.put(`/api/role-update/${id}`, formData);
                    // Replaced success alert with toast
                    SweetAlert.toast('Security role modified successfully.', 'success');
                } else {
                    await axios.post('/api/role-store', formData);
                    // Replaced success alert with toast
                    SweetAlert.toast('New role definition completed.', 'success');
                }
                navigate('/role-permissions');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Protocol failure during role storage.';
                SweetAlert.error('Error!', errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">

                {/* Header */}
                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate('/role-permissions')}
                        className="back-btn"
                    >
                        <ArrowLeft size={16} />
                        Back to roles
                    </button>

                    <h2 className="page-title">
                        {id ? 'Modify Security Role' : 'Define New Access Role'}
                    </h2>
                </div>

                {/* Card */}
                <div className="">
                    <form onSubmit={handleSubmit} className="space-y-2">

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">

                            {/* Role Name */}
                            <Input
                                label="Role Name"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Manager, Operator"
                                required
                            />

                            {/* Status */}
                            <div className="form-group mt-1">
                                <label className="text-label flex items-center gap-1">
                                    <ToggleLeft size={14} />
                                    System Status
                                </label>
                                <select
                                    name="is_active"
                                    value={formData.is_active}
                                    onChange={handleChange}
                                    className="form-control"
                                >
                                    <option value={1}>Authorized (Active)</option>
                                    <option value={0}>Deactivated (Inactive)</option>
                                </select>
                            </div>

                        </div>

                        {/* Description */}
                        <div className="form-group">
                            <label className="text-label flex items-center gap-1">
                                <AlignLeft size={14} />
                                Role Description
                            </label>
                            <textarea
                                name="description"
                                rows="3"
                                value={formData.description}
                                onChange={handleChange}
                                className="form-control resize-none"
                                placeholder="Describe the responsibilities and scope of this role..."
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate('/role-permissions')}
                                className="btn btn-delete border-red-500 border"
                            >
                                Discard
                            </button>

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary w-full font-bold flex justify-center items-center gap-2"
                            >
                                <Save size={16} />
                                {loading ? 'Processing...' : (id ? 'Update Registry' : 'Save Role')}
                            </button>
                        </div>

                    </form>
                </div>

            </div>
        </div>
    );
};

export default RoleForm;