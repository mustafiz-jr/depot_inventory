import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    Save, X, DollarSign, Calendar, FileText, User, Search,
    ArrowLeft, CheckCircle2, AlertCircle, Building2, Hash, CreditCard, Landmark
} from 'lucide-react';
import Input from '../form/Input';

const LoanPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const dropdownRef = useRef(null);
    const userRole = localStorage.getItem('user_role');
    const [loans, setLoans] = useState([]);
    const [filteredLoans, setFilteredLoans] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loanBalance, setLoanBalance] = useState(0);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');
    const [formData, setFormData] = useState({
        loan_id: '',
        depot_id: '',
        loan_reference_no: '',
        amount: '0',
        principal_paid: '0',
        interest_paid: '0',
        paid_at: new Date().toISOString().split('T')[0],
        payment_method: '',
        note: ''
    });

    // Helper to get authorization headers
    const getAuthConfig = () => {
        const token = localStorage.getItem('token');
        return {
            headers: { Authorization: `Bearer ${token}` }
        };
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (userRole === 'super-admin') {
            const fetchDepots = async () => {
                try {
                    const res = await axios.get('/api/depots', getAuthConfig());
                    setDepots(res.data);
                } catch (error) {
                    console.error("Error fetching depots:", error);
                }
            };
            fetchDepots();
        }
    }, [userRole]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const loanRes = await axios.get('/api/loan-list', config);
                setLoans(loanRes.data);
                setFilteredLoans(loanRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/loan-payment-details/${id}`, config);
                    const data = editRes.data;

                    setFormData({
                        loan_id: data.loan_id,
                        depot_id: data.depot_id,
                        loan_reference_no: data.loan?.loan_reference_no || '',
                        amount: data.amount,
                        principal_paid: data.principal_paid,
                        interest_paid: data.interest_paid,
                        paid_at: data.paid_at,
                        payment_method: data.payment_method,
                        note: data.note || ''
                    });
                    setSearchTerm(data.loan?.lender_name || loan_reference_no);

                    const balanceRes = await axios.get(`/api/loan-current-balance/${data.loan_id}`, config);
                    setLoanBalance(parseFloat(balanceRes.data.balance || 0));
                }
            } catch (error) {
                console.error("Fetch Error:", error);
                if (error.response?.status === 401) {
                    navigate('/login');
                } else {
                    Swal.fire('Error', 'Failed to load data', 'error');
                }
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode, navigate]);

    useEffect(() => {
        const principal = parseFloat(formData.principal_paid || 0);
        const interest = parseFloat(formData.interest_paid || 0);
        setFormData(prev => ({ ...prev, amount: (principal + interest).toString() }));
    }, [formData.principal_paid, formData.interest_paid]);

    const handleSearch = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        setShowDropdown(true);

        const filtered = loans.filter(loan => {
            const matchesDepot = (userRole === 'super-admin' && selectedDepot)
                ? loan.depot_id === parseInt(selectedDepot)
                : true;

            const matchesSearch = loan.loan_reference_no?.toLowerCase().includes(value.toLowerCase()) ||
                loan.lender_name?.toLowerCase().includes(value.toLowerCase());

            return matchesDepot && matchesSearch;
        });

        setFilteredLoans(filtered);
    };

    useEffect(() => {
        if (userRole === 'super-admin') {
            const filtered = loans.filter(loan =>
                selectedDepot ? loan.depot_id === parseInt(selectedDepot) : true
            );
            setFilteredLoans(filtered);
        }
    }, [selectedDepot, loans, userRole]);

    const selectLoan = async (loan) => {
        setFormData(prev => ({
            ...prev,
            loan_id: loan.id,
            loan_reference_no: loan.loan_reference_no,
            depot_id: loan.depot_id,
            current_balance_due: loan.current_balance_due
        }));
        setSearchTerm(`${loan.lender_name} | ${parseFloat(loan.current_balance_due).toLocaleString()} TK`);
        setShowDropdown(false);

        try {
            const res = await axios.get(`/api/loan-current-balance/${loan.id}`, getAuthConfig());
            setLoanBalance(parseFloat(res.data.balance || 0));
        } catch (error) {
            setLoanBalance(0);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (['principal_paid', 'interest_paid'].includes(name)) {
            const cleanValue = value.replace(/[^0-9.]/g, '');
            setFormData(prev => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.loan_id) return Swal.fire('Warning', 'Select a loan', 'warning');

        const isConfirm = await Swal.fire({
            title: 'Confirm Payment',
            text: `Post ${parseFloat(formData.amount).toLocaleString()} TK?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f'
        });

        if (!isConfirm.isConfirmed) return;

        setIsSubmitting(true);
        try {
            const config = getAuthConfig();
            const url = isEditMode ? `/api/loan-payment-update/${id}` : '/api/loan-payment-store';
            const { data } = await axios.post(url, formData, config);

            if (data.status === 'success') {
                await Swal.fire('Success', data.message, 'success');
                navigate('/ledger-report');
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Server Error";
            Swal.fire('Error', errorMsg, 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="mx-auto animate-in slide-in-from-bottom-4 duration-500 pt-2">
            <div className="flex flex-col items-center justify-center p-3 md:flex-row md:justify-between">
                <button onClick={() => navigate('/ledger-report')} className="text-sm text-[#07508f] mb-6 flex items-center gap-1 hover:underline">
                    <ArrowLeft size={14} strokeWidth={3} /> Back to Ledger
                </button>
                <div className="text-right">
                    <h3 className="text-xl font-black text-slate-900 leading-none">
                        {isEditMode ? 'Edit Loan Payment' : 'Post Loan Installment'}
                    </h3>
                </div>
            </div>

            <div className="overflow-hidden">
                <div className="p-3 flex flex-col items-center justify-center gap-2 md:flex-row md:justify-start md:gap-20 bg-[#F9FAFB]/50 w-full">
                    <div className="space-y-1 w-full md:w-[50%]">
                        <label className="text-sm font-black text-slate-700 flex items-center gap-2">
                            <CreditCard size={12} strokeWidth={3} className="text-[#07508f]" />Payment Method
                        </label>
                        <select
                            required
                            name="payment_method"
                            className="w-full p-2.5 text-xs font-black border outline-none rounded-sm bg-slate-200"
                            value={formData.payment_method}
                            onChange={handleChange}
                        >
                            <option value="">Select Method</option>
                            <option value="Cash">CASH</option>
                            <option value="Bank Transfer">BANK TRANSFER</option>
                            <option value="Cheque">CHEQUE</option>
                        </select>
                    </div>
                    <div className="text-right">
                        <label className="text-sm font-black text-slate-500">Remaining Loan Balance</label>
                        <div className="flex items-center justify-end gap-2">
                            <h1 className="text-2xl font-black text-[#07508f]">
                                {loanBalance.toLocaleString()} <span className="text-xs">TK</span>
                            </h1>
                        </div>
                        <p className="text-[10px] font-bold text-gray-600 mt-1">
                            Current Entry: {parseFloat(formData.amount).toLocaleString()} TK
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="px-3 py-1 space-y-1">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                        {/* Depot Selection for Super Admin */}
                        {userRole === 'super-admin' && (
                            <div className="w-full space-y-1 lg:col-span-2">
                                <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                    <Building2 size={12} strokeWidth={3} className="text-[#07508f]" /> Select Depot
                                </label>
                                <select
                                    className="w-full bg-white border border-[#E9ECEF] p-2.5 text-xs font-black outline-none focus:border-[#07508f] rounded-sm"
                                    value={selectedDepot}
                                    onChange={(e) => {
                                        setSelectedDepot(e.target.value);
                                        setSearchTerm('');
                                        setFormData(prev => ({ ...prev, loan_id: '' }));
                                    }}
                                >
                                    <option value="">All Depots</option>
                                    {depots.map(depot => (
                                        <option key={depot.id} value={depot.id}>{depot.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Search Field */}
                        <div className="w-full space-y-1 lg:col-span-2 relative" ref={dropdownRef}>
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <Landmark size={12} strokeWidth={3} className="text-[#07508f]" /> Search & Select Loan Reference
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={isLoading ? "Loading..." : "Search Loan Ref or Lender..."}
                                    className="w-full bg-white border border-[#E9ECEF] p-2.5 pl-9 text-xs font-black outline-none focus:border-[#07508f] transition-all rounded-sm disabled:bg-gray-50"
                                    value={searchTerm}
                                    onChange={handleSearch}
                                    onFocus={() => !isEditMode && setShowDropdown(true)}
                                    disabled={isLoading || isEditMode}
                                    required
                                />
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            </div>

                            {showDropdown && (
                                <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 shadow-lg max-h-60 overflow-y-auto rounded-sm">
                                    {filteredLoans.length > 0 ? (
                                        filteredLoans.map(loan => (
                                            <div key={loan.id} onClick={() => selectLoan(loan)} className="p-3 text-xs cursor-pointer hover:bg-slate-50 border-b border-slate-50 flex flex-col">
                                                <span className="text-[10px] text-slate-500">{loan.loan_reference_no} - Main:{loan.principal_amount}TK</span>
                                                <span className="font-black text-slate-700">{loan.lender_name} </span>
                                                <span className='text-[10px] text-slate-500'>Due:{loan.current_balance_due}TK / Paid:{loan.total_paid_amount}TK</span>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="p-3 text-xs text-gray-500">No matching loans found for this depot</div>
                                    )}
                                </div>
                            )}
                        </div>


                        <Input label="Payment Date" name="paid_at" type="date" icon={Calendar} value={formData.paid_at} onChange={handleChange} required />
                        <Input label="Principal Amount" name="principal_paid" type="text" icon={DollarSign} value={formData.principal_paid} onChange={handleChange} required />
                        <Input label="Interest Amount" name="interest_paid" type="text" icon={Hash} value={formData.interest_paid} onChange={handleChange} />

                        <div className="space-y-1">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <Save size={12} strokeWidth={3} className="text-[#07508f]" /> Total Installment (Auto)
                            </label>
                            <input
                                disabled
                                className="w-full bg-gray-100 border border-[#E9ECEF] p-2.5 text-xs font-black outline-none rounded-sm"
                                value={`${parseFloat(formData.amount).toLocaleString()} TK`}
                            />
                        </div>

                        <div className="flex flex-col space-y-1 lg:col-span-2">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <FileText size={12} strokeWidth={3} className="text-[#07508f]" /> Payment Remarks
                            </label>
                            <textarea rows="3" name="note" className="w-full border border-[#E9ECEF] p-3 text-xs outline-none focus:border-[#07508f] rounded-sm" value={formData.note} onChange={handleChange} placeholder="Enter payment details..."></textarea>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-4">
                        <button type="button" onClick={() => navigate('/loan-ledger-report')} className="px-8 bg-white border-red-200 border py-3 font-black text-xs text-red-500 rounded-sm">DISCARD</button>
                        <button type="submit" disabled={isSubmitting} className="flex-1 bg-[#07508f] text-white py-3 font-black text-xs rounded-sm">
                            {isSubmitting ? 'Processing...' : isEditMode ? 'Update Payment' : 'Post Payment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanPayment;