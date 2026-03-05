import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    DollarSign, Calendar, FileText, User,
    ArrowLeft, CheckCircle2, Building2
} from 'lucide-react';
import Input from '../form/Input';
import Select from "react-select";
import { toWords } from 'number-to-words';

const CustomerCollection = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const [customers, setCustomers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [presentBalance, setPresentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

    const [formData, setFormData] = useState({
        depot_id: '',
        customer_id: '',
        transaction_type: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'cash',
        amount: '',
        reference_no: '',
        note: ''
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const custRes = await axios.get('/api/customer-list');
                const options = custRes.data.map(c => ({
                    value: c.id,
                    label: `${c.organization_name} (${c.owner_name})`,
                    depot_id: c.depot_id
                }));
                setCustomers(options);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/customer-collection-details/${id}`);
                    const data = editRes.data;

                    setFormData({
                        depot_id: data.depot_id,
                        customer_id: data.customer_id,
                        transaction_type: data.transaction_type,
                        payment_date: data.payment_date,
                        payment_method: data.payment_method,
                        amount: data.amount.toString().split('.')[0],
                        note: data.note || ''
                    });
                    fetchPresentBalance(data.customer_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const fetchPresentBalance = async (customerId) => {
        setIsBalanceLoading(true);
        try {
            const response = await axios.get('/api/customer-ledger', { params: { customer_id: customerId } });
            const ledgerData = response.data.data;
            const totalDebit = ledgerData.reduce((sum, item) => sum + parseFloat(item.debit || 0), 0);
            const totalCredit = ledgerData.reduce((sum, item) => sum + parseFloat(item.credit || 0), 0);
            setPresentBalance(totalDebit - totalCredit);
        } catch (error) {
            setPresentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const handleCustomerChange = (selectedOption) => {
        if (selectedOption) {
            setFormData(prev => ({
                ...prev,
                customer_id: selectedOption.value,
                depot_id: selectedOption.depot_id
            }));
            fetchPresentBalance(selectedOption.value);
        } else {
            setFormData(prev => ({ ...prev, customer_id: '', depot_id: '' }));
            setPresentBalance(null);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'amount') {
            const cleanValue = value.replace(/[^0-9]/g, '');
            setFormData(prev => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const formatCurrency = (num) => {
        if (!num) return "";
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    };

    const numberToWords = (num) => {
        if (!num || isNaN(num) || num == 0) return "";
        try {
            const words = toWords(num);
            const formattedWords = words.replace(/-/g, ' ');
            return formattedWords.charAt(0).toUpperCase() + formattedWords.slice(1) + " Taka Only";
        } catch (e) {
            console.error("Number conversion error:", e);
            return "";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.customer_id) {
            Swal.fire({ icon: 'warning', title: 'Select Customer' });
            return;
        }

        const result = await Swal.fire({
            title: isEditMode ? 'Update Entry?' : 'Are you sure?',
            text: `Confirming a ${formData.transaction_type} of BDT ${formData.amount}`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonClass: 'swal-confirm',
            cancelButtonClass: 'swal-cancel',
            confirmButtonText: isEditMode ? 'Yes, Update' : 'Yes, Confirm!'
        });

        if (!result.isConfirmed) return;
        setIsSubmitting(true);

        let endpoint = '';
        if (isEditMode) {
            endpoint = formData.transaction_type === 'payment'
                ? `/api/customer-collection-update/${id}`
                : `/api/customer-adjustment-update/${id}`;
        } else {
            endpoint = formData.transaction_type === 'payment'
                ? '/api/customer-ledger-collection'
                : '/api/customer-ledger-adjustment';
        }

        try {
            const response = await axios.post(endpoint, formData);
            if (response.data.status === 'success') {
                await Swal.fire({
                    icon: 'success',
                    title: 'Successful!',
                    text: response.data.message,
                    timer: 2000,
                    showConfirmButton: false
                });
                navigate('/customer-list');
            }
        } catch (error) {
            Swal.fire({
                icon: 'error',
                title: 'Failed',
                text: error.response?.data?.message || "Error occurred."
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="container-fluid">

            {/* Page Header */}
            <div className="page-header mb-4">
                <div>
                    <button
                        onClick={() => navigate('/customer-list')}
                        className="logout-btn flex items-center gap-1 text-sm font-bold"
                        style={{ padding: 0 }}
                    >
                        <ArrowLeft size={14} /> Back to Customer List
                    </button>

                    <h1 className="text-title mt-1">
                        {isEditMode ? 'Edit Customer Posting' : 'Customer Ledger Posting'}
                    </h1>
                </div>
            </div>

            {/* Entry Type + Balance */}
            <div className="flex flex-col lg:flex-row justify-between gap-4 mb-5">

                <div className="form-group min-w-[250px] mb-0">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CheckCircle2 size={14} /> ENTRY TYPE
                    </label>

                    <select
                        required
                        className="form-control font-bold"
                        style={{ border: !formData.transaction_type ? '1px solid var(--danger)' : '' }}
                        value={formData.transaction_type}
                        onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value })}
                    >
                        <option value="">-- CHOOSE ENTRY TYPE --</option>
                        <option value="payment">CUSTOMER COLLECTION</option>
                        <option value="adjustment">LEDGER ADJUSTMENT</option>
                    </select>
                </div>

                {/* Balance */}
                <div className="text-left lg:text-right">
                    <span className="text-small font-bold uppercase">Present Balance</span>

                    <div className="mt-1">
                        {isBalanceLoading ? (
                            <span className="text-muted font-bold">Checking...</span>
                        ) : presentBalance !== null ? (
                            <>
                                <h2
                                    className="text-metric m-0"
                                    style={{ color: presentBalance > 0 ? 'var(--danger)' : 'var(--success)' }}
                                >
                                    {Math.abs(presentBalance).toLocaleString()} <span className="text-sm">TK</span>
                                </h2>

                                <span
                                    className="text-[10px] font-bold px-2 py-[2px] rounded-full inline-block mt-1"
                                    style={{
                                        background: presentBalance > 0 ? '#FEE2E2' : '#DCFCE7',
                                        color: presentBalance > 0 ? 'var(--danger)' : 'var(--success)'
                                    }}
                                >
                                    {presentBalance > 0 ? 'DUE / RECEIVABLE' : 'ADVANCE / BALANCE'}
                                </span>
                            </>
                        ) : (
                            <h2 className="text-metric text-gray-300 m-0">0.00</h2>
                        )}
                    </div>
                </div>
            </div>

            {/* FORM */}
            <form onSubmit={handleSubmit}>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                    {/* Customer Select Full Width */}
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <User size={14} /> SEARCH & SELECT CUSTOMER
                        </label>

                        <Select
                            options={customers}
                            value={customers.find(c => c.value === formData.customer_id)}
                            onChange={handleCustomerChange}
                            isLoading={isLoading}
                            placeholder="Type Organization or Owner Name..."
                            isClearable
                            theme={(theme) => ({
                                ...theme,
                                colors: { ...theme.colors, primary: 'var(--primary)' },
                            })}
                        />
                    </div>

                    <Input
                        label="TRANSACTION DATE"
                        name="payment_date"
                        type="date"
                        icon={Calendar}
                        value={formData.payment_date}
                        onChange={handleChange}
                        required
                    />

                    <div className="form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <Building2 size={14} /> PAYMENT METHOD
                        </label>

                        <select
                            name="payment_method"
                            className="form-control"
                            value={formData.payment_method}
                            onChange={handleChange}
                        >
                            {formData.transaction_type === 'payment' ? (
                                <>
                                    <option value="cash">Hand Cash</option>
                                    <option value="bank">Bank Payment</option>
                                    <option value="check">Cheque Clearance</option>
                                </>
                            ) : (
                                <option value="other">Manual Correction</option>
                            )}
                        </select>
                    </div>

                    <Input
                        label="AMOUNT (BDT)"
                        name="amount"
                        placeholder="0.00"
                        icon={DollarSign}
                        value={formatCurrency(formData.amount)}
                        onChange={handleChange}
                        required
                    />

                    <div className="form-group flex items-center">
                        <p className="text-muted italic font-semibold text-[var(--primary)]">
                            {formData.amount && numberToWords(formData.amount)}
                        </p>
                    </div>

                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <FileText size={14} /> REMARKS / NOTE
                        </label>

                        <textarea
                            rows="3"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Enter any specific details here..."
                        />
                    </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t mt-5">

                    <button
                        type="button"
                        onClick={() => navigate('/customer-list')}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting || !formData.transaction_type}
                        className="btn btn-primary flex-1"
                    >
                        {isSubmitting
                            ? 'Processing...'
                            : isEditMode
                                ? 'Update Collection'
                                : 'Save Collection'}
                    </button>

                </div>

            </form>
        </div>
    );
};

export default CustomerCollection;