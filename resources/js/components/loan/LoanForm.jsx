import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, User, Mail, DollarSign, Percent, Calendar, FileText, Building2, Hash, Calculator } from 'lucide-react';

const LoanForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        depot_id: '',
        lender_name: '',
        lender_email: '',
        loan_amount: '',
        monthly_interest_percent: '',
        yearly_interest_percent: '',
        total_interest_amount: '',
        loan_period_months: '',
        payment_date: '',
        note: ''
    });

    useEffect(() => {
        if (initialData) setFormData(initialData);
    }, [initialData]);

    // Automatic Interest Calculation Logic
    useEffect(() => {
        const amount = parseFloat(formData.loan_amount) || 0;
        const yearlyRate = parseFloat(formData.yearly_interest_percent) || 0;
        const months = parseInt(formData.loan_period_months) || 0;

        if (amount > 0 && yearlyRate > 0) {
            const monthlyRate = (yearlyRate / 12).toFixed(2);
            const totalInterest = ((amount * (yearlyRate / 100)) / 12 * months).toFixed(2);

            setFormData(prev => ({
                ...prev,
                monthly_interest_percent: monthlyRate,
                total_interest_amount: totalInterest
            }));
        }
    }, [formData.loan_amount, formData.yearly_interest_percent, formData.loan_period_months]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className="mx-auto space-y-8">

                {/* Navigation Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button onClick={onCancel} className="flex items-center gap-2  hover:text-[#07508f] font-bold text-sm transition-colors group">
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to liability list
                    </button>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                        {initialData ? 'Update financial facility' : 'Record new capital loan'}
                    </h2>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <form onSubmit={handleSubmit} className="p-8 space-y-10">

                        {/* Section 1: Lender Identity */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <User size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Lender & Entity Details</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Lender Name *</label>
                                    <input name="lender_name" required value={formData.lender_name} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm"
                                        placeholder="e.g. Standard Chartered Bank" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Official Email</label>
                                    <div className="relative">
                                        <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="lender_email" type="email" value={formData.lender_email} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm"
                                            placeholder="contact@bank.com" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Associated Depot *</label>
                                    <div className="relative">
                                        <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="depot_id" type="text" required value={formData.depot_id} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm" />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Section 2: Loan Terms */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <Calculator size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Facility Terms & Duration</h3>
                            </div>
                            <div className="bg-[#FBFBFB] p-6 rounded-sm border border-[#E9ECEF] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Loan Principal *</label>
                                    <input name="loan_amount" type="text" step="0.01" required value={formData.loan_amount} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-black text-[#07508f]" placeholder="0.00" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Yearly Interest (%)</label>
                                    <input name="yearly_interest_percent" type="text" step="0.01" required value={formData.yearly_interest_percent} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-bold text-[#1A2E40]" placeholder="0.00" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Term (Months)</label>
                                    <input name="loan_period_months" type="text" required value={formData.loan_period_months} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-bold" placeholder="e.g. 12" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Payment Start Date</label>
                                    <input name="payment_date" type="date" required value={formData.payment_date} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm" />
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Projections & Documentation */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <FileText size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Financial Projections & Notes</h3>
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <div className="space-y-4 bg-slate-50 p-6 border-l-4 border-[#07508f]">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold  ">Monthly Interest Rate</span>
                                        <span className="text-sm font-black text-slate-900">{formData.monthly_interest_percent}%</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t ">
                                        <span className="text-xs font-bold  ">Total Interest Liability</span>
                                        <span className="text-lg font-black text-[#1A2E40]">৳{formData.total_interest_amount}</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Remarks / Purpose of Loan</label>
                                    <textarea name="note" rows="3" value={formData.note} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm resize-none"
                                        placeholder="Enter details regarding the use of funds or collateral..."></textarea>
                                </div>
                            </div>
                        </section>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t ">
                            <button type="button" onClick={onCancel} className="flex-1 flex items-center justify-center gap-2 px-6 py-3 border border-[#E9ECEF]  rounded-sm hover:bg-slate-50 font-bold text-sm transition-all">
                                <XCircle size={18} /> Discard changes
                            </button>
                            <button type="submit" className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d] font-bold text-sm shadow-sm transition-all">
                                <Save size={18} /> {initialData ? 'Update liability record' : 'Authenticate & save loan'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default LoanForm;