import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, Truck, User, Mail, Phone, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input'; // Apnar provide kora Input component

const SupplierForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const userRole = localStorage.getItem('user_role');
    const userDepotId = localStorage.getItem('depot_id');

    const [formData, setFormData] = useState({
        depot_id: '',
        company_name: '',
        agent_name: '',
        email: '',
        phone: '',
        address: ''
    });

    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchDepots = useCallback(async () => {
        if (userRole === 'super-admin') {
            try {
                const response = await axios.get('/api/depot-list');
                setDepots(response.data);
            } catch (error) {
                console.error("Depot fetch error:", error);
            }
        }
    }, [userRole]);

    const fetchSupplierData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/supplier-show/${id}`);
                setFormData(response.data);
            } catch (error) {
                Swal.fire({
                    title: 'Error!',
                    text: 'Could not load supplier data.',
                    icon: 'error',
                    customClass: { popup: 'swal-card', title: 'swal-title', confirmButton: 'btn btn-primary' }
                });
                navigate('/supplier-list');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepots();
        fetchSupplierData();

        if (!id && userRole !== 'super-admin' && userDepotId) {
            setFormData(prev => ({
                ...prev,
                depot_id: userDepotId
            }));
        }
    }, [fetchDepots, fetchSupplierData, id, userRole, userDepotId]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (userRole === 'super-admin' && !formData.depot_id) {
            return Swal.fire({
                title: 'Error!',
                text: 'Please select a depot.',
                icon: 'warning',
                customClass: { popup: 'swal-card' }
            });
        }

        const result = await Swal.fire({
            title: id ? 'Update Supplier?' : 'Save New Supplier?',
            text: "Please confirm the details are correct.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Save it!',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-confirm',
                cancelButton: 'btn btn-delete'
            }
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };
                if (userRole !== 'super-admin') {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/supplier-update/${id}`, dataToSubmit);
                    Swal.fire({ title: 'Updated!', text: 'Supplier record updated.', icon: 'success', customClass: { popup: 'swal-card' } });
                } else {
                    await axios.post('/api/supplier-store', dataToSubmit);
                    Swal.fire({ title: 'Saved!', text: 'Supplier registered.', icon: 'success', customClass: { popup: 'swal-card' } });
                }
                navigate('/supplier-list');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Something went wrong.';
                Swal.fire({ title: 'Error!', text: errorMsg, icon: 'error', customClass: { popup: 'swal-card' } });
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[var(--bg-main)] p-4 sm:p-6 animate-in fade-in duration-500">
            <div className="mx-auto space-y-4">

                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/supplier-list')}
                        className="text-[var(--primary)] font-bold flex items-center gap-1 hover:opacity-80 transition-all text-sm uppercase tracking-wider"
                    >
                        <ArrowLeft size={18} /> Back to suppliers
                    </button>
                    <h2 className="text-title uppercase tracking-tight">
                        {id ? 'Update Supplier Profile' : 'Register New Supplier'}
                    </h2>
                </div>

                {/* Main Section */}
                <div className="space-y-6">
                    <div className="pb-4 mb-2 border-b border-[var(--border)]">
                        <p className="text-table-head text-[var(--text-secondary)] uppercase tracking-widest text-xs">Partner Identification</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Responsive Grid: 1 column on mobile, 2 columns on md screen */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">

                            {/* Depot Selection - Full width in the grid */}
                            {userRole === 'super-admin' && (
                                <div className="col-span-1 md:col-span-2 ui-card-soft p-4 rounded-lg border-dashed border-2">
                                    <label className="text-label mb-2 flex items-center gap-2">
                                        <Building2 size={16} className="text-[var(--primary)]" /> ASSIGNED DEPOT *
                                    </label>
                                    <select
                                        name="depot_id"
                                        required
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        className="form-control font-semibold text-[var(--primary-dark)]"
                                    >
                                        <option value="">-- SELECT TARGET DEPOT --</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id}>{depot.name.toUpperCase()}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Company Name */}
                            <Input
                                label="COMPANY NAME"
                                name="company_name"
                                value={formData.company_name}
                                onChange={handleChange}
                                placeholder="Enter legal entity name"
                                icon={Truck}
                                required
                            />

                            {/* Agent Name */}
                            <Input
                                label="CONTACT AGENT NAME"
                                name="agent_name"
                                value={formData.agent_name}
                                onChange={handleChange}
                                placeholder="Full name of representative"
                                icon={User}
                                required
                            />

                            {/* Email */}
                            <Input
                                type="email"
                                label="EMAIL ADDRESS"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="primary@company.com"
                                icon={Mail}
                            />

                            {/* Phone */}
                            <Input
                                label="PHONE NUMBER"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="01XXXXXXXXX"
                                icon={Phone}
                            />

                            {/* Address Field - Full width in the grid */}
                            <div className="col-span-1 md:col-span-2 space-y-2">
                                <label className="text-label flex items-center gap-2 uppercase">
                                    <MapPin size={16} className="text-[var(--primary)]" /> Office Address
                                </label>
                                <textarea
                                    name="address"
                                    rows="3"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="form-control resize-none min-h-[100px]"
                                    placeholder="Plot number, street, city, and postal code"
                                ></textarea>
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-[var(--border)]">
                            <button
                                type="button"
                                onClick={() => navigate('/supplier-list')}
                                className="btn btn-delete border-red-500 border"
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3 shadow-lg hover:scale-[1.01] transition-transform disabled:opacity-50"
                            >
                                <Save size={18} />
                                {loading ? 'Processing...' : (id ? 'Update Supplier Record' : 'Save Supplier')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default SupplierForm;