// resources/js/components/SalesReturn.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import axios from 'axios';
import Select from 'react-select';
import SweetAlert from '../form/SweetAlert';

const SalesReturn = () => {
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
    const navigate = useNavigate();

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

    useEffect(() => {
        const fetchCustomers = async () => {
            setIsLoadingCustomers(true);
            try {
                const response = await axios.get('/api/customer-list');
                const customerData = response.data.data || response.data;
                const formattedOptions = customerData.map(c => ({
                    value: c.id,
                    label: `${c.organization_name} (${c.owner_name})`,
                    ...c,
                }));
                setCustomers(formattedOptions);
            } catch (error) {
                SweetAlert.error('Error', 'Failed to load customers');
            } finally {
                setIsLoadingCustomers(false);
            }
        };
        fetchCustomers();
    }, []);

    const handleProceed = async () => {
        if (!selectedCustomer) {
            return SweetAlert.error('Error', 'Please select a customer');
        }

        const result = await SweetAlert.confirm(
            'Proceed with Sales Return?',
            `You are about to create a sales return for ${selectedCustomer.label}. Do you want to continue?`
        );
        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            const res = await axios.get('/sales-return-create', {
                params: { customer_id: selectedCustomer.value }
            });
            const data = res.data.data;
            if (data.products.length === 0) {
                SweetAlert.warning('No Returnable Items', 'This customer has no products available for return.');
                setLoading(false);
                return;
            }
            navigate('/sales-return-create', {
                state: {
                    customer: selectedCustomer,
                    products: data.products,
                    return_invoice_no: data.return_invoice_no,
                    users: data.users,
                }
            });
        } catch (err) {
            SweetAlert.error('Error', err.response?.data?.message || 'Failed to load products');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4">
            <div className="grid grid-cols-1 gap-6">
                <h2 className="text-title">Sales Return</h2>
                <div className="border p-5 rounded border-[#d1dbe5]">
                    <div className="flex items-center gap-2 mb-6 border-l-4 border-[#567C8D] pl-3">
                        <Users className="text-[#567C8D]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">Select Customer</h2>
                    </div>
                    <div>
                        <label className="form-label">Customer</label>
                        <Select
                            options={customers}
                            value={selectedCustomer}
                            onChange={setSelectedCustomer}
                            isLoading={isLoadingCustomers}
                            placeholder="Type Organization or Owner Name..."
                            isClearable
                            isSearchable
                            className="text-body"
                            styles={customSelectStyles}
                        />
                    </div>
                    <button
                        onClick={handleProceed}
                        disabled={loading || !selectedCustomer}
                        className="btn-primary btn mt-4"
                    >
                        {loading ? 'Loading...' : 'Show Returnable Products'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SalesReturn;