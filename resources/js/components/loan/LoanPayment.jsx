import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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
                    userRole === 'super-admin' ? axios.get('/api/depot-list', config) : Promise.resolve({ data: [] })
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
            return toWords(n).to() + " TAKA ONLY";
        } catch (e) { return ""; }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();


        if (!formData.loan_id) {
            return SweetAlert.error('Warning', 'Select a loan first');
        }

        if (!formData.payment_method) {
            return SweetAlert.error('Warning', 'Please select a payment method');
        }

        if (parseFloat(formData.amount) <= 0) {
            return SweetAlert.error('Invalid Amount', 'Payment amount must be greater than 0');
        }


        const result = await SweetAlert.confirm(
            'Confirm Payment',
            `Are you sure you want to post ${parseFloat(formData.amount).toLocaleString()} TK?`,
            'Yes, Post it'
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);
        try {
            const url = isEditMode ? `/api/loan-payment-update/${id}` : '/api/loan-payment-store';
            const { data } = await axios.post(url, formData, getAuthConfig());

            if (data.status === 'success') {

                SweetAlert.success('Success', data.message || 'Payment recorded successfully');


                setTimeout(() => {
                    navigate('/ledger-report');
                }, 2000);
            }
        } catch (error) {

            SweetAlert.error(
                'Submission Failed',
                error.response?.data?.message || "Server Error occurred"
            );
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
        <div className="p-4 w-full m-auto md:w-[80%]">

            {/* Page Header */}
            <div className="page-header mb-2">
                <div>
                    <button
                        onClick={() => navigate('/loan-list')}
                        className="back-btn"
                    >
                        <ArrowLeft size={14} /> Back to List
                    </button>

                    <h1 className="text-title mt-1">
                        {isEditMode ? 'Edit Loan Payment' : 'Loan Installment'}
                    </h1>
                </div>
            </div>

            {/* Balance + Method */}
            <div className="flex flex-col lg:flex-row justify-between gap-4 mb-1">

                <div className="form-group min-w-[250px]">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CreditCard size={14} /> PAYMENT METHOD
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
                        <option value="Cheque">CHEQUE CLEARENCE</option>
                    </select>
                </div>

                <div className="text-left lg:text-right">
                    <span className="text-small font-bold ">
                        Remaining Balance
                    </span>

                    <h2
                        className="text-metric mt-1"
                        style={{ color: 'var(--primary-dark)' }}
                    >
                        {loanBalance.toLocaleString()} <span className="text-sm">TK</span>
                    </h2>
                </div>
            </div>

            <form onSubmit={handleSubmit}>

                {/* Responsive Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1">

                    {/* Super Admin Depot */}
                    {userRole === 'super-admin' && (
                        <div className="lg:col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Building2 size={14} /> SELECT DEPOT
                            </label>

                            <select
                                className="form-control"
                                value={selectedDepot}
                                onChange={(e) => setSelectedDepot(e.target.value)}
                            >
                                <option value="">All Depots</option>
                                {depots.map(d => (
                                    <option key={d.id} value={d.id}>
                                        {d.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Loan Select */}
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <Landmark size={14} /> SEARCH & SELECT LOAN
                        </label>

                        <Select
                            options={filteredLoanOptions}
                            value={filteredLoanOptions.find(
                                l => l.value === parseInt(formData.loan_id)
                            )}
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
                            placeholder="Search by Lender or Ref..."
                            theme={(theme) => ({
                                ...theme,
                                colors: {
                                    ...theme.colors,
                                    primary: 'var(--primary)'
                                }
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

                    {/* Auto Total */}
                    <div
                        className="form-group flex items-center"
                    >
                        <Input
                            label='TOTAL'
                            readOnly
                            className="text-muted font-semibold text-[var(--primary)]"
                            value={parseFloat(formData.amount).toLocaleString()}
                        />
                    </div>

                    {/* Note */}
                    <div className="lg:col-span-2">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <FileText size={14} /> PAYMENT REMARKS
                        </label>

                        <textarea
                            rows="2"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Write notes..."
                        ></textarea>
                    </div>
                </div>

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2 mt-1">

                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary w-full font-bold"
                    >
                        {isSubmitting
                            ? 'PROCESSING...'
                            : isEditMode
                                ? 'Update Payment'
                                : 'Pay Installment'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default LoanPayment;