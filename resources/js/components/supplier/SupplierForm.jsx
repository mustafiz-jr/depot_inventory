import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, Truck, User, Mail, Phone, MapPin, Building2 } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useNavigate, useParams } from 'react-router-dom';
import Input from '../form/Input';
import Select from 'react-select';

const SupplierForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const [formData, setFormData] = useState({
        depot_id: '',
        company_name: '',
        agent_name: '',
        email: '',
        phone: '',
        address: ''
    });

    const [depotOptions, setDepotOptions] = useState([]);
    const [loading, setLoading] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    const fetchDepots = useCallback(async () => {
        if (isSuperAdmin) {
            try {
                const response = await axios.get('/api/depot-list');
                const options = (response.data || []).map(d => ({
                    value: String(d.id),
                    label: d.name.toUpperCase()
                }));
                setDepotOptions(options);
            } catch (error) {
                console.error("Depot fetch error:", error);
            }
        }
    }, [isSuperAdmin]);

    const fetchSupplierData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/supplier-show/${id}`);
                const supplierData = response.data;

                setFormData({
                    depot_id: String(supplierData.depot_id || ''),
                    company_name: supplierData.company_name || '',
                    agent_name: supplierData.agent_name || '',
                    email: supplierData.email || '',
                    phone: supplierData.phone || '',
                    address: supplierData.address || ''
                });
            } catch (error) {
                SweetAlert.error('Error!', 'Could not load supplier data.');
                navigate('/supplier-list');
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepots();
        fetchSupplierData();

        if (!id && !isSuperAdmin && userDepotId) {
            setFormData(prev => ({
                ...prev,
                depot_id: String(userDepotId)
            }));
        }
    }, [fetchDepots, fetchSupplierData, id, isSuperAdmin, userDepotId]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };


    const handleSelectChange = (selectedOption) => {
        setFormData({
            ...formData,
            depot_id: selectedOption ? selectedOption.value : ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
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
                if (!isSuperAdmin) {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/supplier-update/${id}`, dataToSubmit);
                    // Replaced success alert with toast
                    SweetAlert.toast('Supplier record updated successfully.', 'success');
                } else {
                    await axios.post('/api/supplier-store', dataToSubmit);
                    // Replaced success alert with toast
                    SweetAlert.toast('Supplier registered successfully.', 'success');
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

                <div className="space-y-2">
                    <form onSubmit={handleSubmit} className="space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">

                            {/* Depot Selection with react-select */}
                            {isSuperAdmin && (
                                <div className="col-span-1 md:col-span-2 ">
                                    <label className="form-label mb-2 flex items-center gap-2">
                                        <Building2 size={16} /> Assinged Depot *
                                    </label>
                                    <Select
                                        options={depotOptions}
                                        value={depotOptions.find(opt => opt.value === formData.depot_id)}
                                        onChange={handleSelectChange}
                                        styles={customSelectStyles}
                                        placeholder="-- Search & Select Depot --"
                                        isSearchable={true}
                                        isClearable={true}

                                    />
                                </div>
                            )}

                            <Input
                                label="Company Name"
                                name="company_name"
                                value={formData.company_name}
                                onChange={handleChange}
                                placeholder="Enter legal entity name"
                                icon={Truck}
                                required
                            />

                            <Input
                                label="Contact Person Name"
                                name="agent_name"
                                value={formData.agent_name}
                                onChange={handleChange}
                                placeholder="Full name of representative"
                                icon={User}
                                required
                            />

                            <Input
                                type="email"
                                label="Email Address"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="primary@company.com"
                                icon={Mail}
                            />

                            <Input
                                label="Phone Number"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="01XXXXXXXXX"
                                icon={Phone}
                            />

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