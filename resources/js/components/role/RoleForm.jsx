import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, XCircle, ShieldCheck, AlignLeft, ToggleLeft } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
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
                Swal.fire('Error!', 'Could not load role data.', 'error');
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

        const result = await Swal.fire({
            title: id ? 'Update Security Role?' : 'Define New Role?',
            text: "Please ensure role permissions are correctly intended.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Confirm!'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                if (id) {
                    await axios.put(`/api/role-update/${id}`, formData);
                    Swal.fire('Updated!', 'Security role modified successfully.', 'success');
                } else {
                    await axios.post('/api/role-store', formData);
                    Swal.fire('Saved!', 'New role definition completed.', 'success');
                }
                navigate('/role-permissions');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Protocol failure during role storage.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-2">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/role-permissions')}
                        className="flex items-center gap-2 hover:text-[#07508f] text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to roles
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900 text-right ">
                        {id ? 'Modify Security Role' : 'Define New Access Role'}
                    </h2>
                </div>

                {/* Main Card */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs  font-bold text-slate-500 ">Role Metadata & Authority</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Role Name */}
                            <Input
                                label={<span><ShieldCheck size={16} className="inline mr-1 text-[#07508f]" /> Role Name *</span>}
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Manager, Operator"
                                required
                            />

                            {/* Status Selection */}
                            <div className="flex flex-col gap-1">
                                <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                    <ToggleLeft size={16} className="text-[#07508f]" /> System Status
                                </label>
                                <select
                                    name="is_active"
                                    value={formData.is_active}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none transition-all text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white appearance-none cursor-pointer font-medium"
                                >
                                    <option value={1}>Authorized (Active)</option>
                                    <option value={0}>Deactivated (Inactive)</option>
                                </select>
                            </div>
                        </div>

                        {/* Role Description */}
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2 ">
                                <AlignLeft size={16} className="text-[#07508f]" /> Role Description
                            </label>
                            <textarea
                                name="description"
                                rows="4"
                                value={formData.description}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                placeholder="Describe the responsibilities and scope of this role..."
                            ></textarea>
                        </div>

                        {/* Form Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={() => navigate('/role-permissions')}
                                className="px-4 py-3 border border-[#E9ECEF] rounded-sm hover:bg-slate-50 text-sm font-bold transition-all flex items-center justify-center gap-2 flex-1 "
                            >
                                <XCircle size={18} /> Discard Changes
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#064073] text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 flex-1 "
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update Registry' : 'Confirm Definition')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default RoleForm;