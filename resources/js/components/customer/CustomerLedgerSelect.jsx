import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';
import Select from "react-select";

const CustomerLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [customers, setCustomers] = useState([]);
    const [isFetching, setIsFetching] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

    const [filter, setFilter] = useState({
        id: '',
        startDate: '',
        endDate: '',
    });

    const ref = useRef(null);


    const fetchCustomers = async (depotId = null) => {
        setIsFetching(true);
        try {
            const config = depotId ? { params: { depot_id: depotId } } : {};
            const res = await axios.get('/api/ledgerCustomer', config);

            if (Array.isArray(res.data)) {

                const options = res.data.map(cust => ({
                    value: cust.id,
                    label: `${cust.organization_name} (${cust.owner_name})`,
                }));
                setCustomers(options);
            }
        } catch (err) {
            console.error("Error fetching customers:", err);
            Swal.fire({
                icon: 'error',
                title: 'Load Failed',
                text: 'Failed to fetch customer data.',
                timer: 2000,
                showConfirmButton: false
            });
        } finally {
            setIsFetching(false);
        }
    };

    useEffect(() => {

        setSelectedOption(null);
        setFilter(prev => ({ ...prev, id: '' }));

        if (userRole === 'super-admin') {
            if (selectedDepot) {
                fetchCustomers(selectedDepot);
            } else {
                setCustomers([]);
            }
        } else {
            fetchCustomers();
        }
    }, [selectedDepot, userRole]);


    const handleSelectChange = (option) => {
        setSelectedOption(option);
        setFilter({ ...filter, id: option ? option.value : '' });
    };

    const viewLedger = () => {
        if (!filter.id || !filter.startDate || !filter.endDate) {
            Swal.fire({
                icon: 'warning',
                title: 'Incomplete Selection',
                text: 'Please select a customer and choose both start and end dates.',
                confirmButtonColor: '#07508f',
            });
            return;
        }

        let url = `/customer-ledger-show?customer_id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') {
            url += `&depot_id=${selectedDepot}`;
        }
        navigate(url);
    };

    return (
        <div ref={ref} className="bg-slate-50 border p-4 rounded-lg shadow-sm">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-black flex items-center gap-2 text-gray-700">
                    <Users size={18} className="text-blue-600" /> Customer Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="flex items-center justify-center gap-1 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-1.5 rounded-sm font-black text-sm transition-all"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative mb-3">
                <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Customer Search</label>

                <Select
                    options={customers}
                    value={selectedOption}
                    onChange={handleSelectChange}
                    isLoading={isFetching}
                    placeholder="Search Organization or Owner..."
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

            <div className="grid grid-cols-2 gap-4 mt-2">
                <Input
                    label="From Date"
                    className="bg-white border-gray-200"
                    type="date"
                    value={filter.startDate}
                    onChange={e => setFilter({ ...filter, startDate: e.target.value })}
                />
                <Input
                    label="End Date"
                    type="date"
                    className="bg-white border-gray-200"
                    value={filter.endDate}
                    onChange={e => setFilter({ ...filter, endDate: e.target.value })}
                />
            </div>
        </div>
    );
}

export default CustomerLedgerSelect;