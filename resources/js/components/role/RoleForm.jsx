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
                    SweetAlert.success('Updated!', 'Security role modified successfully.');
                } else {
                    await axios.post('/api/role-store', formData);
                    SweetAlert.success('Saved!', 'New role definition completed.');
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
        <div className="" style={{ background: "var(--bg-main)" }}>
            <div className="space-y-2">

                {/* Header */}
                <div className="flex justify-between items-center">
                    <button
                        type="button"
                        onClick={() => navigate('/role-permissions')}
                        className="text-small flex items-center gap-1"
                        style={{ color: "var(--primary)" }}
                    >
                        <ArrowLeft size={16} />
                        Back to roles
                    </button>

                    <h2 className="text-heading text-right">
                        {id ? 'Modify Security Role' : 'Define New Access Role'}
                    </h2>
                </div>

                {/* Card */}
                <div className="">
                    <div className="ui-card-header text-subtitle">
                        Role Metadata & Authority
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-2">

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            {/* Role Name */}
                            <Input
                                label={
                                    <span className="text-label">
                                        <ShieldCheck size={14} className="inline mr-1" />
                                        Role Name *
                                    </span>
                                }
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Manager, Operator"
                                required
                            />

                            {/* Status */}
                            <div className="form-group">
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
                                rows="4"
                                value={formData.description}
                                onChange={handleChange}
                                className="form-control resize-none"
                                placeholder="Describe the responsibilities and scope of this role..."
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-[var(--border)]">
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