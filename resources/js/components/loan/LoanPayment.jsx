import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import {
    DollarSign,
    Calendar,
    FileText,
    ArrowLeft,
    Building2,
    Hash,
    CreditCard,
    Landmark,
} from "lucide-react";
import Input from "../form/Input";

const LoanPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [loanBalance, setLoanBalance] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        loan_id: "",
        depot_id: "",
        amount: 0,
        principal_paid: 0,
        interest_paid: 0,
        paid_at: new Date().toISOString().split("T")[0],
        payment_method: "",
        note: "",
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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [loanRes, depotRes] = await Promise.all([
                    axios.get("/api/loan-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setLoans(loanRes.data);
                if (userRole === "super-admin") setDepots(depotRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(
                        `/api/loan-payment-details/${id}`,
                        config,
                    );
                    const data = editRes.data;
                    setFormData({
                        ...data,
                        principal_paid: data.principal_paid || 0,
                        interest_paid: data.interest_paid || 0,
                    });
                    setLoanBalance(
                        parseFloat(data.loan?.current_balance_due || 0),
                    );
                    setSelectedDepot(data.depot_id);
                }
            } catch (error) {
                console.error("Fetch Error:", error);
                SweetAlert.error("Error", "Failed to load data");
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode, userRole]);

    useEffect(() => {
        const total =
            parseFloat(formData.principal_paid || 0) +
            parseFloat(formData.interest_paid || 0);
        setFormData((prev) => ({ ...prev, amount: total }));
    }, [formData.principal_paid, formData.interest_paid]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleLoanChange = (selected) => {
        if (selected) {
            setFormData((prev) => ({
                ...prev,
                loan_id: selected.value,
                depot_id: selected.depot_id,
            }));
            setLoanBalance(parseFloat(selected.balance || 0));
        } else {
            setFormData((prev) => ({ ...prev, loan_id: "", depot_id: "" }));
            setLoanBalance(0);
        }
    };

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredLoanOptions = loans
        .filter((l) => !selectedDepot || l.depot_id === parseInt(selectedDepot))
        .map((l) => ({
            value: l.id,
            label: `${l.lender_name} (${l.lender_type})`,
            balance: l.current_balance_due,
            depot_id: l.depot_id,
        }));

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.loan_id)
            return SweetAlert.error("Warning", "Please select a loan");
        if (formData.amount <= 0)
            return SweetAlert.error(
                "Invalid Amount",
                "Total payment must be greater than 0",
            );

        const finalDepotId =
            userRole === "super-admin" ? selectedDepot : userDepotId;

        if (!finalDepotId) {
            return SweetAlert.error(
                "Error",
                "Depot ID could not be identified",
            );
        }

        const confirm = await SweetAlert.confirm(
            isEditMode ? "Update Payment" : "Confirm Payment",
            `Total amount: ${formData.amount.toLocaleString()} TK. Proceed?`,
            "Yes, Confirm",
        );

        if (!confirm.isConfirmed) return;

        setIsSubmitting(true);
        try {
            const url = isEditMode
                ? `/api/loan-payment-update/${id}`
                : "/api/loan-payment-store";

            const submissionData = {
                ...formData,
                depot_id: finalDepotId,
            };

            const { data } = await axios.post(
                url,
                submissionData,
                getAuthConfig(),
            );

            if (data.status === "success") {
                SweetAlert.success("Success", data.message);
                setTimeout(() => navigate(-1), 2000);
            }
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Server Error",
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="page-header mb-2">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={14} /> Back
                </button>
                <h1 className="page-title">
                    {isEditMode ? "Edit Loan Payment" : "Loan Installment"}
                </h1>
            </div>

            <div className="flex flex-col lg:flex-row justify-end gap-4 mb-1">

                <div className="text-left lg:text-right">
                    <span className="text-small">Current Loan Balance</span>
                    <h2 className="text-metric mt-1 text-primary-dark">
                        {loanBalance.toLocaleString()}{" "}
                        <span className="text-sm">TK</span>
                    </h2>
                </div>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1">
                    {userRole === "super-admin" && (
                        <div className="col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Building2 size={14} /> Search & Select Depot
                            </label>
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(
                                    (opt) =>
                                        opt.value === parseInt(selectedDepot),
                                )}
                                onChange={(selected) => {
                                    setSelectedDepot(selected?.value || "");
                                    setFormData((prev) => ({
                                        ...prev,
                                        loan_id: "",
                                    }));
                                }}
                                isClearable
                                placeholder="Search & Select Depot..."
                                styles={customSelectStyles}
                            />
                        </div>
                    )}

                    <div className=" form-group col-span-2">
                        <label className="text-label flex items-center gap-2">
                            <Landmark size={14} /> Search & Select Loan
                        </label>
                        <Select
                            options={filteredLoanOptions}
                            value={filteredLoanOptions.find(
                                (l) => l.value === parseInt(formData.loan_id),
                            )}
                            onChange={handleLoanChange}
                            isLoading={isLoading}
                            isClearable
                            placeholder="Select Loan..."
                        />
                    </div>

                    <div className="form-group col-span-2">
                        <label className="text-label flex items-center gap-2">
                            <CreditCard size={14} /> Payment Method
                        </label>
                        <select
                            required
                            name="payment_method"
                            className="form-control"
                            value={formData.payment_method}
                            onChange={handleChange}
                        >
                            <option value="">Select Method</option>
                            <option value="Cash">Cash</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Cheque">Cheque</option>
                            <option value="Others">Others</option>
                        </select>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-1 col-span-2">

                        <Input
                            label="Payment Date"
                            name="paid_at"
                            type="date"
                            icon={Calendar}
                            value={formData.paid_at}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label="Principal Amount"
                            name="principal_paid"
                            type="text"
                            step="0.01"
                            icon={DollarSign}
                            value={formData.principal_paid}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label="Interest Amount"
                            name="interest_paid"
                            type="text"
                            step="0.01"
                            icon={Hash}
                            value={formData.interest_paid}
                            onChange={handleChange}
                        />
                        <Input
                            label="Total"
                            value={formData.amount.toLocaleString()}
                            type="text"
                            readOnly
                        />

                    </div>
                    <div className="col-span-2 form-group">
                        <label className="text-label flex items-center gap-2">
                            <FileText size={14} /> Note
                        </label>
                        <textarea
                            rows="3"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Enter payment details or reference notes..."
                        ></textarea>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2 mt-1">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary w-full"
                    >
                        {isSubmitting
                            ? "...."
                            : isEditMode
                                ? "Update Payment"
                                : "Post Payment"}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default LoanPayment;
