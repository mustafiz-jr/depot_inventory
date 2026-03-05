import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';
import Select from "react-select";

const SupplierLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [suppliers, setSuppliers] = useState([]);
    const [isFetching, setIsFetching] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);

    const [filter, setFilter] = useState({
        id: '',
        startDate: '',
        endDate: '',
    });

    const ref = useRef(null);

    const fetchSuppliers = async (depotId = null) => {
        setIsFetching(true);
        try {
            const res = await axios.get('/api/ledgerSupplier', {
                params: { depot_id: depotId }
            });

            if (Array.isArray(res.data)) {
                const formattedOptions = res.data.map(sup => ({
                    value: sup.id,
                    label: `${sup.company_name} (${sup.agent_name})`,
                }));
                setSuppliers(formattedOptions);
            } else {
                setSuppliers([]);
            }
        } catch (err) {
            console.error("Error fetching suppliers:", err);
            setSuppliers([]);
        } finally {
            setIsFetching(false);
        }
    };

    useEffect(() => {
        setSelectedOption(null);
        setFilter(prev => ({ ...prev, id: '' }));

        if (userRole === 'super-admin') {
            if (selectedDepot) {
                fetchSuppliers(selectedDepot);
            } else {
                setSuppliers([]);
            }
        } else {
            fetchSuppliers();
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
                title: 'Missing Information',
                text: 'Please select a supplier and choose both start and end dates.',
                confirmButtonColor: 'var(--primary)',
            });
            return;
        }

        let url = `ledger?type=supplier&id=${filter.id}&start_date=${filter.startDate}&end_date=${filter.endDate}`;
        if (userRole === 'super-admin') url += `&depot_id=${selectedDepot}`;
        navigate(url);
    };

    return (
        <div ref={ref} className="ui-card p-4 rounded-lg">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle flex items-center gap-2">
                    <Truck size={18} className="text-[var(--primary)]" /> Supplier Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="btn btn-primary"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative mb-3">
                <label className="text-label uppercase block mb-1">Supplier Search</label>

                <Select
                    options={suppliers}
                    value={selectedOption}
                    onChange={handleSelectChange}
                    isLoading={isFetching}
                    placeholder="Search Company or Agent..."
                    isClearable
                    isSearchable
                    className="text-body"
                    theme={(theme) => ({
                        ...theme,
                        borderRadius: 6,
                        colors: {
                            ...theme.colors,
                            primary: 'var(--primary)',
                        },
                    })}
                    styles={{
                        control: (base) => ({
                            ...base,
                            borderColor: 'var(--border)',
                            fontSize: '0.85rem',
                            boxShadow: 'none',
                            '&:hover': {
                                borderColor: 'var(--primary-light)'
                            }
                        }),
                    }}
                />
            </div>

            <div className="grid grid-cols-2 gap-4 mt-2">
                <div>
                    <label className="text-label block mb-1">From Date</label>
                    <input
                        className="form-control"
                        type="date"
                        value={filter.startDate}
                        onChange={e => setFilter({ ...filter, startDate: e.target.value })}
                    />
                </div>
                <div>
                    <label className="text-label block mb-1">End Date</label>
                    <input
                        className="form-control"
                        type="date"
                        value={filter.endDate}
                        onChange={e => setFilter({ ...filter, endDate: e.target.value })}
                    />
                </div>
            </div>
        </div>
    );
};

export default SupplierLedgerSelect;