import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, XCircle, Truck, User, Mail, Phone, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input';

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
                const response = await axios.get('/api/depots');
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
                Swal.fire('Error!', 'Could not load supplier data.', 'error');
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
            return Swal.fire('Error!', 'Please select a depot.', 'warning');
        }

        const result = await Swal.fire({
            title: id ? 'Update Supplier?' : 'Save New Supplier?',
            text: "Please confirm the details are correct.",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Save it!'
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
                    Swal.fire('Updated!', 'Supplier record has been updated.', 'success');
                } else {
                    await axios.post('/api/supplier-store', dataToSubmit);
                    Swal.fire('Saved!', 'New supplier registered successfully.', 'success');
                }
                navigate('/supplier-list');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Something went wrong while saving.';
                Swal.fire('Error!', errorMsg, 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button type="button" onClick={() => navigate('/supplier-list')} className="text-sm text-[#07508f] font-bold mb-6 flex items-center gap-1 hover:underline">
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to suppliers
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900 text-right">
                        {id ? 'Update supplier profile' : 'Register new supplier'}
                    </h2>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="p-3 border-b border-[#E9ECEF] bg-[#FBFBFB]">
                        <p className="text-xs  font-bold text-slate-500 ">Partner identification</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                            {/* Depot Selection only for Super Admin */}
                            {userRole === 'super-admin' && (
                                <div className="flex flex-col col-span-2 gap-1">
                                    <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                        <Building2 size={16} className="text-[#07508f]" /> Assigned depot
                                    </label>
                                    <select
                                        name="depot_id"
                                        required
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none transition-all text-sm bg-[#F8F9FA] focus:border-[#07508f] focus:bg-white appearance-none"
                                    >
                                        <option value="">Select Supplier Depot</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id}>{depot.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <Input label={<span><Truck size={16} className="inline mr-1 text-[#07508f]" /> Company name</span>} name="company_name" value={formData.company_name} onChange={handleChange} placeholder="Enter legal entity name" required />
                            <Input label={<span><User size={16} className="inline mr-1 text-[#07508f]" /> Contact agent name</span>} name="agent_name" value={formData.agent_name} onChange={handleChange} placeholder="Full name of representative" required />
                            <Input label={<span><Mail size={16} className="inline mr-1 text-[#07508f]" /> Email address</span>} name="email" type="email" value={formData.email} onChange={handleChange} placeholder="primary@company.com" />
                            <Input label={<span><Phone size={16} className="inline mr-1 text-[#07508f]" /> Phone number</span>} name="phone" value={formData.phone} onChange={handleChange} placeholder="01XXXXXXXXX" />
                        </div>

                        <div className="space-y-2 mt-4">
                            <label className="text-sm font-black text-slate-500 mb-2 flex items-center gap-2">
                                <MapPin size={16} className="text-[#07508f]" /> Office address
                            </label>
                            <textarea name="address" rows="3" value={formData.address} onChange={handleChange} className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none resize-none focus:border-[#07508f] focus:bg-white transition-all text-sm" placeholder="Plot number, street, city, and postal code"></textarea>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-[#E9ECEF]">
                            <button type="button" onClick={() => navigate('/supplier-list')} className="px-4 py-3 border border-[#E9ECEF] rounded-sm hover:bg-slate-50 text-sm transition-all flex items-center justify-center gap-2 flex-1">
                                <XCircle size={18} /> Discard entries
                            </button>
                            <button type="submit" disabled={loading} className="px-4 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#064073] text-sm transition-all shadow-sm flex items-center justify-center gap-2 flex-1">
                                <Save size={18} /> {loading ? 'Processing...' : (id ? 'Update supplier records' : 'Save supplier profile')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default SupplierForm;