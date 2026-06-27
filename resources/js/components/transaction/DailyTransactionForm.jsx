import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    DollarSign,
    Calendar,
    FileText,
    Building2,
    ArrowLeft,
    CheckCircle2,
    Tag,
    Hash,
} from "lucide-react";
import Input from "../form/Input";
import Select from "react-select";
import { toWords } from "number-to-words";
import SweetAlert from "../form/SweetAlert";

const DailyTransactionForm = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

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

    const [formData, setFormData] = useState({
        depot_id: userDepotId || "",
        date: new Date().toISOString().split("T")[0],
        type: "",
        amount: "",
        category: "",
        reference_no: "",
        note: "",
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();

                if (userRole === "super-admin") {
                    const depotRes = await axios.get("/api/depot-list", config);
                    setDepots(depotRes.data);
                }

                if (isEditMode) {
                    const res = await axios.get(`/api/daily-transaction/${id}`, config);
                    const data = res.data;

                    // ✅ এখন data.date সরাসরি "2026-06-27" ফরম্যাটে আসবে
                    setFormData({
                        depot_id: data.depot_id,
                        date: data.date || new Date().toISOString().split("T")[0],
                        type: data.type,
                        amount: data.amount.toString(),
                        category: data.category || "",
                        reference_no: data.reference_no || "",
                        note: data.note || "",
                    });
                }
            } catch (error) {
                console.error("Error fetching data:", error);
                if (isEditMode) {
                    SweetAlert.error("Error!", "Could not load entry details.");
                    navigate("/daily-transactions");
                }
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole, isEditMode, navigate]);

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const handleToggleType = (type) => {
        setFormData((prev) => ({
            ...prev,
            type: prev.type === type ? "" : type,
            amount: "",
            category: "",
        }));
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "amount") {
            let cleaned = value.replace(/[^0-9.]/g, "");
            const firstDotIndex = cleaned.indexOf(".");
            if (firstDotIndex !== -1) {
                const beforeDot = cleaned.slice(0, firstDotIndex + 1);
                const afterDot = cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
                cleaned = beforeDot + afterDot;
            }
            if (cleaned.includes(".")) {
                const parts = cleaned.split(".");
                if (parts[1] && parts[1].length > 2) {
                    parts[1] = parts[1].slice(0, 2);
                    cleaned = parts.join(".");
                }
            }
            setFormData((prev) => ({ ...prev, [name]: cleaned }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const formatCurrency = (num) => {
        if (!num) return "";
        const cleanNum = num.toString().replace(/,/g, "");
        if (isNaN(cleanNum) || cleanNum === "") return "";
        const parts = cleanNum.split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    };

    const numberToWords = (num) => {
        if (!num || isNaN(num) || parseFloat(num) === 0) return "";
        try {
            const floatNum = parseFloat(num);
            const integerPart = Math.floor(floatNum);
            const decimalPart = Math.round((floatNum - integerPart) * 100);

            let words = toWords(integerPart);
            words = words.replace(/-/g, " ");
            words = words.charAt(0).toUpperCase() + words.slice(1);

            if (decimalPart > 0) {
                words += ` point ${toWords(decimalPart)}`;
            }
            return `${words} Taka Only`;
        } catch (e) {
            return "";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.type) {
            return SweetAlert.error("Selection Required", "Please select Income or Expense first!");
        }
        if (!formData.amount || parseFloat(formData.amount) <= 0) {
            return SweetAlert.error("Invalid Amount", "Please enter a valid positive amount.");
        }

        const typeLabel = formData.type === "income" ? "Income" : "Expense";
        const result = await SweetAlert.confirm(
            isEditMode ? "Update Entry?" : "Confirm Entry?",
            `Confirming ${typeLabel} of BDT ${formData.amount}`
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);

        const finalDepotId = userRole === "super-admin" ? formData.depot_id : userDepotId;

        const payload = {
            ...formData,
            depot_id: finalDepotId,
            amount: parseFloat(formData.amount),
        };

        let endpoint = isEditMode
            ? `/api/daily-transaction/${id}`
            : formData.type === "income"
                ? "/api/daily-transaction-income"
                : "/api/daily-transaction-expense";

        try {
            const response = isEditMode
                ? await axios.put(endpoint, payload, getAuthConfig())
                : await axios.post(endpoint, payload, getAuthConfig());

            if (response.status === 201 || response.status === 200 || response.data.status === "success") {
                SweetAlert.toast(response.data.message || "Entry saved successfully.", "success");
                navigate("/daily-transactions");
            }
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Error occurred."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="page-header mb-2">
                <button onClick={() => navigate("/daily-transactions")} className="back-btn">
                    <ArrowLeft size={14} /> Back to List
                </button>
                <h1 className="page-title mt-1">
                    {isEditMode ? "Edit Transaction" : "Add Daily Transaction"}
                </h1>
            </div>

            <div className="flex flex-col lg:flex-row justify-between gap-4 mb-1">
                <div className="form-group">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CheckCircle2 size={14} /> Transaction Type
                    </label>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => handleToggleType("income")}
                            className={`btn font-bold ${formData.type === "income"
                                ? "!bg-green-800 text-white"
                                : ""
                                }`}
                            style={{
                                border: formData.type !== "income"
                                    ? "1px solid var(--success)"
                                    : "none",
                            }}
                        >
                            Income Entry
                        </button>
                        <button
                            type="button"
                            onClick={() => handleToggleType("expense")}
                            className={`btn font-bold ${formData.type === "expense"
                                ? "!bg-red-600 text-white"
                                : ""
                                }`}
                            style={{
                                border: formData.type !== "expense"
                                    ? "1px solid var(--danger)"
                                    : "none",
                            }}
                        >
                            Expense Entry
                        </button>
                    </div>
                </div>

                <div className="text-left lg:text-right">
                    <span className="text-small font-bold">Selected Type</span>
                    <div className="mt-1">
                        <h2
                            className="text-metric m-0"
                            style={{
                                color: formData.type === "income"
                                    ? "var(--success)"
                                    : formData.type === "expense"
                                        ? "var(--danger)"
                                        : "#999",
                            }}
                        >
                            {formData.type === "income" && " Income"}
                            {formData.type === "expense" && " Expense"}
                            {!formData.type && "—"}
                        </h2>
                        {formData.type && (
                            <span
                                className="text-xs font-bold px-2 py-[2px] rounded-full"
                                style={{
                                    background: formData.type === "income" ? "#DCFCE7" : "#FEE2E2",
                                    color: formData.type === "income" ? "var(--success)" : "var(--danger)",
                                }}
                            >
                                {formData.type === "income" ? "Money In" : "Money Out"}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {formData.type && (
                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1">

                        {userRole === "super-admin" && (
                            <div className="col-span-2 form-group">
                                <label className="text-label flex items-center gap-2 mb-1">
                                    <Building2 size={14} /> Select Depot
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find(
                                        (opt) => opt.value === parseInt(formData.depot_id)
                                    )}
                                    onChange={(selected) => {
                                        setFormData((prev) => ({
                                            ...prev,
                                            depot_id: selected ? selected.value : "",
                                        }));
                                    }}
                                    isClearable
                                    placeholder="Search & Select Depot..."
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        {/* ✅ ডেট ইনপুট (এখন ইউজার পরিবর্তন করতে পারবে) */}
                        <div className="col-span-2 md:col-span-1 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Calendar size={14} /> Date
                            </label>
                            <input
                                type="date"
                                name="date"
                                className="form-control"
                                value={formData.date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="col-span-2 md:col-span-1 form-group">
                            <Input
                                label="Amount (BDT)"
                                name="amount"
                                placeholder="0.00"
                                icon={DollarSign}
                                value={formatCurrency(formData.amount)}
                                onChange={handleChange}
                                className="w-full"
                                required
                            />
                        </div>

                        <div className="col-span-2 form-group">
                            <Input
                                label="In Words"
                                className="text-muted w-full font-semibold text-[var(--primary)]"
                                readOnly
                                value={formData.amount ? numberToWords(formData.amount) : ""}
                            />
                        </div>

                        <div className="col-span-2 md:col-span-1 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Tag size={14} /> Category
                            </label>
                            <select
                                name="category"
                                className="form-control"
                                value={formData.category}
                                onChange={handleChange}
                            >
                                <option value="">Select Category...</option>
                                {formData.type === "income" ? (
                                    <>
                                        <option value="Service Charge">Service Charge</option>
                                        <option value="Delivery Charge">Delivery Charge</option>
                                        <option value="Revenue">Product Revenue</option>
                                        <option value="Incentive">Supplier Incentive</option>
                                        <option value="Discount Received">Discount Received</option>
                                        <option value="Supplier Refund">Supplier Refund</option>
                                        <option value="Asset Sale">Asset Sale</option>
                                        <option value="Donation">Donation</option>
                                        <option value="Other Income">Other Income</option>
                                    </>
                                ) : (
                                    <>
                                        <option value="Salary & Wages">Salary & Wages</option>
                                        <option value="Staff Bonus">Staff Bonus</option>
                                        <option value="Hospitality">Hospitality</option>
                                        <option value="Product Unload/Uploan">Product Unload/Uploan</option>
                                        <option value="Warehouse Rent">Warehouse Rent</option>
                                        <option value="Electricity/Water Bill">Electricity/Water Bill</option>
                                        <option value="Internet & Phone">Internet & Phone</option>
                                        <option value="Transport Cost">Transport Cost</option>
                                        <option value="Fuel & Maintenance">Fuel & Maintenance</option>
                                        <option value="Office Supplies">Office Supplies</option>
                                        <option value="Packaging Materials">Packaging Materials</option>
                                        <option value="Equipment Repair">Equipment Repair</option>
                                        <option value="Marketing & Ads">Marketing & Ads</option>
                                        <option value="Promotional Offer">Promotional Offer</option>
                                        <option value="Bank Charges">Bank Charges</option>
                                        <option value="Loan Interest">Loan Interest</option>
                                        <option value="Insurance">Insurance</option>
                                        <option value="Damaged Goods">Damaged Goods</option>
                                        <option value="Theft Loss">Theft Loss</option>
                                        <option value="Fine & Penalty">Fine & Penalty</option>
                                        <option value="Other Expense">Other Expense</option>
                                    </>
                                )}
                            </select>
                            <small className="text-xs text-gray-500">
                                Select a category or type manually in the note field.
                            </small>
                        </div>

                        <div className="col-span-2 md:col-span-1 form-group">
                            <Input
                                label="Reference No."
                                name="reference_no"
                                placeholder="INV-001 / Voucher #"
                                icon={Hash}
                                value={formData.reference_no}
                                onChange={handleChange}
                                className="w-full"
                            />
                            <small className="text-xs text-gray-500">
                                Optional: Invoice number, voucher, or any reference.
                            </small>
                        </div>

                        <div className="col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <FileText size={14} /> Note / Description
                            </label>
                            <textarea
                                rows="3"
                                name="note"
                                className="form-control"
                                value={formData.note}
                                onChange={handleChange}
                                placeholder="Describe the transaction details..."
                            />
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2 mt-1">
                        <button
                            type="button"
                            onClick={() => navigate("/daily-transactions")}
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
                                ? "Processing..."
                                : isEditMode
                                    ? "Update Entry"
                                    : formData.type === "income"
                                        ? "Add Income"
                                        : "Add Expense"}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default DailyTransactionForm;