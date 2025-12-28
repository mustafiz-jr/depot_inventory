import React, { useState } from 'react';
import {
    Save, X, CreditCard, Calendar, FileText, Truck,
    ArrowLeft, CheckCircle2, AlertTriangle, Building2
} from 'lucide-react';
import SupplierList from './SupplierList';
const SupplierPayment = ({ suppliers, onSave, onCancel }) => {
    const [formData, setFormData] = useState({
        supplier_id: '',
        transaction_type: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'cash',
        amount: '',
        reference_no: '',
        note: ''
    });

    const [view, setView] = useState('supplierPayment');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.transaction_type) return;

        setIsSubmitting(true);
        // API Call Simulation
        setTimeout(() => {
            onSave(formData);
            setIsSubmitting(false);
        }, 800);
    };
    if (view === 'supplierList') {
        return (
            <div>
                <SupplierList />
            </div>
        )
    }
    return (
        <div className="mx-auto space-y-2 animate-in slide-in-from-bottom-4 duration-500">
            {/* Breadcrumb Navigation */}
            <button
                onClick={() => { setView('supplierList') }}
                className="flex items-center gap-2 text-sm font-black border border-[#07508f] rounded hover: hover:bg-[#07508f] hover:text-white p-2  tracking-[0.2em] transition-all"
            >
                <ArrowLeft size={14} strokeWidth={3} /> Return to suppliers
            </button>

            <div className="bg-white ">
                {/* Unified Form Header */}
                <div className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-[#F9FAFB]/50">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white text-[#8C322A] ">
                            <CreditCard size={24} strokeWidth={3} />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-slate-900  tracking-tighter">Supplier Disbursement</h3>
                            <p className="text-sm    tracking-[0.2em] mt-1">
                                Protocol: {formData.transaction_type || 'Awaiting Selection'}
                            </p>
                        </div>
                    </div>

                    {/* Entry Method Selector - Mandatory Selection */}
                    <div className="w-full md:w-72 space-y-2">
                        <label className="text-sm font-black   tracking-widest flex items-center gap-2">
                            <CheckCircle2 size={10} strokeWidth={3} /> Transaction Protocol
                        </label>
                        <select
                            required
                            className={`w-full  p-3 text-sm font-black border tracking-widest outline-none transition-all ${!formData.transaction_type
                                ? 'bg-[#FFF9E6] text-amber-700'
                                : 'bg-white text-slate-800 '
                                }`}
                            value={formData.transaction_type}
                            onChange={(e) => {
                                const type = e.target.value;
                                setFormData({
                                    ...formData,
                                    transaction_type: type,
                                    payment_method: type === 'payment' ? 'cash' : 'discount'
                                });
                            }}
                        >
                            <option value="">-- SELECT ENTRY METHOD --</option>
                            <option value="payment">SUPPLIER PAYMENT</option>
                            <option value="adjustment">LEDGER ADJUSTMENT</option>
                        </select>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">

                        {/* Supplier Entity Selection */}
                        <div className="space-y-2 col-span-2">
                            <label className="text-sm flex items-center gap-2">
                                <Truck size={12} strokeWidth={3} className="text-[#8C322A]" /> Target Vendor Account
                            </label>
                            <select
                                required
                                className="w-full bg-slate-50 p-3 text-xs font-black border tracking-widest outline-none transition-all"
                                value={formData.supplier_id}
                                onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                            >
                                <option value="">- SELECT REGISTERED SUPPLIER -</option>
                                {suppliers?.map(s => (
                                    <option key={s.id} value={s.id}>{s.organization_name} ({s.owner_name})</option>
                                ))}
                            </select>
                        </div>

                        {/* Payment Date */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">
                                <Calendar size={12} strokeWidth={3} /> Execution Date
                            </label>
                            <input
                                type="date"
                                required
                                className="w-full bg-slate-50 p-3 text-xs  border outline-none transition-all"
                                value={formData.payment_date}
                                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                            />
                        </div>

                        {/* Logic Selection */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">
                                <Building2 size={12} strokeWidth={3} /> Method / Logic
                            </label>
                            <select
                                className="w-full bg-slate-50 p-3 text-xs font-black border tracking-widest outline-none transition-all"
                                value={formData.payment_method}
                                onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
                            >
                                {formData.transaction_type === 'payment' ? (
                                    <>
                                        <option value="cash">Cash Liquidity</option>
                                        <option value="bank">Bank Wire Transfer</option>
                                        <option value="check">Cheque Disbursement</option>
                                        <option value="other">Other Transaction</option>
                                    </>
                                ) : (
                                    <>
                                        <option value="discount">Purchase Discount</option>
                                        <option value="other">Manual Ledger Correction</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Amount Entry */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">Transaction Amount (BDT)</label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2   text-xs">৳</span>
                                <input
                                    type="text"
                                    required
                                    placeholder="0.00"
                                    className="w-full bg-slate-50 p-3 pl-8 text-sm font-black border outline-none transition-all"
                                    value={formData.amount}
                                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Reference No */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">Voucher / Reference No</label>
                            <input
                                type="text"
                                placeholder="E.G. PV-772024"
                                className="w-full bg-slate-50 p-3 text-xs font-black border tracking-widest outline-none transition-all placeholder:"
                                value={formData.reference_no}
                                onChange={(e) => setFormData({ ...formData, reference_no: e.target.value })}
                            />
                        </div>

                        {/* Notes Area */}
                        <div className="space-y-2 col-span-2">
                            <label className="text-sm flex items-center gap-2">
                                <FileText size={12} strokeWidth={3} /> Internal Transaction Memo
                            </label>
                            <textarea
                                rows="3"
                                className="w-full bg-slate-50 p-4 text-xs   tracking-tight outline-none transition-all"
                                placeholder="PROVIDE AUDIT TRAIL DETAILS..."
                                value={formData.note}
                                onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                            ></textarea>
                        </div>
                    </div>

                    {/* Industrial Security Notice */}
                    <div className="bg-[#FFF8F7] p-2 flex items-start gap-1">
                        <AlertTriangle size={16} className="text-[#8C322A] mt-0.5" />
                        <p className="text-sm  tracking-tight leading-relaxed">
                            PROTOCOL NOTICE: This disbursement will be queued for <span className="text-slate-900 font-black  underline">Authorization</span>.
                            The transaction must be validated by a Manager or Administrator to reflect in the financial ledger.
                        </p>
                    </div>
                    <div
                        className='w-1/3 my-2 flex gap-4'
                    >
                        {/* Industrial Action Buttons */}
                        <button
                            type="submit"
                            disabled={isSubmitting || !formData.transaction_type}
                            className={`flex-1 rounded bg-[#07508f] hover:bg-[#014175] text-white py-2 font-black text-sm flex items-center justify-center gap-3 transition-all shadow-lg disabled:opacity-50`}
                        >
                            {isSubmitting ? 'Processing...' : (
                                !formData.transaction_type
                                    ? 'Select Method to Authorize'
                                    : <><Save size={18} strokeWidth={3} /> Post To Ledger</>
                            )}
                        </button>
                        <button
                            type="reset"
                            onClick={onCancel}
                            className="flex justify-center items-center px-12 hover:bg-red-400 border-red-500 border py-2 font-black text-sm  tracking-[0.3em] text-red-500 hover:text-white transition-all rounded"
                        >
                            Abort
                        </button>
                    </div>

                </form>
            </div>
        </div>
    );
};

export default SupplierPayment;