import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Landmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';
import Select from "react-select";

const LoanLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [loans, setLoans] = useState([]);
    const [isFetching, setIsFetching] = useState(false);
    const [selectedLoan, setSelectedLoan] = useState(null);

    const [filter, setFilter] = useState({
        id: '',
        startDate: '',
        endDate: '',
    });

    const ref = useRef(null);

    const fetchLoans = async () => {
        setIsFetching(true);
        try {
            const res = await axios.get('/api/loan-list');
            if (Array.isArray(res.data)) {
                let data = res.data;
                if (userRole === 'super-admin' && selectedDepot) {
                    data = data.filter(loan => loan.depot_id === parseInt(selectedDepot));
                }


                const options = data.map(loan => ({
                    value: loan.id,
                    label: `${loan.lender_name} - Ref: ${loan.loan_reference_no}`,
                    ...loan
                }));
                setLoans(options);
            }
        } catch (err) {
            console.error("Error fetching loans:", err);
            setLoans([]);
        } finally {
            setIsFetching(false);
        }
    };

    useEffect(() => {
        fetchLoans();
    }, [selectedDepot, userRole]);

    const handleLoanChange = (option) => {
        setSelectedLoan(option);
        setFilter({ ...filter, id: option ? option.value : '' });
    };

    const viewLedger = () => {
        if (!filter.id || !filter.startDate || !filter.endDate) {
            Swal.fire({
                icon: 'warning',
                title: 'Missing Information',
                text: 'Please select a loan and choose both start and end dates.',
                confirmButtonColor: '#07508f',
            });
            return;
        }

        let url = `/loan-ledger/${filter.id}?start_date=${filter.startDate}&end_date=${filter.endDate}`;
        navigate(url);
    };

    return (
        <div ref={ref} className="bg-slate-50 border p-4 rounded-lg h-full shadow-sm">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-black flex items-center gap-2 text-gray-700">
                    <Landmark size={18} className="text-blue-600" /> Loan Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="flex items-center justify-center gap-1 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-1.5 rounded-sm font-black text-sm transition-all"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative mb-3">
                <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Search Loan / Lender</label>

                <Select
                    options={loans}
                    value={selectedLoan}
                    onChange={handleLoanChange}
                    isLoading={isFetching}
                    placeholder="Search by name or reference..."
                    isClearable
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
                    type="date"
                    className="bg-white border-gray-200"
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
};

export default LoanLedgerSelect;