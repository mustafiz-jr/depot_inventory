import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calculator, Calendar } from 'lucide-react';
import Swal from 'sweetalert2';
import Input from '../form/Input';

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [depots, setDepots] = useState([]);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const [formData, setFormData] = useState({
        lender_name: '',
        principal_amount: '',
        annual_interest_rate: '',
        loan_duration_value: '',
        loan_duration_unit: 'months',
        repayment_schedule: 'monthly',
        disbursement_date: '',
        depot_id: ''
    });

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) fetchLoanDetails();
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
            const res = await axios.get(`/api/loans/${id}`);
            setFormData(res.data);
        } catch (err) {
            Swal.fire({
                icon: "error",
                title: "Oops...",
                text: "Could not fetch loan details!",
                confirmButtonColor: "#07508f",
            });
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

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
                const url = id ? `/api/loan-update/${id}` : '/api/loan-store';
                const method = id ? 'put' : 'post';
                const response = await axios[method](url, formData);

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
        <div className="min-h-screen p-4">
            <div className="mx-auto">
                <button onClick={() => navigate('/loan-list')} className="text-sm text-[#07508f] font-bold mb-6 flex items-center gap-1 hover:underline">
                    <ArrowLeft size={18} /> Back to Loans
                </button>

                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden">
                    <div className="bg-[#07508f] p-4 text-white">
                        <h1 className="text-xl  font-bold">
                            {id ? 'Edit Liability Record' : 'New Loan Authentication'}
                        </h1>
                        <p className="text-blue-100 text-xs mt-1">N.B: Reference number will be auto-generated upon saving.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-8">
                        {/* Section 1: Entity & Location */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Building2 size={18} /> <h2 className="text-sm font-black ">Entity & Location</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label="Lender Name"
                                    name="lender_name"
                                    type="text"
                                    value={formData.lender_name}
                                    onChange={handleChange}
                                    required
                                />

                                {isSuperAdmin && (
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 ">Select Depot</label>
                                        <select
                                            name="depot_id"
                                            required
                                            className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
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
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calculator size={18} /> <h2 className="text-sm font-black ">Financial Terms</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <Input label="Principal Amount" name="principal_amount" type="text" value={formData.principal_amount} onChange={handleChange} required />
                                <Input label="Annual Interest (%)" name="annual_interest_rate" type="text" value={formData.annual_interest_rate} onChange={handleChange} required />

                                <div>
                                    <label className="block text-xs font-black text-slate-500 mb-2 ">Repayment Cycle</label>
                                    <select
                                        name="repayment_schedule"
                                        className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                        value={formData.repayment_schedule}
                                        onChange={handleChange}
                                    >
                                        <option value="monthly">Monthly</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="daily">Daily</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Timeline */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-[#07508f]">
                                <Calendar size={18} /> <h2 className="text-sm font-black ">Timeline & Tenure</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <Input label="Duration" name="loan_duration_value" type="text" value={formData.loan_duration_value} onChange={handleChange} required />
                                    </div>
                                    <div className="w-32">
                                        <label className="block text-xs font-black text-slate-500 mb-2 ">Unit</label>
                                        <select
                                            name="loan_duration_unit"
                                            className="w-full px-4 py-3 bg-slate-50 border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                            value={formData.loan_duration_unit}
                                            onChange={handleChange}
                                        >
                                            <option value="months">Months</option>
                                            <option value="years">Years</option>
                                            <option value="days">Days</option>
                                        </select>
                                    </div>
                                </div>
                                <Input label="Disbursement Date" name="disbursement_date" type="date" value={formData.disbursement_date} onChange={handleChange} required />
                            </div>
                        </section>

                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => navigate('/loan-list')}
                                className="flex-1 py-4 border border-[#E9ECEF] text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors "
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 py-4 bg-[#07508f] text-white text-sm font-bold hover:bg-[#053d6d] disabled:bg-slate-300 transition-colors "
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