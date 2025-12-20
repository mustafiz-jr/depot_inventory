import React, { useState } from 'react';
import {
    Wallet,
    Calendar,
    Hash,
    FileText,
    ArrowUpCircle,
    ArrowDownCircle,
    CreditCard,
    Info,
    CheckCircle2,
    ArrowLeft
} from 'lucide-react';

import LoanList from './LoanList';

const LoanPayment = () => {
    const [view, setView] = useState('loanPayment');
    const [transactionType, setTransactionType] = useState('payment');
    const [paymentMethod, setPaymentMethod] = useState('Cash');

    if (view === 'loanList') {
        return (
            <div>
                <LoanList />
            </div>
        )
    }


    return (
        <div className=" mx-auto space-y-6">
            {/* Header Section */}
            <button
                onClick={() => { setView('loanList') }}
                className="flex items-center gap-2 text-[10px] font-black border border-[#07508f] rounded hover:font-bold hover:bg-[#07508f] hover:text-white p-2  tracking-[0.2em] transition-all"
            >
                <ArrowLeft size={14} strokeWidth={3} /> Return to Registry
            </button>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pl-4 py-1">
                <div>
                    <h2 className="text-xl md:text-2xl font-black text-slate-900  tracking-tighter ">Loan Transaction Terminal</h2>
                    <p className="text-[12px] md:text-xs    tracking-[0.3em]">Credit & Interest Management Protocol</p>
                </div>

                {/* Transaction Type Switcher */}
                <div className="flex bg-slate-200 p-1 rounded-sm gap-1">
                    <button
                        onClick={() => setTransactionType('payment')}
                        className={`flex items-center gap-2 px-4 py-2 text-[12px] font-black   transition-all ${transactionType === 'payment' ? 'bg-[#07508f] text-white shadow-md' : ' hover:'}`}
                    >
                        <ArrowDownCircle size={14} /> Receive Payment
                    </button>
                    <button
                        onClick={() => setTransactionType('interest')}
                        className={`flex items-center gap-2 px-4 py-2 text-[12px] font-black   transition-all ${transactionType === 'interest' ? 'bg-[#8C322A] text-white shadow-md' : ' hover:'}`}
                    >
                        <ArrowUpCircle size={14} /> Charge Interest
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Form Section */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white border border-[#F2EBD5] shadow-sm rounded-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-[#F2EBD5] bg-[#F9FAFB]">
                            <h3 className="text-xs font-black text-slate-800   flex items-center gap-2">
                                <CreditCard size={16} className="text-[#07508f]" /> Transaction Details
                            </h3>
                        </div>

                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Loan Selection */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">Select Loan Account</label>
                                <div className="relative">
                                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 " size={14} />
                                    <select className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-[#F2EBD5] text-xs  focus:ring-1 focus:ring-[#07508f] outline-none">
                                        <option>L-00254 - Rahman Ent.</option>
                                        <option>L-00289 - Karim & Sons</option>
                                    </select>
                                </div>
                            </div>

                            {/* Depot Selection */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">Depot Origin</label>
                                <select className="w-full px-4 py-2.5 bg-slate-50 border border-[#F2EBD5] text-xs  focus:ring-1 focus:ring-[#07508f] outline-none">
                                    <option>Main Warehouse</option>
                                    <option>Branch Depot 01</option>
                                </select>
                            </div>

                            {/* Amount */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">
                                    {transactionType === 'payment' ? 'Payment Amount' : 'Interest Amount'}
                                </label>
                                <div className="relative">
                                    <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 " size={14} />
                                    <input type="text" placeholder="0.00" className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#F2EBD5] text-xs font-black focus:border-[#07508f] outline-none" />
                                </div>
                            </div>

                            {/* Date */}
                            <div className="space-y-2">
                                <label className="text-sm flex items-center gap-2">Posting Date</label>
                                <div className="relative">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 " size={14} />
                                    <input type="date" className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#F2EBD5] text-xs  outline-none" />
                                </div>
                            </div>

                            {/* Payment Method - Only for Payments */}
                            {transactionType === 'payment' && (
                                <div className="space-y-2 md:col-span-2">
                                    <label className="text-sm flex items-center gap-2">
                                        Payment Method
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {['Cash', 'Bank', 'Cheque'].map(m => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setPaymentMethod(m)}
                                                className={`relative py-2 border text-[12px] font-black  transition-all flex items-center justify-center gap-2
                        ${paymentMethod === m
                                                        ? "border-[#07508f] bg-blue-50 text-[#07508f] ring-1 ring-[#07508f]"
                                                        : "border-[#F2EBD5]  hover:bg-slate-50"
                                                    }`}
                                            >
                                                {paymentMethod === m && <CheckCircle2 size={12} strokeWidth={3} />}
                                                {m}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Note */}
                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm flex items-center gap-2">Transaction Note</label>
                                <div className="relative">
                                    <FileText className="absolute left-3 top-3 " size={14} />
                                    <textarea rows="2" className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#F2EBD5] text-xs font-medium outline-none" placeholder="Enter remarks..."></textarea>
                                </div>
                            </div>
                        </div>

                        <div className="px-6 py-4 bg-slate-50 border-t border-[#F2EBD5] flex justify-end">
                            <button className={`px-8 py-3 text-[11px] font-black  tracking-[0.2em] text-white shadow-lg active:scale-95 transition-all ${transactionType === 'payment' ? 'bg-[#07508f] hover:bg-blue-900' : 'bg-[#8C322A] hover:bg-red-900'}`}>
                                Execute Transaction
                            </button>
                        </div>
                    </div>
                </div>

                {/* Info / Summary Section */}
                <div className="space-y-6">
                    <div className="bg-[#001e3970] text-white p-6 rounded-sm shadow-xl relative overflow-hidden">
                        <div className="absolute -right-4 -top-4 opacity-10">
                            <Wallet size={120} />
                        </div>
                        <p className="text-[9px] font-black  tracking-[0.3em] ">Current Outstanding</p>
                        <h4 className="text-3xl font-black mt-1  tracking-tighter">৳ 4,50,000.00</h4>

                        <div className="mt-6 space-y-3">
                            <div className="flex justify-between items-center text-[12px] border-b border-white/10 pb-2">
                                <span className="  ">Principal</span>
                                <span className="font-black ">৳ 4,00,000</span>
                            </div>
                            <div className="flex justify-between items-center text-[12px] border-b border-white/10 pb-2">
                                <span className="  ">Total Interest</span>
                                <span className="font-black  text-orange-400">৳ 50,000</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white border border-[#F2EBD5] p-6 rounded-sm">
                        <h4 className="text-[12px] font-black text-slate-800   mb-4 flex items-center gap-2">
                            <Info size={14} className="text-[#07508f]" /> System Audit
                        </h4>
                        <ul className="space-y-4">
                            {[
                                { label: 'Last Interest Applied', val: '12 Dec 2024' },
                                { label: 'Last Payment Received', val: '05 Dec 2024' },
                                { label: 'Loan Status', val: 'ACTIVE', color: 'text-emerald-600' }
                            ].map((item, i) => (
                                <li key={i} className="flex flex-col">
                                    <span className="text-[8px] font-black   ">{item.label}</span>
                                    <span className={`text-[11px]  ${item.color || ''}`}>{item.val}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoanPayment;