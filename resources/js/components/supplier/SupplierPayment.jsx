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
        <div className="container-fluid">
            {/* Page Header */}
            <div className="page-header">
                <div>
                    <button onClick={() => navigate('/supplier-list')} className="logout-btn" style={{ padding: 0, display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: 'bold' }}>
                        <ArrowLeft size={14} /> Back to Supplier List
                    </button>
                    <h1 className="text-title" style={{ marginTop: '5px' }}>
                        {isEditMode ? 'Edit Supplier Payment' : 'Supplier Ledger Posting'}
                    </h1>
                </div>
            </div>

            <div className="">
                {/* Entry Type & Balance Section */}
                <div className="" style={{ padding: '1.5rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ minWidth: '300px', marginBottom: 0 }}>
                        <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <CheckCircle2 size={14} /> ENTRY TYPE
                        </label>
                        <select
                            required
                            className="form-control"
                            style={{ fontWeight: 'bold', border: !formData.transaction_type ? '1px solid var(--danger)' : '' }}
                            value={formData.transaction_type}
                            onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value, payment_method: e.target.value === 'payment' ? 'cash' : 'other' })}
                        >
                            <option value="">-- CHOOSE ENTRY TYPE --</option>
                            <option value="payment">SUPPLIER PAYMENT</option>
                            <option value="adjustment">LEDGER ADJUSTMENT</option>
                        </select>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                        <span className="text-small" style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>Current Balance</span>
                        <div style={{ marginTop: '5px' }}>
                            {isBalanceLoading ? (
                                <span className="text-muted" style={{ fontWeight: 'bold' }}>Checking...</span>
                            ) : presentBalance !== null ? (
                                <div>
                                    <h2 className="text-metric" style={{ color: presentBalance > 0 ? 'var(--danger)' : 'var(--success)', margin: 0 }}>
                                        {Math.abs(presentBalance).toLocaleString()} <span style={{ fontSize: '14px' }}>TK</span>
                                    </h2>
                                    <span className="text-small" style={{
                                        padding: '2px 8px',
                                        borderRadius: '12px',
                                        background: presentBalance > 0 ? '#FEE2E2' : '#DCFCE7',
                                        color: presentBalance > 0 ? 'var(--danger)' : 'var(--success)',
                                        fontWeight: 'bold',
                                        fontSize: '10px'
                                    }}>
                                        {presentBalance > 0 ? 'DUE PAYABLE' : 'ADVANCE PAID'}
                                    </span>
                                </div>
                            ) : (
                                <h2 className="text-metric" style={{ color: '#ccc' }}>0.00</h2>
                            )}
                        </div>
                    </div>
                </div>

                {/* Main Form Body */}
                <form onSubmit={handleSubmit}>
                    <div className="dashboard-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                        <div className="form-group" style={{ gridColumn: 'span 2' }}>
                            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <User size={14} /> SEARCH & SELECT SUPPLIER
                            </label>
                            <Select
                                options={suppliers}
                                value={suppliers.find(s => s.value === formData.supplier_id)}
                                onChange={handleSupplierChange}
                                isLoading={isLoading}
                                placeholder="Type Organization or Agent Name..."
                                isClearable
                                theme={(theme) => ({
                                    ...theme,
                                    colors: { ...theme.colors, primary: 'var(--primary)' },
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
                            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Building2 size={14} /> PAYMENT METHOD
                            </label>
                            <select name="payment_method" className="form-control" value={formData.payment_method} onChange={handleChange}>
                                {formData.transaction_type === 'payment' ? (
                                    <>
                                        <option value="cash">Hand Cash</option>
                                        <option value="bank">Bank Transfer</option>
                                        <option value="check">Cheque</option>
                                        <option value="discount">Discount Received</option>
                                    </>
                                ) : <option value="other">Manual Correction</option>}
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

                        <div className="form-group" style={{ display: 'flex', alignItems: 'center' }}>
                            <p className="text-muted" style={{ fontStyle: 'italic', fontWeight: '600', color: 'var(--primary)' }}>
                                {formData.amount && ` ${getAmountInWords(formData.amount)}`}
                            </p>
                        </div>

                        <div className="form-group" style={{ gridColumn: 'span 2' }}>
                            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <FileText size={14} /> REMARKS / NOTE
                            </label>
                            <textarea rows="3" name="note" className="form-control" value={formData.note} onChange={handleChange} placeholder="Enter details about this transaction..."></textarea>
                        </div>
                    </div>

                    <div className="ui-card-soft" style={{ padding: '10px 15px', display: 'flex', alignItems: 'center', gap: '10px', borderRadius: '6px', marginTop: '10px' }}>
                        <AlertCircle size={16} color="var(--primary)" />
                        <span style={{ fontSize: '13px', color: 'var(--danger)', fontWeight: '600' }}>Verify supplier and amount before posting to ledger.</span>
                    </div>

                    <div style={{ display: 'flex', gap: '15px', paddingTop: '20px', borderTop: '1px solid var(--border)', marginTop: '20px' }}>
                        <button type="button" onClick={() => navigate('/supplier-list')} className="btn" style={{ background: '#eee', color: 'var(--danger)', minWidth: '150px', fontWeight: 'bold' }}>
                            DISCARD
                        </button>
                        <button type="submit" disabled={isSubmitting || !formData.transaction_type} className="btn btn-primary" style={{ flex: 1, fontWeight: 'bold' }}>
                            {isSubmitting ? 'PROCESSING...' : isEditMode ? 'UPDATE RECORD' : 'POST PAYMENT'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SupplierPayment;