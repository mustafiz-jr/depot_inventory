import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, XCircle, User, Mail, Building2, FileText, Calculator, Calendar } from 'lucide-react';

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [depots, setDepots] = useState([]);

    const userName = localStorage.getItem("user_name");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const [formData, setFormData] = useState({
        lender_name: '',
        lender_email: '',
        principal_amount: '',
        annual_interest_rate: '',
        loan_duration_value: '',
        loan_duration_unit: 'months',
        repayment_schedule: 'monthly',
        disbursement_date: '',
        internal_note: '',
        depot_id: ''
    });

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) fetchLoanDetails();
    }, [id]);

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depots-list');
            setDepots(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchLoanDetails = async () => {
        try {
            const res = await axios.get(`/api/loans/${id}`);
            setFormData(res.data);
        } catch (err) { console.error(err); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const url = id ? `/api/loan-update/${id}` : '/api/loan-store';
            const method = id ? 'put' : 'post';
            await axios[method](url, formData);
            alert(id ? "Updated Successfully" : "Loan Created Successfully!");
            navigate('/loan-list');
        } catch (error) {
            alert(error.response?.data?.message || "Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 md:p-4">
            <div className=" mx-auto">
                <button onClick={() => navigate('/loan-list')} className="flex items-center gap-2 text-slate-500 hover:text-[#07508f] mb-6 transition-colors font-medium">
                    <ArrowLeft size={18} /> Back to Loans
                </button>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <div className="bg-[#07508f] p-3 text-white">
                        <h1 className="text-xl  tracking-tight">{id ? 'EDIT LIABILITY RECORD' : 'NEW LOAN AUTHENTICATION'}</h1>
                        <p className="text-blue-100 text-xs mt-1">N.B: Reference number will be auto-generated upon saving.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-4 space-y-8">
                        {/* Section 1: Entity & Location */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Building2 size={18} /> <h2 className="text-sm font-black ">Entity & Location</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-1 gap-3">
                                <div>
                                    <label className="block text-sm font-black text-slate-500  mb-2">Lender Name</label>
                                    <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                        value={formData.lender_name} onChange={(e) => setFormData({ ...formData, lender_name: e.target.value })} />
                                </div>
                                {isSuperAdmin ? (
                                    <div>
                                        <label className=" block text-sm font-black text-slate-500  mb-2">Select Depot</label>
                                        <select required className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                            value={formData.depot_id} onChange={(e) => setFormData({ ...formData, depot_id: e.target.value })}>
                                            <option value="">Choose Depot</option>
                                            {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                        </select>
                                    </div>
                                ) : (
                                    <div>
                                        {/* <label className="block text-sm font-black text-slate-500  mb-2">Your Depot</label>
                                        <input disabled type="text" className="w-full px-4 py-3 bg-slate-100 border border-[#E9ECEF] rounded-sm text-sm text-slate-500" value="Locked to your assigned depot" /> */}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Section 2: Financial Terms */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calculator size={18} /> <h2 className="text-sm font-black ">Financial Terms</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-sm font-black text-slate-500  mb-2">Principal Amount</label>
                                    <input required type="number" className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm "
                                        value={formData.principal_amount} onChange={(e) => setFormData({ ...formData, principal_amount: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-black text-slate-500  mb-2">Annual Interest (%)</label>
                                    <input required type="number" step="0.01" className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                        value={formData.annual_interest_rate} onChange={(e) => setFormData({ ...formData, annual_interest_rate: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-black text-slate-500  mb-2">Repayment Cycle</label>
                                    <select className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                        value={formData.repayment_schedule} onChange={(e) => setFormData({ ...formData, repayment_schedule: e.target.value })}>
                                        <option value="monthly">Monthly</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="daily">Daily</option>
                                        <option value="one_time">One Time</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Timeline */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calendar size={18} /> <h2 className="text-sm font-black ">Timeline & Tenure</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <label className="block text-sm font-black text-slate-500  mb-2">Duration</label>
                                        <input required type="number" className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                            value={formData.loan_duration_value} onChange={(e) => setFormData({ ...formData, loan_duration_value: e.target.value })} />
                                    </div>
                                    <div className="w-32">
                                        <label className="block text-sm font-black text-slate-500  mb-2">Unit</label>
                                        <select className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                            value={formData.loan_duration_unit} onChange={(e) => setFormData({ ...formData, loan_duration_unit: e.target.value })}>
                                            <option value="months">Months</option>
                                            <option value="years">Years</option>
                                            <option value="days">Days</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-black text-slate-500  mb-2">Disbursement Date</label>
                                    <input required type="date" className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                        value={formData.disbursement_date} onChange={(e) => setFormData({ ...formData, disbursement_date: e.target.value })} />
                                </div>
                            </div>
                        </section>

                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-slate-100">
                            <button type="button" onClick={() => navigate('/loan-list')} className="flex-1 py-4 border border-[#E9ECEF] text-sm  text-slate-600 hover:bg-slate-50">DISCARD</button>
                            <button type="submit" disabled={submitting} className="flex-1 py-4 bg-[#07508f] text-white text-sm  hover:bg-[#053d6d] disabled:bg-slate-300">
                                {submitting ? 'PROCESSING...' : id ? 'UPDATE LOAN' : 'SAVE LOAN RECORD'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div >
    );
};

export default LoanForm;