import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import Select from "react-select";

const LoanForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [depots, setDepots] = useState([]);
    const [calculatedTotal, setCalculatedTotal] = useState(0);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const storageDepotId = localStorage.getItem("depot_id");
    const isSuperAdmin =
        userRole === "super-admin" || localStorage.getItem("role_id") === "1";

    const initialFormState = {
        lender_name: "",
        lender_email: "",
        principal_amount: "",
        annual_interest_rate: "",
        lender_type: "bank",
        interest_type: "flat",
        loan_duration_value: "",
        loan_duration_unit: "months",
        disbursement_date: new Date().toISOString().split("T")[0],
        status: "",
        note: "",
        depot_id: isSuperAdmin ? "" : storageDepotId,
    };

    const [formData, setFormData] = useState(initialFormState);

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) {
            fetchLoanDetails();
        }
    }, [id, isSuperAdmin]);

    useEffect(() => {
        const principal = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const duration = parseFloat(formData.loan_duration_value) || 0;

        if (principal > 0 && rate >= 0) {
            let years = 0;
            if (formData.loan_duration_unit === "years") years = duration;
            else if (formData.loan_duration_unit === "months")
                years = duration / 12;
            else years = duration / 365;

            const interest = (principal * rate * years) / 100;
            setCalculatedTotal(principal + interest);
        } else {
            setCalculatedTotal(0);
        }
    }, [
        formData.principal_amount,
        formData.annual_interest_rate,
        formData.loan_duration_value,
        formData.loan_duration_unit,
    ]);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            padding: "2px",
            fontSize: "0.8rem",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        placeholder: (base) => ({
            ...base,
            color: "var(--text-secondary)",
            opacity: 0.6,
            paddingLeft: "1px",
        }),
    };

    const fetchDepots = async () => {
        try {
            const res = await axios.get("/api/depot-list");
            const options = (res.data.data || res.data || []).map((d) => ({
                value: String(d.id),
                label: d.name,
            }));
            setDepots(options);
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
                disbursement_date: data.disbursement_date
                    ? data.disbursement_date.split("T")[0]
                    : "",
            });
        } catch (err) {
            SweetAlert.error("Error", "Could not fetch loan details!");
            navigate("/loan-list");
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            SweetAlert.error("Required", "Please select a depot first.");
            return;
        }

        const result = await SweetAlert.confirm(
            id ? "Update Record?" : "Save New Loan?",
            "Are you sure you want to proceed?",
        );

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                const url = id ? `/api/loan-update/${id}` : "/api/loan-store";
                const method = id ? "put" : "post";

                await axios[method](url, formData);

                SweetAlert.success(
                    "Success",
                    id ? "Loan updated!" : "Loan created!",
                );
                navigate("/loan-list");
            } catch (error) {
                SweetAlert.error(
                    "Failed",
                    error.response?.data?.message || "Operation failed.",
                );
            } finally {
                setSubmitting(false);
            }
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                <div className="flex justify-between items-center mb-4">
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

                <div className="space-y-2">
                    <form onSubmit={handleSubmit} className="space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {/* Depot selection only for Super Admin */}
                            {isSuperAdmin && (
                                <div className="md:col-span-2 form-group">
                                    <label className="text-label mb-1.5 block">
                                        Select Depot
                                    </label>
                                    <Select
                                        options={depots}
                                        value={
                                            depots?.find(
                                                (d) =>
                                                    String(d.value) ===
                                                    String(formData.depot_id),
                                            ) || null
                                        }
                                        onChange={(opt) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                depot_id: opt ? opt.value : "",
                                            }))
                                        }
                                        styles={customSelectStyles}
                                        placeholder="Choose Depot"
                                        required
                                        isSearchable
                                        isClearable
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

                            <div className="form-group">
                                <label className="form-label">
                                    Interest Type
                                </label>
                                <select
                                    name="interest_type"
                                    className="form-control"
                                    value={formData.interest_type}
                                    onChange={handleChange}
                                >
                                    <option value="flat">Flat Rate</option>
                                    <option value="reducing">
                                        Reducing Balance
                                    </option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label className="form-label">
                                    Lender Type
                                </label>
                                <select
                                    name="lender_type"
                                    className="form-control"
                                    value={formData.lender_type}
                                    onChange={handleChange}
                                >
                                    <option value="bank">Bank</option>
                                    <option value="private_investor">
                                        Private Investor
                                    </option>
                                </select>
                            </div>

                            <Input
                                label="Duration"
                                name="loan_duration_value"
                                type="text"
                                inputMode="numeric"
                                value={formData.loan_duration_value}
                                onChange={handleChange}
                            />

                            <div className="form-group">
                                <label className="form-label">
                                    Duration Unit
                                </label>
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
                                label="Disbursement Date"
                                name="disbursement_date"
                                type="date"
                                value={formData.disbursement_date}
                                onChange={handleChange}
                            />
                            <div className="form-group">
                                <label className="form-label">Status</label>
                                <select
                                    name="status"
                                    className="form-control"
                                    value={formData.status}
                                    onChange={handleChange}
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                    <option value="completed">Completed</option>
                                </select>
                            </div>
                            <Input
                                label="Estimated Total Payable"
                                name=""
                                type="text"
                                value={calculatedTotal.toLocaleString()}
                                readOnly
                            />

                            <div className="md:col-span-2 form-group">
                                <label className="form-label">
                                    Internal Notes for Loan
                                </label>
                                <textarea
                                    name="note"
                                    rows="3"
                                    className="form-control"
                                    value={formData.note}
                                    onChange={handleChange}
                                    placeholder="Private notes..."
                                ></textarea>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate("/loan-list")}
                                className="btn btn-delete border border-red-500 text-red-500 px-8"
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3"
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
        </div>
    );
};

export default LoanForm;
