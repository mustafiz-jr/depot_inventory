import React, { useState, useEffect } from 'react';
import { UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';

const Purchase = ({ onNext }) => {
    const navigate = useNavigate();

    const [suppliers, setSuppliers] = useState([]);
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
        const fetchSuppliers = async () => {
            setIsLoading(true);
            try {
                const response = await fetch('/api/supplier-list');
                const data = await response.json();

                const formattedOptions = data.map(s => ({
                    value: s.id,
                    label: `${s.company_name} (${s.agent_name})`,
                    email: s.email,
                    phone: s.phone,
                    address: s.address,
                    balance: s.balance || 0,
                    depot_id: s.depot_id,
                    company_name: s.company_name
                }));

                setSuppliers(formattedOptions);
            } catch (error) {
                console.error("Error fetching suppliers:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, []);

    const handleProceed = () => {
        if (selectedOption) {
            const stateData = {
                supplierId: selectedOption.value,
                supplierName: selectedOption.company_name,
                supplierEmail: selectedOption.email,
                supplierPhone: selectedOption.phone,
                supplierAddress: selectedOption.address,
                supplierBalance: selectedOption.balance,
                depotId: selectedOption.depot_id
            };

            if (onNext) onNext(stateData);

            navigate('/purchase-create', { state: { supplierId: selectedOption.value } });
        }
    };

    return (
        <div className="p-4">
            {/* Header */}
            <div className="border-b border-[var(--border)] pb-3 mb-4">
                <h1 className="text-title">Product Purchase</h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                {/* Supplier Select */}
                <div className="lg:col-span-2 form-group">
                    <label className="text-label flex items-center gap-2 mb-2">
                        <UserCircle size={16} strokeWidth={2.5} />
                        Search & Select Supplier
                    </label>

                    <Select
                        options={suppliers}
                        value={selectedOption}
                        onChange={setSelectedOption}
                        isLoading={isLoading}
                        placeholder="Type Company Name or Agent Name..."
                        isClearable
                        isSearchable
                        styles={customSelectStyles}
                        className="text-body"
                       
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

export default Purchase;
