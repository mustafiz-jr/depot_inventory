import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calculator, Calendar, FileText } from 'lucide-react';
import SweetAlert from '../form/SweetAlert';
import Input from '../form/Input';

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [depots, setDepots] = useState([]);
    const [calculatedTotal, setCalculatedTotal] = useState(0);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const initialFormState = {
        lender_name: '',
        lender_email: '',
        principal_amount: '',
        annual_interest_rate: '',
        interest_type: 'flat',
        loan_duration_value: '',
        loan_duration_unit: 'months',
        repayment_schedule: 'monthly',
        disbursement_date: new Date().toISOString().split('T')[0],
        internal_note: '',
        depot_id: ''
    };

    const [formData, setFormData] = useState(initialFormState);

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) {
            fetchLoanDetails();
        }
    }, [id, isSuperAdmin]);

    // Live Total Calculation Logic
    useEffect(() => {
        const principal = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const duration = parseFloat(formData.loan_duration_value) || 0;

        if (principal > 0 && rate >= 0) {
            let years = 0;
            if (formData.loan_duration_unit === 'years') years = duration;
            else if (formData.loan_duration_unit === 'months') years = duration / 12;
            else years = duration / 365;

            const interest = (principal * rate * years) / 100;
            setCalculatedTotal(principal + interest);
        } else {
            setCalculatedTotal(0);
        }
    }, [formData.principal_amount, formData.annual_interest_rate, formData.loan_duration_value, formData.loan_duration_unit]);

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depot-list');
            setDepots(res.data.data || res.data || []);
        } catch (err) {
            console.error("Depot fetching failed:", err);
        }
    };

    const fetchLoanDetails = async () => {
        try {
            const res = await axios.get(`/api/loan-show/${id}`);
            const data = res.data.data || res.data;
            setFormData({
                ...data,
                disbursement_date: data.disbursement_date ? data.disbursement_date.split('T')[0] : ''
            });
        } catch (err) {
            SweetAlert.error("Error", "Could not fetch loan details!");
            navigate('/loan-list');
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await SweetAlert.confirm(
            id ? "Update Record?" : "Save New Loan?",
            "Are you sure you want to proceed?"
        );

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                const url = id ? `/api/loan-update/${id}` : '/api/loan-store';
                const method = id ? 'put' : 'post';
                await axios[method](url, formData);

                SweetAlert.success('Success', id ? 'Loan updated!' : 'Loan created!');
                navigate('/loan-list');
            } catch (error) {
                SweetAlert.error("Failed", error.response?.data?.message || "Operation failed.");
            } finally {
                setSubmitting(false);
            }
        }
    };

    return (
        <div className="p-4">
            <div className="">
                <button onClick={() => navigate('/loan-list')} className="back-btn">
                    <ArrowLeft size={18} /> Back to Loans
                </button>

                <h1 className="text-2xl font-bold text-slate-800">{id ? 'Edit Loan Liability' : 'New Loan Authentication'}</h1>

                <form onSubmit={handleSubmit} className="space-y-2">
                    {/* Entity Section */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-primary border-b pb-2">
                            <Building2 size={20} />
                            <h2 className="font-bold uppercase tracking-wider text-sm">Entity Details</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input label="Lender Name" name="lender_name" value={formData.lender_name} onChange={handleChange} required />
                            <Input label="Lender Email" name="lender_email" type="email" value={formData.lender_email} onChange={handleChange} />
                            {isSuperAdmin && (
                                <div className="md:col-span-2">
                                    <label className="text-xs font-bold mb-2 block">Select Depot</label>
                                    <select name="depot_id" className="form-control" value={formData.depot_id} onChange={handleChange} required>
                                        <option value="">Choose Depot</option>
                                        {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                    </select>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Financial Section */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-primary border-b pb-2">
                            <Calculator size={20} />
                            <h2 className="font-bold uppercase tracking-wider text-sm">Financial Terms</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input label="Principal Amount" name="principal_amount" type="number" value={formData.principal_amount} onChange={handleChange} required />
                            <Input label="Annual Interest (%)" name="annual_interest_rate" type="number" step="0.01" value={formData.annual_interest_rate} onChange={handleChange} required />

                            <div>
                                <label className="text-xs font-bold mb-2 block">Interest Method</label>
                                <select name="interest_type" className="form-control" value={formData.interest_type} onChange={handleChange}>
                                    <option value="flat">Flat Rate</option>
                                    <option value="reducing">Reducing Balance</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-xs font-bold mb-2 block">Repayment Schedule</label>
                                <select name="repayment_schedule" className="form-control" value={formData.repayment_schedule} onChange={handleChange}>
                                    <option value="monthly">Monthly</option>
                                    <option value="weekly">Weekly</option>
                                    <option value="daily">Daily</option>
                                    <option value="one_time">One Time</option>
                                </select>
                            </div>
                        </div>

                        {/* Summary Box */}
                        <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-dashed border-slate-300">
                            <p className="text-sm font-medium text-slate-600">
                                Estimated Total Payable: <span className="text-lg font-bold text-primary">৳ {calculatedTotal.toLocaleString()}</span>
                            </p>
                        </div>
                    </section>

                    {/* Timeline Section */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-primary border-b pb-2">
                            <Calendar size={20} />
                            <h2 className="font-bold uppercase tracking-wider text-sm">Timeline</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <Input label="Duration" name="loan_duration_value" type="number" value={formData.loan_duration_value} onChange={handleChange} />
                                </div>
                                <div className="w-32">
                                    <label className="text-xs font-bold mb-2 block">Unit</label>
                                    <select name="loan_duration_unit" className="form-control" value={formData.loan_duration_unit} onChange={handleChange}>
                                        <option value="months">Months</option>
                                        <option value="years">Years</option>
                                        <option value="days">Days</option>
                                    </select>
                                </div>
                            </div>
                            <Input label="Disbursement Date" name="disbursement_date" type="date" value={formData.disbursement_date} onChange={handleChange} required />
                        </div>
                    </section>

                    {/* Notes */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-primary border-b pb-2">
                            <FileText size={20} />
                            <h2 className="font-bold uppercase tracking-wider text-sm">Internal Notes</h2>
                        </div>
                        <textarea name="internal_note" rows="3" className="form-control" value={formData.internal_note} onChange={handleChange} placeholder="Private notes..."></textarea>
                    </section>

                    <div className="flex gap-4 pt-6 border-t">
                        <button type="button" onClick={() => navigate('/loan-list')} className="btn btn-delete border border-red-500 text-red-500 px-8">Discard</button>
                        <button type="submit" disabled={submitting} className="btn btn-primary flex-1 py-4 font-bold uppercase tracking-widest">
                            {submitting ? 'Processing...' : id ? 'Update Loan' : 'Authenticate Loan'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanForm;