import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    Save, X, DollarSign, Calendar, FileText, User, Search,
    ArrowLeft, CheckCircle2, AlertCircle, Building2, Hash
} from 'lucide-react';
import Input from '../form/Input';

const SupplierPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    const [suppliers, setSuppliers] = useState([]);
    const [filteredSuppliers, setFilteredSuppliers] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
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
                setSuppliers(supRes.data);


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
                    setSearchTerm(data.supplier?.company_name || '');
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

    const numberToWords = (num) => {
        if (!num || isNaN(num) || num == 0) return "";
        const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        const formatHundreds = (n) => {
            let str = '';
            if (n > 99) { str += a[Math.floor(n / 100)] + 'Hundred '; n %= 100; }
            if (n > 0) {
                if (str !== '') str += 'and ';
                if (n < 20) str += a[n];
                else str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
            }
            return str;
        };
        let n = parseInt(num);
        let str = '';
        const units = [{ label: 'Trillion ', val: 1000000000000 }, { label: 'Billion ', val: 1000000000 }, { label: 'Million ', val: 1000000 }, { label: 'Thousand ', val: 1000 }];
        for (let unit of units) { if (n >= unit.val) { str += formatHundreds(Math.floor(n / unit.val)) + unit.label; n %= unit.val; } }
        str += formatHundreds(n);
        return str.trim() + " Taka Only";
    };

    const formatCurrency = (num) => {
        if (!num) return "";
        let n = num.toString();
        let lastThree = n.substring(n.length - 3);
        let otherNumbers = n.substring(0, n.length - 3);
        if (otherNumbers !== '') { return otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree; }
        return lastThree;
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [dropdownRef]);

    const fetchPresentBalance = async (supplierId) => {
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

    const handleSearch = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        setShowDropdown(true);
        const filtered = suppliers.filter(s =>
            s.name.toLowerCase().includes(value.toLowerCase()) ||
            s.phone?.toLowerCase().includes(value.toLowerCase())
        );
        setFilteredSuppliers(filtered);
    };

    const selectSupplier = (supplier) => {
        setFormData(prev => ({
            ...prev,
            supplier_id: supplier.id,
            supplier_name: supplier.company_name,
            depot_id: supplier.depot_id
        }));
        setSearchTerm(supplier.company_name);
        setShowDropdown(false);
        fetchPresentBalance(supplier.id);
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
            confirmButtonColor: "#07508f",
            cancelButtonColor: "#d33",
            cancelButtonText: 'Cancel',
            confirmButtonText: isEditMode ? 'Yes, Update' : 'Yes, Confirm!'
        });

        if (!result.isConfirmed) return;
        setIsSubmitting(true);

        let endpoint = '';
        if (isEditMode) {
            endpoint = formData.transaction_type === 'payment'
                ? `/api/supplier-payment-update/${id}`
                : `/api/supplier-adjustment-update/${id}`;
        } else {
            endpoint = formData.transaction_type === 'payment'
                ? '/api/supplier-ledger-payment'
                : '/api/supplier-ledger-adjustment';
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
                navigate('/supplier-list');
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

    const highlightMatch = (text, query) => {
        if (!query) return text;
        const parts = text.split(new RegExp(`(${query})`, 'gi'));
        return parts.map((part, i) =>
            part.toLowerCase() === query.toLowerCase() ?
                <span key={i} className="underline">{part}</span> : part
        );
    };

    return (
        <div className="mx-auto animate-in slide-in-from-bottom-4 duration-500 pt-2">
            <div className="flex flex-col items-center justify-center p-3 md:flex-row md:justify-between">
                <button onClick={() => navigate('/supplier-list')} className="text-sm text-[#07508f] mb-6 flex items-center gap-1 hover:underline">
                    <ArrowLeft size={14} strokeWidth={3} /> Back to Supplier List
                </button>
                <div className="text-right">
                    <h3 className="text-xl font-black text-slate-900 leading-none">
                        {isEditMode ? 'Edit Supplier Payment' : 'Supplier Ledger Posting'}
                    </h3>
                </div>
            </div>

            <div className=" overflow-hidden ">
                <div className="p-3 flex flex-col items-center justify-center gap-4 md:flex-row md:justify-start md:gap-20 bg-[#F9FAFB]/50 w-full">
                    <div className="space-y-1 w-full md:w-[50%]">
                        <label className="text-sm font-black text-slate-700 flex items-center gap-2">
                            <CheckCircle2 size={12} strokeWidth={3} className="text-[#07508f]" />Select Entry Type
                        </label>
                        <select
                            required
                            className={`w-[80%] mx-auto md:w-full p-2.5 text-[10px] md:text-xs font-black border outline-none transition-all rounded-sm ${!formData.transaction_type ? 'bg-red-50 text-red-600' : 'bg-slate-200 '}`}
                            value={formData.transaction_type}
                            onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value, payment_method: e.target.value === 'payment' ? 'cash' : 'other' })}
                        >
                            <option value="">-- CHOOSE ENTRY TYPE --</option>
                            <option value="payment">SUPPLIER PAYMENT</option>
                            <option value="adjustment">LEDGER ADJUSTMENT</option>
                        </select>
                    </div>
                    <div className="text-right">
                        <label className="text-sm font-black text-slate-500 ">Current Payable</label>
                        <div className="flex items-center justify-end gap-2">
                            {isBalanceLoading ? (
                                <span className="text-xs text-blue-500 animate-pulse ">Checking...</span>
                            ) : presentBalance !== null ? (
                                <div className="flex flex-col items-end">
                                    <h1 className={`text-xl font-black leading-none ${presentBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                        {Math.abs(presentBalance).toLocaleString()} <span className="text-xs">TK</span>
                                    </h1>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full mt-1 ${presentBalance > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                        {presentBalance > 0 ? 'DUE PAYABLE' : 'ADVANCE PAID'}
                                    </span>
                                </div>
                            ) : (
                                <h1 className="text-xl font-black text-slate-300">0.00</h1>
                            )}
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="px-3 py-1 space-y-2">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="w-full space-y-1 lg:col-span-2 relative" ref={dropdownRef}>
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <User size={12} strokeWidth={3} className="text-[#07508f]" /> Search & Select Supplier
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={isLoading ? "Loading..." : "Type Supplier name or phone..."}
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
                                    {(searchTerm === '' ? suppliers : filteredSuppliers).map(s => (
                                        <div
                                            key={s.id}
                                            onClick={() => selectSupplier(s)}
                                            className="p-3 text-xs cursor-pointer hover:bg-slate-50 border-b border-slate-50 last:border-0 flex flex-col"
                                        >
                                            <span className="font-black text-slate-700">{highlightMatch(s.company_name, searchTerm)}</span>
                                            <span className="text-[10px] text-slate-500">Phone: {highlightMatch(s.phone || 'N/A', searchTerm)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className='w-full'>
                            <Input label="Payment Date" name="payment_date" type="date" icon={Calendar} value={formData.payment_date} onChange={handleChange} required />
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <Building2 size={12} strokeWidth={3} className="text-[#07508f]" /> Payment Method
                            </label>
                            <select name="payment_method" className="w-full bg-white border border-[#E9ECEF] p-2.5 text-xs font-black outline-none rounded-sm" value={formData.payment_method} onChange={handleChange}>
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

                        <div className="space-y-1">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <DollarSign size={12} strokeWidth={3} className="text-[#07508f]" /> Amount (BDT)
                            </label>
                            <input
                                type="text"
                                name="amount"
                                placeholder="0.00"
                                className="w-full bg-white border border-[#E9ECEF] p-2.5 outline-none focus:border-[#07508f] transition-all rounded-sm font-black text-lg"
                                value={formatCurrency(formData.amount)}
                                onChange={handleChange}
                                onInput={(e) => e.target.value = e.target.value.replace(/[^0-9]/g, '')}
                                required
                            />
                        </div>

                        <div className='pt-3 lg:pt-8'>
                            <p className="text-lg text-slate-800 animate-in fade-in italic">
                                ..  {formData.amount && (
                                    <span>{numberToWords(formData.amount)}</span>
                                )}
                            </p>
                        </div>

                        <div className="flex flex-col space-y-1 lg:col-span-2">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <FileText size={12} strokeWidth={3} className="text-[#07508f]" /> Remarks / Note
                            </label>
                            <textarea rows="4" name="note" className="w-full border border-[#E9ECEF] p-3 text-xs outline-none focus:border-[#07508f] rounded-sm" value={formData.note} onChange={handleChange} placeholder="Enter details about this transaction..."></textarea>
                        </div>
                    </div>

                    <div className={`p-1 border flex items-start gap-3 rounded-sm ${formData.transaction_type === 'payment' ? 'bg-blue-50 border-blue-100' : 'bg-amber-50 border-amber-100'}`}>
                        <AlertCircle size={18} className="text-[#07508f] mt-0.5" />
                        <p className="text-red-600 text-sm ">Verify supplier and amount before posting to ledger.</p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        <button type="button" onClick={() => navigate('/supplier-list')} className="px-8 bg-white border-red-200 border py-3 font-black text-xs text-red-500 rounded-sm">DISCARD</button>
                        <button type="submit" disabled={isSubmitting || !formData.transaction_type} className="flex-1 bg-[#07508f] text-white py-3 font-black text-xs rounded-sm">
                            {isSubmitting ? 'Processing...' : isEditMode ? 'Update Record' : 'Post Payment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SupplierPayment;