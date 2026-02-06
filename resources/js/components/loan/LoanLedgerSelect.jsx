import React, { useState, useEffect, useRef } from "react";
import axios from 'axios';
import { Search, Landmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Input from "../form/Input";
import Swal from 'sweetalert2';

const LoanLedgerSelect = ({ selectedDepot }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [loans, setLoans] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [dropdown, setDropdown] = useState(false);
    const [filter, setFilter] = useState({ id: '', startDate: '', endDate: '' });

    const ref = useRef(null);

    const fetchLoans = async () => {
        try {
            const res = await axios.get('/api/loan-list');
            if (Array.isArray(res.data)) {
                setLoans(res.data);
            } else {
                setLoans([]);
            }
        } catch (err) {
            console.error("Error fetching loans:", err);
            setLoans([]);
            Swal.fire({
                icon: 'error',
                title: 'Fetch Error',
                text: 'Could not load loan list.',
                timer: 2000,
                showConfirmButton: false
            });
        }
    };

    useEffect(() => {
        fetchLoans();
    }, []);

    useEffect(() => {
        const handler = e => {
            if (ref.current && !ref.current.contains(e.target)) setDropdown(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const highlightText = (text, query) => {
        if (!query) return text;
        const parts = text.split(new RegExp(`(${query})`, 'gi'));
        return parts.map((part, index) =>
            part.toLowerCase() === query.toLowerCase()
                ? <u key={index} className="font-bold text-blue-600 no-underline">{part}</u>
                : part
        );
    };

    const filteredLoans = loans.filter(loan => {
        const matchesDepot = (userRole === 'super-admin' && selectedDepot)
            ? loan.depot_id === parseInt(selectedDepot)
            : (userRole !== 'super-admin');

        const matchesSearch = loan.lender_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            loan.loan_reference_no?.toLowerCase().includes(searchTerm.toLowerCase());

        return matchesDepot && matchesSearch;
    });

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
        <div ref={ref} className="bg-slate-50 border p-4 rounded-lg h-full">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-black flex items-center gap-2 text-gray-700">
                    <Landmark size={18} className="text-blue-600" /> Loan Ledger
                </h2>
                <button
                    onClick={viewLedger}
                    className="bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm"
                >
                    View Ledger
                </button>
            </div>

            <div className="relative">
                <label className="text-xs font-bold text-gray-500 block mb-1">Search Loan / Lender</label>
                <div className="relative">
                    <input
                        disabled={userRole === 'super-admin' && !selectedDepot}
                        placeholder={userRole === 'super-admin' && !selectedDepot ? '⚠️ Select depot first' : 'Search by Lender or Ref No...'}
                        className={`border p-3 w-full text-sm rounded outline-none focus:border-blue-500 transition-all ${userRole === 'super-admin' && !selectedDepot ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`}
                        value={searchTerm}
                        onFocus={() => setDropdown(true)}
                        onClick={() => setDropdown(true)}
                        onChange={e => { setSearchTerm(e.target.value); setDropdown(true); }}
                    />
                    <Search className="absolute right-3 top-3 text-gray-400" size={18} />
                </div>

                {dropdown && (
                    <div className="absolute z-10 w-full bg-white border border-t-0 max-h-60 overflow-y-auto rounded-b-md shadow-lg">
                        {filteredLoans.length > 0 ? (
                            filteredLoans.map(loan => (
                                <div
                                    key={loan.id}
                                    onClick={() => {
                                        setSearchTerm(`${loan.lender_name} (${loan.loan_reference_no})`);
                                        setFilter({ ...filter, id: loan.id });
                                        setDropdown(false);
                                    }}
                                    className="p-3 text-sm hover:bg-blue-50 cursor-pointer border-b last:border-0"
                                >
                                    <div className="font-semibold text-gray-800">
                                        {highlightText(loan.lender_name, searchTerm)}
                                    </div>
                                    <div className="text-xs text-gray-500 flex justify-between">
                                        <span>Ref: {highlightText(loan.loan_reference_no, searchTerm)}</span>
                                        <span className="font-bold text-blue-700">Due: {parseFloat(loan.current_balance_due).toLocaleString()} TK</span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="p-4 text-center text-xs text-gray-500">
                                {userRole === 'super-admin' && !selectedDepot ? 'Please select a depot first' : 'No loans found'}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-4 mt-6">
                <Input
                    label="From Date"
                    type="date"
                    value={filter.startDate}
                    onChange={e => setFilter({ ...filter, startDate: e.target.value })}
                />
                <Input
                    label="End Date"
                    type="date"
                    value={filter.endDate}
                    onChange={e => setFilter({ ...filter, endDate: e.target.value })}
                />
            </div>
        </div>
    );
};

export default LoanLedgerSelect;