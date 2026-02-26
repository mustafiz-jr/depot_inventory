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
            {/* Page Header Area */}
            <div className="page-header">
                <div>
                    <button onClick={() => navigate('/customer-list')} className="logout-btn" style={{ padding: 0, display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: 'bold' }}>
                        <ArrowLeft size={14} /> Back to Customer List
                    </button>
                    <h1 className="text-title" style={{ marginTop: '5px' }}>
                        {isEditMode ? 'Edit Customer Posting' : 'Customer Ledger Posting'}
                    </h1>
                </div>
            </div>

            <div className="">
                {/* Entry Type & Balance Section */}
                <div className="" style={{ padding: '1rem', borderRadius: '', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ minWidth: '300px', marginBottom: 0 }}>
                        <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <CheckCircle2 size={14} /> ENTRY TYPE
                        </label>
                        <select
                            required
                            className="form-control"
                            style={{ fontWeight: 'bold', border: !formData.transaction_type ? '1px solid var(--danger)' : '' }}
                            value={formData.transaction_type}
                            onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value })}
                        >
                            <option value="">-- CHOOSE ENTRY TYPE --</option>
                            <option value="payment">CUSTOMER COLLECTION</option>
                            <option value="adjustment">LEDGER ADJUSTMENT</option>
                        </select>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                        <span className="text-small" style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>Present Balance</span>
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
                                        {presentBalance > 0 ? 'DUE / RECEIVABLE' : 'ADVANCE / BALANCE'}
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
                            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Building2 size={14} /> PAYMENT METHOD
                            </label>
                            <select name="payment_method" className="form-control" value={formData.payment_method} onChange={handleChange}>
                                {formData.transaction_type === 'payment' ? (
                                    <>
                                        <option value="cash">Hand Cash</option>
                                        <option value="bank">Bank Payment</option>
                                        <option value="check">Cheque Clearance</option>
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
                            className=" " // Custom size apply korar jonno
                        />

                        <div className="form-group" style={{ display: 'flex', alignItems: 'center' }}>
                            <p className="text-muted" style={{ fontStyle: 'italic', fontWeight: '600', color: 'var(--primary)' }}>
                                {formData.amount && ` ${numberToWords(formData.amount)}`}
                            </p>
                        </div>

                        <div className="form-group" style={{ gridColumn: 'span 2' }}>
                            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <FileText size={14} /> REMARKS / NOTE
                            </label>
                            <textarea rows="3" name="note" className="form-control" value={formData.note} onChange={handleChange} placeholder="Enter any specific details here..."></textarea>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '15px', paddingTop: '20px', borderTop: '1px solid var(--border)', marginTop: '20px' }}>
                        <button type="button" onClick={() => navigate('/customer-list')} className="btn" style={{ background: '#eee', color: '#666', minWidth: '150px' }}>
                            DISCARD
                        </button>
                        <button type="submit" disabled={isSubmitting || !formData.transaction_type} className="btn btn-primary" style={{ flex: 1 }}>
                            {isSubmitting ? 'Processing...' : isEditMode ? 'UPDATE RECORD' : 'POST PAYMENT'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CustomerCollection;