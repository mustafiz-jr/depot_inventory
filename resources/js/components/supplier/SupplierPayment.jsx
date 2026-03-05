import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    DollarSign, Calendar, FileText, User,
    ArrowLeft, CheckCircle2, AlertCircle, Building2
} from 'lucide-react';
import Input from '../form/Input';
import Select from 'react-select';
import { toWords } from 'number-to-words';

const SupplierPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [presentBalance, setPresentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

    const [formData, setFormData] = useState({
        depot_id: '',
        supplier_id: '',
        supplier_name: '',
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
                const supRes = await axios.get('/api/supplier-list');
                const formattedSuppliers = supRes.data.map(s => ({
                    value: s.id,
                    label: `${s.company_name} (${s.agent_name})`,
                    depot_id: s.depot_id,
                    company_name: s.company_name
                }));
                setSuppliers(formattedSuppliers);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/supplier-payment-details/${id}`);
                    const data = editRes.data;

                    setFormData({
                        depot_id: data.depot_id,
                        supplier_id: data.supplier_id,
                        supplier_name: data.supplier?.company_name || '',
                        transaction_type: data.transaction_type,
                        payment_date: data.payment_date,
                        payment_method: data.payment_method,
                        amount: data.amount.toString().split('.')[0],
                        reference_no: data.reference_no || '',
                        note: data.note || ''
                    });
                    fetchPresentBalance(data.supplier_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const fetchPresentBalance = async (supplierId) => {
        if (!supplierId) return;
        setIsBalanceLoading(true);
        try {
            const response = await axios.get('/api/supplier-ledger', { params: { supplier_id: supplierId } });
            const ledgerData = response.data.data;
            const totalDebit = ledgerData.reduce((sum, item) => sum + parseFloat(item.debit || 0), 0);
            const totalCredit = ledgerData.reduce((sum, item) => sum + parseFloat(item.credit || 0), 0);
            setPresentBalance(totalCredit - totalDebit);
        } catch (error) {
            setPresentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const handleSupplierChange = (selectedOption) => {
        if (selectedOption) {
            setFormData(prev => ({
                ...prev,
                supplier_id: selectedOption.value,
                supplier_name: selectedOption.company_name,
                depot_id: selectedOption.depot_id
            }));
            fetchPresentBalance(selectedOption.value);
        } else {
            setFormData(prev => ({ ...prev, supplier_id: '', supplier_name: '', depot_id: '' }));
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

    const getAmountInWords = (num) => {
        if (!num || isNaN(num) || num == 0) return "";
        try {
            const words = toWords(num);
            return words.replace(/-/g, ' ').toUpperCase() + " TAKA ONLY";
        } catch (e) {
            return "";
        }
    };

    const formatCurrency = (num) => {
        if (!num) return "";
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.supplier_id) {
            Swal.fire({ icon: 'warning', title: 'Select Supplier' });
            return;
        }

        const result = await Swal.fire({
            title: isEditMode ? 'Update Payment?' : 'Confirm Payment?',
            text: `Confirming a ${formData.transaction_type} of BDT ${formData.amount}`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonClass: 'swal-confirm',
            cancelButtonClass: 'swal-cancel',
            confirmButtonText: isEditMode ? 'Yes, Update' : 'Yes, Confirm!'
        });

        if (!result.isConfirmed) return;
        setIsSubmitting(true);

        let endpoint = isEditMode
            ? (formData.transaction_type === 'payment' ? `/api/supplier-payment-update/${id}` : `/api/supplier-adjustment-update/${id}`)
            : (formData.transaction_type === 'payment' ? '/api/supplier-ledger-payment' : '/api/supplier-ledger-adjustment');

        try {
            const response = await axios.post(endpoint, formData);
            if (response.data.status === 'success') {
                await Swal.fire({ icon: 'success', title: 'Successful!', text: response.data.message, timer: 2000, showConfirmButton: false });
                navigate('/supplier-list');
            }
        } catch (error) {
            Swal.fire({ icon: 'error', title: 'Failed', text: error.response?.data?.message || "Error occurred." });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="container-fluid px-3 sm:px-4 lg:px-6">

            {/* Page Header */}
            <div className="page-header mb-4">
                <div>
                    <button
                        onClick={() => navigate('/supplier-list')}
                        className="logout-btn flex items-center gap-1 text-xs font-bold"
                    >
                        <ArrowLeft size={14} /> Back to Supplier List
                    </button>

                    <h1 className="text-title mt-1">
                        {isEditMode ? 'Edit Supplier Payment' : 'Supplier Ledger Posting'}
                    </h1>
                </div>
            </div>

            {/* Entry Type & Balance */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 p-4 rounded">

                <div className="form-group w-full lg:w-auto">
                    <label className="text-label flex items-center gap-2 mb-2">
                        <CheckCircle2 size={14} /> ENTRY TYPE
                    </label>

                    <select
                        required
                        className="form-control font-bold"
                        value={formData.transaction_type}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                transaction_type: e.target.value,
                                payment_method:
                                    e.target.value === 'payment' ? 'cash' : 'other'
                            })
                        }
                    >
                        <option value="">-- CHOOSE ENTRY TYPE --</option>
                        <option value="payment">SUPPLIER PAYMENT</option>
                        <option value="adjustment">LEDGER ADJUSTMENT</option>
                    </select>
                </div>

                <div className="text-left lg:text-right w-full lg:w-auto">
                    <span className="text-small font-bold uppercase">
                        Current Balance
                    </span>

                    <div className="mt-1">
                        {isBalanceLoading ? (
                            <span className="text-muted font-bold">Checking...</span>
                        ) : presentBalance !== null ? (
                            <div>
                                <h2
                                    className="text-metric m-0"
                                    style={{
                                        color:
                                            presentBalance > 0
                                                ? 'var(--danger)'
                                                : 'var(--success)'
                                    }}
                                >
                                    {Math.abs(presentBalance).toLocaleString()}
                                    <span className="text-sm"> TK</span>
                                </h2>

                                <span
                                    className="text-[10px] font-bold px-2 py-[2px] rounded-full"
                                    style={{
                                        background:
                                            presentBalance > 0
                                                ? '#FEE2E2'
                                                : '#DCFCE7',
                                        color:
                                            presentBalance > 0
                                                ? 'var(--danger)'
                                                : 'var(--success)'
                                    }}
                                >
                                    {presentBalance > 0
                                        ? 'DUE PAYABLE'
                                        : 'ADVANCE PAID'}
                                </span>
                            </div>
                        ) : (
                            <h2 className="text-metric text-gray-400">0.00</h2>
                        )}
                    </div>
                </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit}>

                {/* Responsive Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                    {/* Supplier Select */}
                    <div className="form-group lg:col-span-2">
                        <label className="text-label flex items-center gap-2 mb-2">
                            <User size={14} /> SEARCH & SELECT SUPPLIER
                        </label>

                        <Select
                            options={suppliers}
                            value={suppliers.find(
                                (s) => s.value === formData.supplier_id
                            )}
                            onChange={handleSupplierChange}
                            isLoading={isLoading}
                            placeholder="Type Organization or Agent Name..."
                            isClearable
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
                        name="payment_date"
                        type="date"
                        icon={Calendar}
                        value={formData.payment_date}
                        onChange={handleChange}
                        required
                    />

                    <div className="form-group">
                        <label className="text-label flex items-center gap-2 mb-2">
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
                                    <option value="bank">Bank Transfer</option>
                                    <option value="check">Cheque</option>
                                    <option value="discount">
                                        Discount Received
                                    </option>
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

                    <div className="flex items-center">
                        <p
                            className="text-sm italic font-semibold"
                            style={{ color: 'var(--primary)' }}
                        >
                            {formData.amount &&
                                ` ${getAmountInWords(formData.amount)}`}
                        </p>
                    </div>

                    <div className="form-group lg:col-span-2">
                        <label className="text-label flex items-center gap-2 mb-2">
                            <FileText size={14} /> REMARKS / NOTE
                        </label>

                        <textarea
                            rows="3"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Enter details about this transaction..."
                        ></textarea>
                    </div>
                </div>

                {/* Warning */}
                <div className="ui-card-soft flex items-center gap-2 rounded mt-4 p-3">
                    <AlertCircle size={16} color="var(--primary)" />
                    <span className="text-xs font-semibold text-[var(--danger)]">
                        Verify supplier and amount before posting to ledger.
                    </span>
                </div>

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-4 mt-4 border-t">

                    <button
                        type="button"
                        onClick={() => navigate('/supplier-list')}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>

                    <button
                        type="submit"
                        disabled={
                            isSubmitting || !formData.transaction_type
                        }
                        className="btn btn-primary w-full"
                        style={{ fontWeight: 'bold' }}
                    >
                        {isSubmitting
                            ? 'PROCESSING...'
                            : isEditMode
                                ? 'Update Payment'
                                : 'Post Payment'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default SupplierPayment;