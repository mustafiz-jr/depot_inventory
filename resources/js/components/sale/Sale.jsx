import React, { useState, useEffect } from 'react';
import { UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';

const Sale = ({ onNext }) => {
    const navigate = useNavigate();

    const [customers, setCustomers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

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
            setIsLoading(true);
            try {

                const response = await fetch('/api/customer-list');
                const data = await response.json();


                const formattedOptions = data.map(c => ({
                    value: c.id,
                    label: `${c.organization_name} (${c.owner_name})`,
                    email: c.email,
                    phone: c.phone,
                    address: c.address,
                    balance: c.balance || 0,
                    depot_id: c.depot_id,
                    organization_name: c.organization_name
                }));

                setCustomers(formattedOptions);
            } catch (error) {
                console.error("Error fetching customers:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchCustomers();
    }, []);

    const handleProceed = () => {
        if (selectedOption) {
            const stateData = {
                customerId: selectedOption.value,
                customerName: selectedOption.organization_name,
                customerEmail: selectedOption.email,
                customerPhone: selectedOption.phone,
                customerAddress: selectedOption.address,
                customerBalance: selectedOption.balance,
                depotId: selectedOption.depot_id
            };


            if (onNext) onNext(stateData);


            navigate('/sale-create', { state: { customerId: selectedOption.value } });
        }
    };

    return (
        <div className="p-4">
            {/* Header */}
            <div className="border-b border-[var(--border)] pb-3 mb-4">
                <h1 className="text-title">Product Sale</h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                {/* Customer Select */}
                <div className="lg:col-span-2 form-group">
                    <label className="text-label flex items-center gap-2 mb-2">
                        <UserCircle size={16} strokeWidth={2.5} />
                        Search & Select Customer
                    </label>

                    <Select
                        options={customers}
                        value={selectedOption}
                        onChange={setSelectedOption}
                        isLoading={isLoading}
                        placeholder="Type Organization or Owner Name..."
                        isClearable
                        isSearchable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>

                {/* Button */}
                <div className="lg:col-span-2 mt-4">
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className="btn btn-primary disabled:opacity-50"
                    >
                        Go to Next Step
                    </button>
                </div>

            </div>
        </div>
    );
};

export default Sale;