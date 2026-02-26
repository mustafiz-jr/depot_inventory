import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import Select from 'react-select';
import { toWords } from 'number-to-words';
import {
    DollarSign, Calendar, FileText, ArrowLeft, Building2, Hash, CreditCard, Landmark
} from 'lucide-react';
import Input from '../form/Input';

const LoanPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [loans, setLoans] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loanBalance, setLoanBalance] = useState(0);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');

    const [formData, setFormData] = useState({
        loan_id: '',
        depot_id: '',
        loan_reference_no: '',
        lender_name: '',
        amount: '0',
        principal_paid: '0',
        interest_paid: '0',
        paid_at: new Date().toISOString().split('T')[0],
        payment_method: '',
        note: ''
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [loanRes, depotRes] = await Promise.all([
                    axios.get('/api/loan-list', config),
                    userRole === 'super-admin' ? axios.get('/api/depots', config) : Promise.resolve({ data: [] })
                ]);

                setLoans(loanRes.data);
                if (userRole === 'super-admin') setDepots(depotRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/loan-payment-details/${id}`, config);
                    const data = editRes.data;
                    setFormData({
                        ...data,
                        loan_reference_no: data.loan?.loan_reference_no || '',
                        lender_name: data.loan?.lender_name || ''
                    });
                    const balanceRes = await axios.get(`/api/loan-current-balance/${data.loan_id}`, config);
                    setLoanBalance(parseFloat(balanceRes.data.balance || 0));
                }
            } catch (error) {
                console.error("Fetch Error:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode, userRole]);

    // Total Calculation
    useEffect(() => {
        const principal = parseFloat(formData.principal_paid || 0);
        const interest = parseFloat(formData.interest_paid || 0);
        setFormData(prev => ({ ...prev, amount: (principal + interest).toString() }));
    }, [formData.principal_paid, formData.interest_paid]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (['principal_paid', 'interest_paid'].includes(name)) {
            const cleanValue = value.replace(/[^0-9.]/g, '');
            setFormData(prev => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const convertToWords = (num) => {
        try {
            const n = parseFloat(num);
            if (isNaN(n) || n <= 0) return "";
            return toWords(n).toUpperCase() + " TAKA ONLY";
        } catch (e) { return ""; }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.loan_id) return Swal.fire({
            title: 'Warning',
            text: 'Select a loan first',
            icon: 'warning',
            customClass: { popup: 'swal-card' }
        });

        const { isConfirmed } = await Swal.fire({
            title: 'Confirm Payment',
            text: `Post ${parseFloat(formData.amount).toLocaleString()} TK?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Post it',
            customClass: {
                popup: 'swal-card',
                confirmButton: 'swal-confirm btn',
                cancelButton: 'swal-cancel btn'
            }
        });

        if (!isConfirmed) return;

        setIsSubmitting(true);
        try {
            const url = isEditMode ? `/api/loan-payment-update/${id}` : '/api/loan-payment-store';
            const { data } = await axios.post(url, formData, getAuthConfig());
            if (data.status === 'success') {
                await Swal.fire('Success', data.message, 'success');
                navigate('/ledger-report');
            }
        } catch (error) {
            Swal.fire('Error', error.response?.data?.message || "Server Error", 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const filteredLoanOptions = loans
        .filter(l => !selectedDepot || l.depot_id === parseInt(selectedDepot))
        .map(l => ({
            value: l.id,
            label: `${l.lender_name} (${l.lender_email || 'No Email'})`,
            ref_no: l.loan_reference_no,
            balance: l.current_balance_due,
            original_lender: l.lender_name
        }));

    return (
        <div className="container mx-auto p-4 animate-in slide-in-from-bottom-4 duration-500">
            {/* Page Header */}
            <div className="page-header">
                <div>
                    <button
                        onClick={() => navigate('/ledger-report')}
                        className="logout-btn flex items-center gap-1 font-bold text-sm"
                        style={{ padding: '0 0 8px 0' }}
                    >
                        <ArrowLeft size={16} strokeWidth={2.5} /> BACK TO LEDGER
                    </button>
                    <h1 className="text-title">
                        {isEditMode ? 'Edit Loan Payment' : 'Post Loan Installment'}
                    </h1>
                </div>
            </div>

            <div className="">
                {/* Balance Summary Bar */}
                <div className=" p-4 rounded-lg mb-6 flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="w-full md:w-1/2">
                        <label className="text-label flex items-center gap-2 mb-2">
                            <CreditCard size={14} className="text-primary" /> PAYMENT METHOD
                        </label>
                        <select
                            required
                            name="payment_method"
                            className="form-control font-bold"
                            value={formData.payment_method}
                            onChange={handleChange}
                        >
                            <option value="">SELECT METHOD</option>
                            <option value="Cash">CASH</option>
                            <option value="Bank Transfer">BANK TRANSFER</option>
                            <option value="Cheque">CHEQUE</option>
                        </select>
                    </div>
                    <div className="text-right">
                        <span className="text-small font-semibold uppercase tracking-wider">Remaining Balance</span>
                        <h2 className="text-metric" style={{ color: 'var(--primary-dark)' }}>
                            {loanBalance.toLocaleString()} <span className="text-sm">TK</span>
                        </h2>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* Super Admin Depot Filter */}
                        {userRole === 'super-admin' && (
                            <div className="md:col-span-2">
                                <label className="text-label flex items-center gap-2 mb-1">
                                    <Building2 size={14} /> SELECT DEPOT
                                </label>
                                <select
                                    className="form-control"
                                    value={selectedDepot}
                                    onChange={(e) => setSelectedDepot(e.target.value)}
                                >
                                    <option value="">All Depots</option>
                                    {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </div>
                        )}

                        {/* Loan Selection */}
                        <div className="md:col-span-2">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Landmark size={14} /> SEARCH & SELECT LOAN REFERENCE
                            </label>
                            <Select
                                options={filteredLoanOptions}
                                value={filteredLoanOptions.find(l => l.value === parseInt(formData.loan_id))}
                                onChange={(selected) => {
                                    setFormData(prev => ({
                                        ...prev,
                                        loan_id: selected?.value || '',
                                        loan_reference_no: selected?.ref_no || '',
                                        lender_name: selected?.original_lender || ''
                                    }));
                                    setLoanBalance(parseFloat(selected?.balance || 0));
                                }}
                                isLoading={isLoading}
                                isClearable
                                placeholder="Search by Lender Name or Ref..."
                                className="text-sm font-medium"
                                theme={(theme) => ({
                                    ...theme,
                                    colors: { ...theme.colors, primary: 'var(--primary)' },
                                })}
                            />
                        </div>

                        <Input
                            label="PAYMENT DATE"
                            name="paid_at"
                            type="date"
                            icon={Calendar}
                            value={formData.paid_at}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label="PRINCIPAL AMOUNT"
                            name="principal_paid"
                            type="text"
                            icon={DollarSign}
                            value={formData.principal_paid}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label="INTEREST AMOUNT"
                            name="interest_paid"
                            type="text"
                            icon={Hash}
                            value={formData.interest_paid}
                            onChange={handleChange}
                        />

                        {/* Total Auto Calculation Display */}
                        <div className=" p-4 rounded-md border-l-4" style={{ borderColor: 'var(--primary)' }}>
                            <label className="text-label text-xs">TOTAL INSTALLMENT (AUTO)</label>
                            <div className="flex items-baseline gap-2 mt-1">
                                <span className="text-heading" style={{ color: 'var(--primary-dark)' }}>
                                    {parseFloat(formData.amount).toLocaleString()} TK
                                </span>
                            </div>
                            <p className="text-muted italic text-xs mt-1 border-t pt-1 border-gray-200">
                                {parseFloat(formData.amount) > 0 ? convertToWords(formData.amount) : 'Zero Taka'}
                            </p>
                        </div>

                        <div className="md:col-span-2">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <FileText size={14} /> PAYMENT REMARKS
                            </label>
                            <textarea
                                rows="2"
                                name="note"
                                className="form-control"
                                value={formData.note}
                                onChange={handleChange}
                                placeholder="Write any specific notes about this payment..."
                            ></textarea>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="btn px-10"
                            style={{ backgroundColor: '#F3F4F6', color: 'var(--danger)', fontWeight: '700' }}
                        >
                            DISCARD
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="btn btn-primary flex-1 font-bold tracking-wide"
                        >
                            {isSubmitting ? 'PROCESSING...' : isEditMode ? 'UPDATE PAYMENT' : 'POST INSTALLMENT'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanPayment;