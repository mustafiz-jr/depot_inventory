import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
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
    const [depots, setDepots] = useState([]);
    const [calculatedTotal, setCalculatedTotal] = useState(0);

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

    // -------- Interest Calculation (matches backend) --------
    const calculateInterest = (principal, rate, years, type) => {
        if (type === "flat") {
            return (principal * rate * years) / 100;
        } else {
            // Reducing balance (same formula as backend)
            const months = years * 12;
            if (months <= 0) return 0;
            const monthlyRate = (rate / 100) / 12;
            return principal * monthlyRate * (months + 1) / 2;
        }
    };

    // -------- Update Estimated Total --------
    useEffect(() => {
        const principal = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const duration = parseFloat(formData.loan_duration_value) || 0;
        const type = formData.interest_type;

        if (principal > 0 && rate > 0 && duration > 0) {
            const unitMap = { years: 1, months: 1 / 12, days: 1 / 365 };
            const years = duration * (unitMap[formData.loan_duration_unit] || 0);
            const interest = calculateInterest(principal, rate, years, type);
            setCalculatedTotal(principal + interest);
        } else {
            setCalculatedTotal(principal);
        }
    }, [
        formData.principal_amount,
        formData.annual_interest_rate,
        formData.loan_duration_value,
        formData.loan_duration_unit,
        formData.interest_type, // ✅ now interest_type triggers recalculation
    ]);

    // -------- Fetch Data --------
    useEffect(() => {
        if (isSuperAdmin) {
            axios
                .get("/api/depot-list")
                .then((res) => {
                    const options = (res.data.data || res.data || []).map((d) => ({
                        value: String(d.id),
                        label: d.name,
                    }));
                    setDepots(options);
                })
                .catch((err) => console.error("Depot fetching failed:", err));
        }

        if (id) {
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
                });
        }
    }, [id, isSuperAdmin, navigate]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            return SweetAlert.error("Required", "Please select a depot first.");
        }

        const result = await SweetAlert.confirm(
            id ? "Update Record?" : "Save New Loan?",
            "Are you sure you want to proceed?"
        );

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                const url = id ? `/api/loan-update/${id}` : "/api/loan-store";
                const method = id ? "put" : "post";

                await axios[method](url, formData);

                SweetAlert.success("Success", id ? "Loan updated!" : "Loan created!");
                navigate("/loan-list");
            } catch (error) {
                SweetAlert.error("Failed", error.response?.data?.message || "Operation failed.");
            } finally {
                setSubmitting(false);
            }
        }
    };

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

                <form onSubmit={handleSubmit} className="s">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {/* Depot selection for Super Admin */}
                        {isSuperAdmin && (
                            <div className="md:col-span-2 form-group">
                                <label className="text-label mb-1.5 block">Select Depot</label>
                                <Select
                                    options={depots}
                                    value={
                                        depots.find(
                                            (d) => String(d.value) === String(formData.depot_id)
                                        ) || null
                                    }
                                    onChange={(opt) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            depot_id: opt?.value || "",
                                        }))
                                    }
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
                            label="Principal Amount"
                            name="principal_amount"
                            inputMode="decimal"
                            value={formData.principal_amount}
                            onChange={handleChange}
                            required
                        />
                        <Input
                            label="Annual Interest (%)"
                            name="annual_interest_rate"
                            inputMode="decimal"
                            value={formData.annual_interest_rate}
                            onChange={handleChange}
                            required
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
                                <option value="reducing">Reducing Balance</option>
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
                        />

                        <div className="form-group">
                            <label className="form-label">Duration Unit</label>
                            <select
                                name="loan_duration_unit"
                                className="form-control"
                                value={formData.loan_duration_unit}
                                onChange={handleChange}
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
                                className={`form-control ${
                                    formData.status === "active"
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
                            label="End Date"
                            name="end_date"
                            type="date"
                            value={formData.end_date}
                            onChange={handleChange}
                        />

                        <Input
                            label="Estimated Total Payable"
                            value={calculatedTotal.toLocaleString()}
                            readOnly
                        />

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
                            className="btn btn-primary w-full"
                        >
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