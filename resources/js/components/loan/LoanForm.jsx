import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calculator, Calendar, FileText } from 'lucide-react';
import Swal from 'sweetalert2';
import Input from '../form/Input';

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [depots, setDepots] = useState([]);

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
        disbursement_date: '',
        internal_note: '',
        depot_id: ''
    };

    const [formData, setFormData] = useState(initialFormState);

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();

        if (id) {
            fetchLoanDetails();
        } else {
            // Reset form if navigating from Edit to Create
            setFormData(initialFormState);
        }
    }, [id, isSuperAdmin]);

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depots');
            const depotData = Array.isArray(res.data) ? res.data : (res.data.data || []);
            setDepots(depotData);
        } catch (err) {
            console.error("Depot fetching failed:", err);
            setDepots([]);
        }
    };

    const fetchLoanDetails = async () => {
        try {
            const res = await axios.get(`/api/loan-show/${id}`);
            // console.log("API Response:", res.data); 

            const data = res.data.data || res.data;
            // Format date for HTML5 input (YYYY-MM-DD)
            const formattedDate = data.disbursement_date ? data.disbursement_date.split('T')[0] : '';

            setFormData({
                lender_name: data.lender_name || '',
                lender_email: data.lender_email || '',
                principal_amount: data.principal_amount || '',
                annual_interest_rate: data.annual_interest_rate || '',
                interest_type: data.interest_type || 'flat',
                loan_duration_value: data.loan_duration_value || '',
                loan_duration_unit: data.loan_duration_unit || 'months',
                repayment_schedule: data.repayment_schedule || 'monthly',
                disbursement_date: formattedDate,
                internal_note: data.internal_note || '',
                depot_id: data.depot_id || ''
            });
        } catch (err) {
            Swal.fire({
                icon: "error",
                title: "Oops...",
                text: "Could not fetch loan details!",
                confirmButtonColor: "#07508f",
            });
            navigate('/loan-list');
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        // Numeric validation for specific fields
        if (['principal_amount', 'annual_interest_rate', 'loan_duration_value'].includes(name)) {
            const regex = /^[0-9]*\.?[0-9]*$/;
            if (value === '' || regex.test(value)) {
                setFormData(prev => ({ ...prev, [name]: value }));
            }
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            Swal.fire('Error', 'Please select a depot.', 'error');
            return;
        }

        const result = await Swal.fire({
            title: id ? "Update Record?" : "Save New Loan?",
            text: id ? "Are you sure you want to update this record?" : "Do you want to authenticate this new loan?",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#07508f",
            cancelButtonColor: "#d33",
            confirmButtonText: id ? "Yes, Update" : "Yes, Save it!",
            cancelButtonText: "Cancel"
        });

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                // Determine API path and method
                const url = id ? `/api/loan-update/${id}` : '/api/loan-store';
                const method = id ? 'put' : 'post';

                await axios[method](url, formData);

                await Swal.fire({
                    icon: 'success',
                    title: id ? 'Updated Successfully!' : 'Created Successfully!',
                    text: `Loan record has been ${id ? 'updated' : 'saved'}.`,
                    timer: 2000,
                    showConfirmButton: false
                });

                navigate('/loan-list');
            } catch (error) {
                Swal.fire({
                    icon: "error",
                    title: "Action Failed",
                    text: error.response?.data?.message || "Something went wrong while saving.",
                    confirmButtonColor: "#07508f",
                });
            } finally {
                setSubmitting(false);
            }
        }
    };

    return (
        <div className="min-h-screen p-3 flex flex-col items-center">
            <div className="w-full">
                <div className="flex flex-col mb-4">
                    <button
                        onClick={() => navigate('/loan-list')}
                        className="text-sm text-[#07508f] font-bold mb-4 flex items-center gap-1 hover:underline self-start"
                    >
                        <ArrowLeft size={18} /> Back to Loans
                    </button>

                    <div className="md:text-start text-center">
                        <h1 className="text-2xl md:text-3xl font-bold text-[#07508f]">
                            {id ? 'Edit Liability Record' : 'New Loan Authentication'}
                        </h1>
                        <p className="text-slate-400 text-xs mt-2">
                            N.B: Reference number will be auto-generated upon saving.
                        </p>
                    </div>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <form onSubmit={handleSubmit} className="p-3 md:p-5 space-y-4">

                        {/* Section 1: Entity & Location */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Building2 size={18} />
                                <h2 className="text-sm font-black uppercase tracking-wider">Entity & Location</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <Input
                                    label="Lender Name"
                                    name="lender_name"
                                    type="text"
                                    value={formData.lender_name}
                                    onChange={handleChange}
                                    required
                                />
                                <Input
                                    label="Lender Email (Optional)"
                                    name="lender_email"
                                    type="email"
                                    value={formData.lender_email}
                                    onChange={handleChange}
                                />
                                {isSuperAdmin && (
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-black text-slate-500 mb-2">Select Depot</label>
                                        <select
                                            name="depot_id"
                                            required
                                            className="w-full p-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm transition-all"
                                            value={formData.depot_id}
                                            onChange={handleChange}
                                        >
                                            <option value="">Choose Depot</option>
                                            {depots.map(d => (
                                                <option key={d.id} value={d.id}>{d.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Section 2: Financial Terms */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calculator size={18} />
                                <h2 className="text-sm font-black uppercase tracking-wider">Financial Terms</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <Input
                                    label="Principal Amount"
                                    name="principal_amount"
                                    type="text"
                                    inputMode="decimal"
                                    value={formData.principal_amount}
                                    onChange={handleChange}
                                    required
                                />
                                <Input
                                    label="Annual Interest (%)"
                                    name="annual_interest_rate"
                                    type="text"
                                    inputMode="decimal"
                                    value={formData.annual_interest_rate}
                                    onChange={handleChange}
                                    required
                                />

                                <div>
                                    <label className="block text-xs font-black text-slate-500 mb-2">Interest Method</label>
                                    <select
                                        name="interest_type"
                                        className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm transition-all"
                                        value={formData.interest_type}
                                        onChange={handleChange}
                                    >
                                        <option value="flat">Flat Rate</option>
                                        <option value="reducing">Reducing Balance</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-black text-slate-500 mb-2">Repayment Cycle</label>
                                    <select
                                        name="repayment_schedule"
                                        className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm transition-all"
                                        value={formData.repayment_schedule}
                                        onChange={handleChange}
                                    >
                                        <option value="monthly">Monthly</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="daily">Daily</option>
                                        <option value="one_time">One Time</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Timeline */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calendar size={18} />
                                <h2 className="text-sm font-black uppercase tracking-wider">Timeline & Tenure</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <Input
                                            label="Duration"
                                            name="loan_duration_value"
                                            type="text"
                                            inputMode="numeric"
                                            value={formData.loan_duration_value}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                    <div className="w-32">
                                        <label className="block text-xs font-black text-slate-500 mb-2">Unit</label>
                                        <select
                                            name="loan_duration_unit"
                                            className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm transition-all"
                                            value={formData.loan_duration_unit}
                                            onChange={handleChange}
                                        >
                                            <option value="months">Months</option>
                                            <option value="years">Years</option>
                                            <option value="days">Days</option>
                                        </select>
                                    </div>
                                </div>
                                <Input
                                    label="Disbursement Date"
                                    name="disbursement_date"
                                    type="date"
                                    value={formData.disbursement_date}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </section>

                        {/* Section 4: Notes */}
                        <section className="space-y-3">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <FileText size={18} />
                                <h2 className="text-sm font-black uppercase tracking-wider">Additional Information</h2>
                            </div>
                            <div className="grid grid-cols-1">
                                <label className="block text-xs font-black text-slate-500 mb-2">Internal Note (Optional)</label>
                                <textarea
                                    name="internal_note"
                                    rows="3"
                                    className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm transition-all"
                                    value={formData.internal_note}
                                    onChange={handleChange}
                                    placeholder="Add any private notes regarding this loan..."
                                ></textarea>
                            </div>
                        </section>

                        <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => navigate('/loan-list')}
                                className="flex-1 py-4 border border-[#E9ECEF] text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors uppercase tracking-widest"
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 py-4 bg-[#07508f] text-white text-sm font-bold hover:bg-[#053d6d] disabled:bg-slate-300 transition-colors uppercase tracking-widest"
                            >
                                {submitting ? 'Processing...' : id ? 'Update Loan' : 'Save Loan Record'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default LoanForm;