import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Landmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";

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

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "var(--neu-inset-sm)",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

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
                    label: `${loan.lender_name} || ${loan.lender_phone} || ${loan.lender_type?.toUpperCase().replace(/_/g, ' ')}`,
                    ...loan
                }));
                setLoans(options);
            }
        } catch (err) {
            console.error("Error fetching loans:", err);
            SweetAlert.error('Error', 'Failed to fetch loan data.');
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
            SweetAlert.error('Missing Information', 'Please select a loan and choose both start and end dates.');
            return;
        }
        const params = new URLSearchParams({
            type: 'loan',
            id: filter.id,
            start_date: filter.startDate,
            end_date: filter.endDate,
        });
        if (userRole === 'super-admin' && selectedDepot) {
            params.append('depot_id', selectedDepot);
        }
        if (userRole === 'super-admin') {
            navigate(`/ledger?${params.toString()}`);
        } else {
            window.open(`/api/ledger-print?${params.toString()}`, '_blank');
        }
    };

    return (
        <div ref={ref} className="ui-card p-6 rounded border border-[var(--border)]">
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
                <label className="text-label block mb-1">Search Loan / Lender</label>
                <Select
                    options={loans}
                    value={selectedLoan}
                    onChange={handleLoanChange}
                    isLoading={isFetching}
                    placeholder="Search by name or reference..."
                    isClearable
                    className="text-body"
                    styles={customSelectStyles}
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