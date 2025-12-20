import React, { useState } from 'react';
import { Edit, Trash2, Plus, Search, DollarSign, Calendar, Building2, TrendingUp, Download, PieChart } from 'lucide-react';
import LoanForm from './LoanForm';

const LoanList = () => {
    const [isCreating, setIsCreating] = useState(false);
    const [editingLoan, setEditingLoan] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const [loans, setLoans] = useState([
        {
            id: 1,
            lender_name: "City Bank Ltd",
            lender_email: "loans@citybank.com",
            loan_amount: "500000.00",
            monthly_interest_percent: "1.5",
            yearly_interest_percent: "18.00",
            total_interest_amount: "90000.00",
            loan_period_months: 12,
            payment_date: "2024-01-20",
            depot_id: 101,
            note: "Capital investment loan"
        }
    ]);

    const handleDelete = (id) => {
        if (window.confirm("CRITICAL ACTION: Confirm permanent deletion of this loan record? This will affect liability reports.")) {
            setLoans(loans.filter(l => l.id !== id));
        }
    };

    if (isCreating || editingLoan) {
        return <LoanForm onCancel={() => { setIsCreating(false); setEditingLoan(null); }} onSave={() => { }} initialData={editingLoan} />;
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className=" mx-auto space-y-8">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Financial liabilities & loans</h2>
                        <p className="text-sm  mt-1">Managing capital debt and interest schedules for {loans.length} active facilities</p>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex items-center justify-center gap-2 border border-[#E9ECEF] bg-white  px-4 py-2.5 rounded-sm font-bold text-sm hover:bg-slate-50 transition-colors">
                            <Download size={18} /> Schedule export
                        </button>
                        <button onClick={() => setIsCreating(true)} className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-6 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow">
                            <Plus size={18} /> Record new loan
                        </button>
                    </div>
                </div>

                {/* Summary Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white border border-[#E9ECEF] p-5 rounded-sm flex items-center gap-4 shadow-sm">
                        <div className="p-3 bg-slate-50 text-[#07508f]"><DollarSign size={24} /></div>
                        <div>
                            <p className="text-[10px] font-bold   tracking-widest">Total principal</p>
                            <p className="text-xl font-black text-slate-900">৳{loans.reduce((acc, curr) => acc + parseFloat(curr.loan_amount), 0).toLocaleString()}</p>
                        </div>
                    </div>
                    <div className="bg-white border border-[#E9ECEF] p-5 rounded-sm flex items-center gap-4 shadow-sm">
                        <div className="p-3 bg-slate-50 text-blue-600"><TrendingUp size={24} /></div>
                        <div>
                            <p className="text-[10px] font-bold   tracking-widest">Total projected interest</p>
                            <p className="text-xl font-black text-slate-900">৳{loans.reduce((acc, curr) => acc + parseFloat(curr.total_interest_amount), 0).toLocaleString()}</p>
                        </div>
                    </div>
                    <div className="bg-white border border-[#E9ECEF] p-5 rounded-sm flex items-center gap-4 shadow-sm">
                        <div className="p-3 bg-slate-50 text-[#1A2E40]"><PieChart size={24} /></div>
                        <div>
                            <p className="text-[10px] font-bold   tracking-widest">Avg. annual rate</p>
                            <p className="text-xl font-black text-slate-900">18.00%</p>
                        </div>
                    </div>
                </div>

                {/* Filter & Search */}
                <div className="bg-white border border-[#E9ECEF] p-4 rounded-sm flex items-center gap-4 shadow-sm">
                    <Search className="" size={18} />
                    <input
                        type="text"
                        placeholder="Search by bank or lender name..."
                        className="w-full outline-none text-sm  bg-transparent"
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Loan Table */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Lender identity</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Principal amount</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Rate structure</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Maturity & timeline</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loans
                                    .filter(l => l.lender_name.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((loan) => (
                                        <tr key={loan.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-5">
                                                <div className="font-bold text-slate-900 text-sm">{loan.lender_name}</div>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[10px] font-bold bg-slate-100  px-1.5 py-0.5 rounded-sm  tracking-tighter">
                                                        Depot {loan.depot_id}
                                                    </span>
                                                    <span className="text-xs  truncate">{loan.lender_email}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="font-black text-[#07508f] text-base">৳{parseFloat(loan.loan_amount).toLocaleString()}</div>
                                                <div className="text-[10px]  font-bold  tracking-tight mt-0.5">Capital principal</div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-center gap-2 text-xs font-bold ">
                                                        <span className="w-4 ">M:</span> {loan.monthly_interest_percent}%
                                                    </div>
                                                    <div className="flex items-center gap-2 text-xs font-bold text-[#1A2E40]">
                                                        <span className="w-4 ">Y:</span> {loan.yearly_interest_percent}%
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-2 font-bold  text-sm">
                                                    <Calendar size={14} className="" />
                                                    {new Date(loan.payment_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                </div>
                                                <div className="text-[11px]  mt-1 italic">
                                                    Term duration: {loan.loan_period_months} months
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end items-center gap-4">
                                                    <button
                                                        onClick={() => setEditingLoan(loan)}
                                                        className="text-xs font-bold text-[#07508f] hover:underline underline-offset-4"
                                                    >
                                                        Review
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(loan.id)}
                                                        className="p-2  hover:text-[#1A2E40] transition-colors"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-blue-50/50 border border-blue-100 p-4 flex items-start gap-3 rounded-sm">
                    <TrendingUp size={18} className="text-blue-500 mt-0.5" />
                    <div>
                        <p className="text-xs font-bold text-blue-900">Amortization warning</p>
                        <p className="text-[11px] text-blue-700/80 leading-relaxed mt-0.5">
                            Interest calculations shown are static projections. Actual monthly repayments may vary based on bank-specific compounding rules or fluctuating base rates.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoanList;