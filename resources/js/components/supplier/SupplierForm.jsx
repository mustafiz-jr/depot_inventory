import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, Truck, User, Mail, Phone, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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
                SweetAlert.error('Error!', 'Could not load supplier data.');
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
            SweetAlert.error('Attention!', 'Please select an assigned depot.');
            return;
        }


        const result = await SweetAlert.confirm(
            id ? 'Update Supplier?' : 'Save New Supplier?',
            "Please confirm the details are correct."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };
                if (userRole !== 'super-admin') {
                    dataToSubmit.depot_id = userDepotId;
                }


                if (id) {
                    await axios.put(`/api/supplier-update/${id}`, dataToSubmit);
                    SweetAlert.success('Updated!', 'Supplier record updated successfully.');
                } else {
                    await axios.post('/api/supplier-store', dataToSubmit);
                    SweetAlert.success('Saved!', 'Supplier registered successfully.');
                }
                navigate('/supplier-list');
            } catch (error) {

                const errorMsg = error.response?.data?.message || 'Something went wrong.';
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
                        onClick={() => navigate('/supplier-list')}
                        className="back-btn"
                    >
                        <ArrowLeft size={18} /> Back to suppliers
                    </button>
                    <h2 className="page-title">
                        {id ? 'Update Supplier Profile' : 'Register New Supplier'}
                    </h2>
                </div>

                {/* Main Section */}
                <div className="space-y-2">

                    <form onSubmit={handleSubmit} className="space-y-2">
                        {/* Responsive Grid: 1 column on mobile, 2 columns on md screen */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">

                            {/* Depot Selection - Full width in the grid */}
                            {userRole === 'super-admin' && (
                                <div className="col-span-1 md:col-span-2 border rounded p-3">
                                    <label className="text-label mb-2 flex items-center gap-2">
                                        <Building2 size={16} /> ASSIGNED DEPOT *
                                    </label>
                                    <select
                                        name="depot_id"
                                        required
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        className="form-control font-semibold "
                                    >
                                        <option value="">-- SELECT TARGET DEPOT --</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id}>
                                                {depot.name}
                                            </option>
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
                            <div className="form-group col-span-1 md:col-span-2">
                                <label className="text-label flex items-center gap-2 ">
                                    <MapPin size={16} /> Office Address
                                </label>
                                <textarea
                                    name="address"
                                    rows="3"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="form-control"
                                    placeholder="Plot number, street, city, and postal code"
                                ></textarea>
                            </div>
                        </div>

                        {/* Form Actions */}
                        <div className="flex gap-3">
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
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3"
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