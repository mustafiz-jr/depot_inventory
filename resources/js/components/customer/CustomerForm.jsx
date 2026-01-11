import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, XCircle, Building2, User, Mail, Phone, MapPin } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input';

const CustomerForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const userRole = localStorage.getItem('user_role');
    const userDepotId = localStorage.getItem('depot_id');

    const [formData, setFormData] = useState({
        depot_id: '',
        organization_name: '',
        owner_name: '',
        email: '',
        phone: '',
        address: ''
    });

    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchDepots = useCallback(async () => {
        if (userRole === 'super-admin') {
            try {
                const response = await axios.get('/api/depots');
                setDepots(response.data);
            } catch (error) {
                console.error("Depot fetch error:", error);
            }
        }
    }, [userRole]);

    const fetchCustomerData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/customer-show/${id}`);

                const customerData = response.data.data;

                setFormData({
                    depot_id: customerData.depot_id || '',
                    organization_name: customerData.organization_name || '',
                    owner_name: customerData.owner_name || '',
                    email: customerData.email || '',
                    phone: customerData.phone || '',
                    address: customerData.address || ''
                });
            } catch (error) {
                Swal.fire('Error!', 'Could not load customer data.', 'error');
                navigate('/customer-list');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepots();
        fetchCustomerData();

        if (!id && userRole !== 'super-admin' && userDepotId) {
            setFormData(prev => ({
                ...prev,
                depot_id: userDepotId
            }));
        }
    }, [fetchDepots, fetchCustomerData, id, userRole, userDepotId]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (userRole === 'super-admin' && !formData.depot_id) {
            return Swal.fire('Error!', 'Please select a depot.', 'warning');
        }

        const result = await Swal.fire({
            title: id ? 'Update Customer Record?' : 'Confirm Registration?',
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

                if (userRole !== 'super-admin') {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/customer-update/${id}`, dataToSubmit);
                    Swal.fire('Updated!', 'Customer registry modified successfully.', 'success');
                } else {
                    await axios.post('/api/customer-store', dataToSubmit);
                    Swal.fire('Saved!', 'New customer enrollment completed.', 'success');
                }
                navigate('/customer-list');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Protocol failure during data storage.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-4 max-w-6xl">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/customer-list')}
                        className="flex items-center gap-2 hover:text-[#07508f] text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to customers
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900 text-right ">
                        {id ? 'Modify Customer Registry' : 'New Customer Registry'}
                    </h2>
                </div>

                {/* Main Card */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs  font-bold text-slate-500 ">Primary Entity details</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Depot Selection - Super Admin Only */}
                            {userRole === 'super-admin' && (
                                <div className="flex flex-col col-span-2 gap-1 border-b pb-4">
                                    <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                        <Building2 size={16} className="text-[#07508f]" /> Assigned Depot *
                                    </label>
                                    <select
                                        name="depot_id"
                                        required
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none transition-all text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white appearance-none cursor-pointer"
                                    >
                                        <option value="">Select Customer Depot</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id}>{depot.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Organization Name */}
                            <Input
                                label={<span><Building2 size={16} className="inline mr-1 text-[#07508f]" /> Organization Name *</span>}
                                name="organization_name"
                                value={formData.organization_name}
                                onChange={handleChange}
                                placeholder="Legal Entity Name"
                                required
                            />

                            {/* Owner/Lead Stakeholder */}
                            <Input
                                label={<span><User size={16} className="inline mr-1 text-[#07508f]" />Owner Name *</span>}
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                placeholder="Owner / Representative Name"
                                required
                            />

                            {/* Email Address */}
                            <Input
                                label={<span><Mail size={16} className="inline mr-1 text-[#07508f]" /> Official Email</span>}
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="billing@company.com"
                            />

                            {/* Phone Number */}
                            <Input
                                label={<span><Phone size={16} className="inline mr-1 text-[#07508f]" /> Contact Phone</span>}
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="+880 1XXX-XXXXXX"
                            />
                        </div>

                        {/* Registered Office Address */}
                        <div className="space-y-2 mt-4">
                            <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2 ">
                                <MapPin size={16} className="text-[#07508f]" /> Organization Address
                            </label>
                            <textarea
                                name="address"
                                rows="3"
                                value={formData.address}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm"
                                placeholder="Street, Area, City and Postal Code"
                            ></textarea>
                        </div>

                        {/* Form Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button
                                type="button"
                                onClick={() => navigate('/customer-list')}
                                className="px-4 py-3 border border-[#E9ECEF] rounded-sm hover:bg-slate-50 text-sm font-bold transition-all flex items-center justify-center gap-2 flex-1 "
                            >
                                <XCircle size={18} /> Discard Protocol
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#064073] text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 flex-1 "
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update Registry' : 'Confirm Registration')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CustomerForm;