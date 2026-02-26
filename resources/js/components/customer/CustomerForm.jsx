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
                Swal.fire({
                    title: 'Error!',
                    text: 'Could not load customer data.',
                    icon: 'error',
                    customClass: { popup: 'swal-card' }
                });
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
            return Swal.fire({
                title: 'Required!',
                text: 'Please select an assigned depot.',
                icon: 'warning',
                confirmButtonColor: 'var(--primary)'
            });
        }

        const result = await Swal.fire({
            title: id ? 'Update Registry?' : 'Confirm Registration?',
            text: "Verify all entity details before proceeding.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Confirm!',
            customClass: {
                popup: 'swal-card',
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
                    await axios.put(`/api/customer-update/${id}`, dataToSubmit);
                    Swal.fire('Updated!', 'Registry modified successfully.', 'success');
                } else {
                    await axios.post('/api/customer-store', dataToSubmit);
                    Swal.fire('Saved!', 'New customer enrollment completed.', 'success');
                }
                navigate('/customer-list');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Storage protocol failure.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[var(--bg-main)] min-h-full p-4 animate-in fade-in duration-500">
            <div className=" mx-auto space-y-6">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/customer-list')}
                        className="group text-body font-semibold text-[var(--primary)] flex items-center gap-2 hover:text-[var(--primary-dark)] transition-colors"
                    >
                        <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                        Back to Registry
                    </button>
                    <h2 className="text-title text-right uppercase tracking-tight">
                        {id ? 'Modify Customer Record' : 'New Customer Registration'}
                    </h2>
                </div>

                {/* Main Form Card */}
                <div className="">
                    <div className="flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border)]">
                        <div className="w-1 h-6 bg-[var(--primary)] rounded-full"></div>
                        <h3 className="text-subtitle uppercase tracking-wider">Primary Entity Details</h3>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">

                            {/* Depot Selection */}
                            {userRole === 'super-admin' && (
                                <div className="col-span-2 ui-card-soft p-4 rounded-lg border-dashed border-2">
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

                            {/* Input Fields using Typography Classes */}
                            <div className="space-y-1">
                                <label className="text-label flex items-center gap-2">
                                    <Building2 size={16} className="text-[var(--primary)]" /> ORGANIZATION NAME *
                                </label>
                                <input
                                    name="organization_name"
                                    value={formData.organization_name}
                                    onChange={handleChange}
                                    placeholder="Legal Business Name"
                                    className="form-control"
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-label flex items-center gap-2">
                                    <User size={16} className="text-[var(--primary)]" /> OWNER / REPRESENTATIVE *
                                </label>
                                <input
                                    name="owner_name"
                                    value={formData.owner_name}
                                    onChange={handleChange}
                                    placeholder="Full Name"
                                    className="form-control"
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-label flex items-center gap-2">
                                    <Mail size={16} className="text-[var(--primary)]" /> OFFICIAL EMAIL
                                </label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="contact@business.com"
                                    className="form-control"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-label flex items-center gap-2">
                                    <Phone size={16} className="text-[var(--primary)]" /> CONTACT NUMBER
                                </label>
                                <input
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="+880 1XXX-XXXXXX"
                                    className="form-control"
                                />
                            </div>
                        </div>

                        {/* Address Field */}
                        <div className="space-y-2 pt-4">
                            <label className="text-label flex items-center gap-2 uppercase">
                                <MapPin size={16} className="text-[var(--primary)]" /> Registered Office Address
                            </label>
                            <textarea
                                name="address"
                                rows="3"
                                value={formData.address}
                                onChange={handleChange}
                                className="form-control resize-none min-h-[100px]"
                                placeholder="Street, Area, City and Postal Code..."
                            ></textarea>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-[var(--border)]">
                            <button
                                type="button"
                                onClick={() => navigate('/customer-list')}
                                className="btn btn-edit flex-1 flex items-center justify-center gap-2 py-3"
                            >
                                <XCircle size={18} /> DISCARD CHANGES
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3 shadow-lg hover:scale-[1.02] transition-transform disabled:opacity-50"
                            >
                                <Save size={18} />
                                {loading ? 'PROCESSING...' : (id ? 'UPDATE REGISTRY' : 'FINALIZE REGISTRATION')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CustomerForm;