import React, { useState, useEffect } from 'react';
import { UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';

const SupplierSelect = ({ onNext }) => {
    const navigate = useNavigate();

    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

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
        <div className="p-4 bg-white rounded-md">
            <div className='flex items-center gap-2 border-b pb-3'>
                <h1 className='text-[#07508f] text-xl font-black'>Product Purchase</h1>
            </div>

            <div className="grid grid-cols-1 mt-6 lg:grid-cols-2 gap-4">
                <div className="w-full space-y-1 lg:col-span-2 relative">
                    <label className="text-sm font-black text-slate-500 flex items-center gap-2 mb-2">
                        <UserCircle size={14} strokeWidth={3} className="text-[#07508f]" />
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
                        className="text-sm font-medium"
                        theme={(theme) => ({
                            ...theme,
                            colors: {
                                ...theme.colors,
                                primary: '#07508f',
                            },
                        })}
                    />
                </div>

                <div className="lg:col-span-2 mt-4">
                    <button
                        type="button"
                        onClick={handleProceed}
                        disabled={!selectedOption}
                        className='bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm disabled:bg-slate-300 '
                    >
                        Go to Next Step
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SupplierSelect;