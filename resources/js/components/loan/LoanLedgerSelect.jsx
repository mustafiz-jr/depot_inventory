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
                confirmButtonColor: 'var(--primary)',
            });
            return;
        }

        let url = `/ledger?type=loan&id=${filter.id}?start_date=${filter.startDate}&end_date=${filter.endDate}`;
        navigate(url);
    };

    return (
        <div ref={ref} className="ui-card p-4 rounded-lg h-full">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle flex items-center gap-2">
                    <Landmark size={18} className="text-[var(--primary)]" /> Loan Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="btn btn-primary"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative mb-3">
                <label className="text-label uppercase block mb-1">Search Loan / Lender</label>

                <Select
                    options={loans}
                    value={selectedLoan}
                    onChange={handleLoanChange}
                    isLoading={isFetching}
                    placeholder="Search by name or reference..."
                    isClearable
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

export default LoanLedgerSelect;