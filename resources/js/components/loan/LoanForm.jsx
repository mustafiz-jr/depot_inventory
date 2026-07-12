import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import Select from "react-select";

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const storageDepotId = localStorage.getItem("depot_id");
    const isSuperAdmin = useMemo(() =>
        userRole === "super-admin" || localStorage.getItem("role_id") === "1",
        [userRole]
    );

    const [submitting, setSubmitting] = useState(false);
    const [loading, setLoading] = useState(false);
    const [depots, setDepots] = useState([]);
    const [calculatedTotal, setCalculatedTotal] = useState(0);
    const [calculatedInterest, setCalculatedInterest] = useState(0);

    const [formData, setFormData] = useState({
        lender_name: "",
        lender_email: "",
        principal_amount: "",
        annual_interest_rate: "",
        lender_type: "bank",
        interest_type: "flat",
        loan_duration_value: "",
        loan_duration_unit: "months",
        start_date: new Date().toISOString().split("T")[0],
        end_date: "",
        status: "active",
        note: "",
        depot_id: isSuperAdmin ? "" : storageDepotId,
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    const calculateLoanDetails = (principal, rate, years, type) => {
        if (principal <= 0 || rate < 0 || years <= 0) {
            return { totalInterest: 0, totalPayable: principal };
        }

        const annualRate = rate / 100;

        if (type === "flat") {
            const totalInterest = principal * annualRate * years;
            return {
                totalInterest: totalInterest,
                totalPayable: principal + totalInterest,
            };
        } else {
            const monthlyRate = annualRate / 12;
            const months = years * 12;

            if (monthlyRate === 0) {
                return { totalInterest: 0, totalPayable: principal };
            }

            const emi = principal * monthlyRate * Math.pow(1 + monthlyRate, months) / (Math.pow(1 + monthlyRate, months) - 1);
            const totalPayable = emi * months;
            const totalInterest = totalPayable - principal;
            return {
                totalInterest: totalInterest,
                totalPayable: totalPayable,
            };
        }
    };

    useEffect(() => {
        const principal = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const duration = parseFloat(formData.loan_duration_value) || 0;
        const type = formData.interest_type;

        if (principal > 0 && rate > 0 && duration > 0) {
            const unitMap = { years: 1, months: 1 / 12, days: 1 / 365 };
            const years = duration * (unitMap[formData.loan_duration_unit] || 0);
            const { totalInterest, totalPayable } = calculateLoanDetails(principal, rate, years, type);
            setCalculatedInterest(totalInterest);
            setCalculatedTotal(totalPayable);
        } else {
            setCalculatedInterest(0);
            setCalculatedTotal(principal);
        }
    }, [
        formData.principal_amount,
        formData.annual_interest_rate,
        formData.loan_duration_value,
        formData.loan_duration_unit,
        formData.interest_type,
    ]);

    useEffect(() => {
        if (isSuperAdmin) {
            axios
                .get("/api/depot-list")
                .then((res) => {
                    const data = res.data.data || res.data || [];
                    const options = data.map((d) => ({
                        value: String(d.id),
                        label: d.name,
                    }));
                    setDepots(options);

                    if (id && formData.depot_id) {
                        const matched = options.find(opt => opt.value === String(formData.depot_id));
                        if (matched) {
                        }
                    }
                })
                .catch((err) => console.error("Depot fetching failed:", err));
        }
    }, [isSuperAdmin]);

    useEffect(() => {
        if (id) {
            setLoading(true);
            axios
                .get(`/api/loan-show/${id}`)
                .then((res) => {
                    const data = res.data.data || res.data;
                    setFormData((prev) => ({
                        ...prev,
                        ...data,
                        start_date: data.start_date?.split("T")[0] || "",
                        end_date: data.end_date?.split("T")[0] || "",
                    }));
                })
                .catch(() => {
                    SweetAlert.error("Error", "Could not fetch loan details!");
                    navigate("/loan-list");
                })
                .finally(() => setLoading(false));
        }
    }, [id, navigate]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleDepotChange = (opt) => {
        setFormData((prev) => ({
            ...prev,
            depot_id: opt?.value || "",
        }));
    };

    const validateForm = () => {
        const principal = parseFloat(formData.principal_amount);
        if (isNaN(principal) || principal <= 0) {
            SweetAlert.error("Invalid Amount", "Principal must be greater than zero.");
            return false;
        }

        const rate = parseFloat(formData.annual_interest_rate);
        if (isNaN(rate) || rate < 0) {
            SweetAlert.error("Invalid Rate", "Interest rate cannot be negative.");
            return false;
        }

        const duration = parseFloat(formData.loan_duration_value);
        if (formData.loan_duration_unit && (isNaN(duration) || duration <= 0)) {
            SweetAlert.error("Invalid Duration", "Duration must be greater than zero.");
            return false;
        }

        if (formData.end_date && formData.start_date) {
            const start = new Date(formData.start_date);
            const end = new Date(formData.end_date);
            if (end < start) {
                SweetAlert.error("Invalid Date Range", "End date must be on or after start date.");
                return false;
            }
        }

        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            return SweetAlert.error("Required", "Please select a depot first.");
        }

        if (!validateForm()) return;

        const result = await SweetAlert.confirm(
            id ? "Update Record?" : "Save New Loan?",
            "Are you sure you want to proceed?"
        );

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                const url = id ? `/api/loan-update/${id}` : "/api/loan-store";
                const method = id ? "put" : "post";

                const payload = {
                    ...formData,
                    principal_amount: parseFloat(formData.principal_amount) || 0,
                    annual_interest_rate: parseFloat(formData.annual_interest_rate) || 0,
                    loan_duration_value: parseFloat(formData.loan_duration_value) || null,
                };

                await axios[method](url, payload);

                SweetAlert.toast(id ? "Loan updated!" : "Loan created!", "success");
                navigate("/loan-list");
            } catch (error) {
                let errorMsg = error.response?.data?.message || "Operation failed.";
                if (error.response?.data?.errors) {
                    const firstError = Object.values(error.response.data.errors)[0]?.[0];
                    if (firstError) errorMsg = firstError;
                }
                SweetAlert.error("Failed", errorMsg);
            } finally {
                setSubmitting(false);
            }
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="animate-spin w-8 h-8 text-[var(--primary)]" />
                <span className="ml-2 text-muted-foreground">Loading loan details...</span>
            </div>
        );
    }

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="">
                <div className="flex justify-between items-center mb-1">
                    <button
                        type="button"
                        onClick={() => navigate("/loan-list")}
                        className="back-btn"
                    >
                        <ArrowLeft size={18} /> Back to Loans
                    </button>
                    <h2 className="page-title">
                        {id ? "Edit Loan Liability" : "Register New Loan"}
                    </h2>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {isSuperAdmin && (
                            <div className="md:col-span-2 form-group">
                                <label className="text-label mb-1.5 block">Select Depot *</label>
                                <Select
                                    options={depots}
                                    value={
                                        depots.find(
                                            (d) => String(d.value) === String(formData.depot_id)
                                        ) || null
                                    }
                                    onChange={handleDepotChange}
                                    styles={customSelectStyles}
                                    placeholder="Choose Depot"
                                    isSearchable
                                    isClearable
                                    required
                                />
                            </div>
                        )}

                        <Input
                            label="Lender Name"
                            name="lender_name"
                            value={formData.lender_name}
                            onChange={handleChange}
                            required
                        />
                        <Input
                            label="Lender Email"
                            name="lender_email"
                            type="email"
                            value={formData.lender_email}
                            onChange={handleChange}
                        />

                        <Input
                            label="Principal Amount (BDT)"
                            name="principal_amount"
                            inputMode="decimal"
                            value={formData.principal_amount}
                            onChange={handleChange}
                            required
                            min="0.01"
                        />
                        <Input
                            label="Annual Interest Rate (%)"
                            name="annual_interest_rate"
                            inputMode="decimal"
                            value={formData.annual_interest_rate}
                            onChange={handleChange}
                            required
                            min="0"
                        />

                        <div className="form-group">
                            <label className="form-label">Interest Type</label>
                            <select
                                name="interest_type"
                                className="form-control"
                                value={formData.interest_type}
                                onChange={handleChange}
                            >
                                <option value="flat">Flat Rate</option>
                                <option value="reducing">Reducing Balance (EMI)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Lender Type</label>
                            <select
                                name="lender_type"
                                className="form-control"
                                value={formData.lender_type}
                                onChange={handleChange}
                            >
                                <option value="bank">Bank</option>
                                <option value="private_investor">Private Investor</option>
                            </select>
                        </div>

                        <Input
                            label="Duration"
                            name="loan_duration_value"
                            inputMode="numeric"
                            value={formData.loan_duration_value}
                            onChange={handleChange}
                            required
                            min="0.01"
                        />

                        <div className="form-group">
                            <label className="form-label">Duration Unit</label>
                            <select
                                name="loan_duration_unit"
                                className="form-control"
                                value={formData.loan_duration_unit}
                                onChange={handleChange}
                                required
                            >
                                <option value="years">Years</option>
                                <option value="months">Months</option>
                                <option value="days">Days</option>
                            </select>
                        </div>

                        <Input
                            label="Start Date"
                            name="start_date"
                            type="date"
                            value={formData.start_date}
                            onChange={handleChange}
                            required
                        />

                        <div className="form-group">
                            <label className="form-label">Status</label>
                            <select
                                name="status"
                                className={`form-control ${formData.status === "active"
                                    ? "text-green-600"
                                    : formData.status === "inactive"
                                        ? "text-red-600"
                                        : formData.status === "completed"
                                            ? "text-blue-600"
                                            : ""
                                    }`}
                                value={formData.status}
                                onChange={handleChange}
                            >
                                <option className="text-green-600" value="active">
                                    Active
                                </option>
                                <option className="text-red-600" value="inactive">
                                    Inactive
                                </option>
                                <option className="text-blue-600" value="completed">
                                    Completed
                                </option>
                            </select>
                        </div>

                        <Input
                            label="End Date (Optional)"
                            name="end_date"
                            type="date"
                            value={formData.end_date}
                            onChange={handleChange}
                            min={formData.start_date} 
                        />

                        <div className="form-group">
                            <label className="form-label">Estimated Total Payable</label>
                            <Input className="font-bold"
                                readOnly
                                value={calculatedTotal.toLocaleString()} BDT
                            />
                            {calculatedInterest > 0 && (
                                <div className="text-xs text-muted-foreground mt-1">
                                    (Interest: {calculatedInterest.toLocaleString()} BDT)
                                </div>
                            )}
                        </div>

                        <div className="md:col-span-2 form-group">
                            <label className="form-label">Internal Notes for Loan</label>
                            <textarea
                                name="note"
                                rows="3"
                                className="form-control"
                                value={formData.note}
                                onChange={handleChange}
                                placeholder="Private notes..."
                            />
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => navigate("/loan-list")}
                            className="btn btn-delete border-red-500 border"
                        >
                            Discard
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="btn btn-primary w-full flex items-center justify-center gap-2"
                        >
                            {submitting && <Loader2 className="animate-spin w-4 h-4" />}
                            {submitting
                                ? "Processing..."
                                : id
                                    ? "Update Loan"
                                    : "Register Loan"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanForm;