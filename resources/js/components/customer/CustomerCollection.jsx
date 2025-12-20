import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Save, X, DollarSign, Calendar, FileText, User,
    ArrowLeft, CheckCircle2, AlertCircle, Building2
} from 'lucide-react';

const CustomerCollection = ({ customers, onSave, onCancel }) => {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        customer_id: '',
        transaction_type: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'cash',
        amount: '',
        reference_no: '',
        note: ''
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);


        setTimeout(() => {

            console.log("Data Saved:", formData);
            setIsSubmitting(false);


            navigate('/customer-list');
        }, 800);
    };

    return (
        <div className="mx-auto space-y-2 animate-in slide-in-from-bottom-4 duration-500">

            <button
                onClick={() => navigate('/customer-list')}
                className="flex items-center gap-2 text-[10px] font-black border border-[#07508f] rounded hover:font-bold hover:bg-[#07508f] hover:text-white p-2 tracking-[0.2em] transition-all"
            >
                <ArrowLeft size={14} strokeWidth={3} /> Return to registry
            </button>

            <div className="bg-white">
                {/* Form Header */}
                <div className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-[#F9FAFB]/50">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white text-[#07508f] shadow-sm">
                            <DollarSign size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-slate-900 tracking-tighter">Customer Ledger Entry</h3>
                            <p className="text-[9px] font-bold tracking-[0.2em] mt-1"> Protocol: {formData.transaction_type || 'N/A'}</p>
                        </div>
                    </div>

                    {/* Mode Toggle Switch */}
                    <div className="w-full md:w-72 space-y-2">
                        <label className="text-sm flex items-center gap-2">
                            <CheckCircle2 size={12} strokeWidth={3} className="text-[#07508f]" /> Transaction Type
                        </label>
                        <select
                            required
                            className={`w-full p-3 text-[10px] font-black border tracking-widest outline-none transition-all ${formData.transaction_type === ''
                                ? 'bg-[#FFF9E6] border-[#F2EBD5] text-amber-700'
                                : 'bg-slate-50 border-[#F2EBD5] text-slate-800'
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
                            <option value="">-- SELECT TRANSACTION TYPE --</option>
                            <option value="payment">CUSTOMER COLLECTION</option>
                            <option value="adjustment">LEDGER ADJUSTMENT</option>
                        </select>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">

                        {/* Customer Selection */}
                        <div className="space-y-2 col-span-2">
                            <label className="text-sm flex items-center gap-2">
                                <User size={12} strokeWidth={3} className="text-[#07508f]" /> Select Customer Account
                            </label>
                            <select
                                required
                                className="w-full bg-slate-50 p-3 text-xs font-black border tracking-widest outline-none transition-all"
                                value={formData.customer_id}
                                onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                            >
                                <option value="">- SELECT ENTITY FROM REGISTRY -</option>
                                {customers?.map(c => (
                                    <option key={c.id} value={c.id}>{c.organization_name} ({c.owner_name})</option>
                                ))}
                            </select>
                        </div>

                        {/* Transaction Date */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">
                                <Calendar size={12} strokeWidth={3} /> Execution Date
                            </label>
                            <input
                                type="date"
                                required
                                className="w-full bg-slate-50 border p-3 text-xs font-bold outline-none focus:border-[#07508f] transition-all"
                                value={formData.payment_date}
                                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                            />
                        </div>

                        {/* Payment/Adjustment Method */}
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
                                        <option value="cash">Cash Settlement</option>
                                        <option value="bank">Bank Transfer</option>
                                        <option value="check">Cheque Deposit</option>
                                        <option value="other">Other Liquidity</option>
                                    </>
                                ) : (
                                    <>
                                        <option value="discount">Sales Discount</option>
                                        <option value="other">Manual Correction</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Amount */}
                        <div className="space-y-2">
                            <label className="text-sm flex items-center gap-2">Transaction Amount (BDT)</label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-xs">৳</span>
                                <input
                                    type="text"
                                    required
                                    placeholder="0.00"
                                    className="w-full bg-slate-50 border p-3 pl-8 text-sm font-black outline-none focus:border-[#07508f] transition-all"
                                    value={formData.amount}
                                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Reference No */}
                        <div className="space-y-2">
                            <label className="text-[10px] font-black tracking-widest">Reference / Voucher No</label>
                            <input
                                type="text"
                                placeholder="E.G. VCH-99210"
                                className="w-full bg-slate-50 border p-3 text-xs font-black tracking-widest outline-none focus:border-[#07508f] transition-all"
                                value={formData.reference_no}
                                onChange={(e) => setFormData({ ...formData, reference_no: e.target.value })}
                            />
                        </div>

                        {/* Notes */}
                        <div className="space-y-2 col-span-2">
                            <label className="text-sm flex items-center gap-2">
                                <FileText size={12} strokeWidth={3} /> Internal Memo / Note
                            </label>
                            <textarea
                                rows="3"
                                className="w-full bg-slate-50 border p-4 text-xs font-bold tracking-tight outline-none focus:border-[#07508f] transition-all"
                                placeholder="PROVIDE TRANSACTION JUSTIFICATION..."
                                value={formData.note}
                                onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                            ></textarea>
                        </div>
                    </div>

                    {/* Status Alert */}
                    <div className="bg-[#FFF8F7] p-2 flex items-start gap-1">
                        <AlertCircle size={16} className="text-[#07508f] mt-0.5" />
                        <p className="text-[10px] font-bold tracking-tight leading-relaxed">
                            PROTOCOL NOTICE: This transaction will be marked as <span className="text-slate-900 font-black italic">"Pending Approval"</span>.
                            Authorized personnel (Manager/Admin) must verify this entry to reflect in the final ledger.
                        </p>
                    </div>

                    {/* Form Actions */}
                    <div className="w-1/3 my-2 p-0 flex gap-4">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex-1 rounded bg-[#07508f] hover:bg-[#014175] text-white py-2 font-black text-[12px] flex items-center justify-center gap-3 transition-all shadow-lg disabled:opacity-50"
                        >
                            {isSubmitting ? 'Processing...' : <><Save size={18} strokeWidth={3} /> Post to Ledger</>}
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/customer-list')}
                            className="flex justify-center items-center px-12 hover:bg-red-400 border-red-500 border py-2 font-black text-[9px] tracking-[0.3em] text-red-500 hover:text-white transition-all rounded"
                        >
                            <X size={16} strokeWidth={3} /> Abort
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CustomerCollection;