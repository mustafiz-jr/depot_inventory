import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    DollarSign,
    Calendar,
    FileText,
    User,
    ArrowLeft,
    CheckCircle2,
    Building2,
} from "lucide-react";
import Input from "../form/Input";
import Select from "react-select";
import { toWords } from "number-to-words";
import SweetAlert from "../form/SweetAlert";

const CustomerCollection = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [customers, setCustomers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [presentBalance, setPresentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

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
        depot_id: "",
        customer_id: "",
        transaction_type: "",
        payment_date: new Date().toISOString().split("T")[0],
        payment_method: "cash",
        amount: "",
        note: "",
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [custRes, depotRes] = await Promise.all([
                    axios.get("/api/customer-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setCustomers(custRes.data);
                if (userRole === "super-admin") setDepots(depotRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(
                        `/api/customer-collection-details/${id}`,
                        config,
                    );
                    const data = editRes.data;

                    // Backend returns amount as decimal (string or number) – use directly
                    const amountValue = data.amount !== undefined && data.amount !== null
                        ? data.amount.toString()
                        : "";

                    setFormData({
                        depot_id: data.depot_id,
                        customer_id: data.customer_id,
                        transaction_type: data.transaction_type,
                        payment_date: data.payment_date,
                        payment_method: data.payment_method,
                        amount: amountValue,
                        note: data.note || "",
                    });
                    setSelectedDepot(data.depot_id);
                    fetchPresentBalance(data.customer_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole]);

    const fetchPresentBalance = async (customerId) => {
        setIsBalanceLoading(true);
        try {
            const response = await axios.get("/api/customer-balance", {
                params: { customer_id: customerId },
                ...getAuthConfig(),
            });
            const balance = response.data.balance;
            setPresentBalance(balance);
        } catch (error) {
            setPresentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const filteredCustomerOptions = customers
        .filter((c) => !selectedDepot || c.depot_id === parseInt(selectedDepot))
        .map((c) => ({
            value: c.id,
            label: `${c.organization_name} (${c.owner_name})`,
            depot_id: c.depot_id,
        }));

    const handleCustomerChange = (selectedOption) => {
        if (selectedOption) {
            setFormData((prev) => ({
                ...prev,
                customer_id: selectedOption.value,
                depot_id: selectedOption.depot_id,
            }));
            fetchPresentBalance(selectedOption.value);
        } else {
            setFormData((prev) => ({ ...prev, customer_id: "", depot_id: "" }));
            setPresentBalance(null);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "amount") {
            // Allow only digits and one decimal point
            let cleaned = value.replace(/[^0-9.]/g, "");
            const firstDotIndex = cleaned.indexOf(".");
            if (firstDotIndex !== -1) {
                const beforeDot = cleaned.slice(0, firstDotIndex + 1);
                const afterDot = cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
                cleaned = beforeDot + afterDot;
            }
            // Limit decimal places to 2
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

    const handleToggleType = (type) => {
        setFormData((prev) => ({
            ...prev,
            transaction_type: prev.transaction_type === type ? "" : type,
            amount: "", // reset amount on type change
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.transaction_type)
            return SweetAlert.error(
                "Selection Required",
                "Please select entry type first!!",
            );
        if (!formData.customer_id)
            return SweetAlert.error(
                "Select Customer",
                "Please select a customer first.",
            );
        if (!formData.amount || parseFloat(formData.amount) <= 0)
            return SweetAlert.error(
                "Invalid Amount",
                "Please enter a valid positive amount.",
            );

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Entry?" : "Are you sure?",
            `Confirming a ${formData.transaction_type} of BDT ${formData.amount}`,
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);

        const finalDepotId =
            userRole === "super-admin" ? formData.depot_id : userDepotId;

        // Send amount as number (float) – exactly what user entered
        const amountValue = parseFloat(formData.amount);

        const payload = {
            ...formData,
            depot_id: finalDepotId,
            amount: amountValue,
        };

        let endpoint = isEditMode
            ? formData.transaction_type === "payment"
                ? `/api/customer-collection-update/${id}`
                : `/api/customer-adjustment-update/${id}`
            : formData.transaction_type === "payment"
                ? "/api/customer-ledger-collection"
                : "/api/customer-ledger-adjustment";

        try {
            const response = await axios.post(endpoint, payload, getAuthConfig());
            if (response.status === 201 || response.data.status === "success") {
                SweetAlert.success("Successful!", response.data.message);
                navigate(-1);
            }
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Error occurred.",
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="page-header mb-2">
                <button onClick={() => navigate("/customer-list")} className="back-btn">
                    <ArrowLeft size={14} /> Back to List
                </button>
                <h1 className="page-title mt-1">
                    {isEditMode ? 'Edit Customer Ledger' : 'Customer Ledger Posting'}
                </h1>
            </div>

            <div className="flex flex-col lg:flex-row justify-between gap-4 mb-1">
                <div className="form-group">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CheckCircle2 size={14} /> Entry Type
                    </label>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => handleToggleType("payment")}
                            className={`btn font-bold ${formData.transaction_type === "payment"
                                ? "!bg-green-800 text-white"
                                : ""
                                }`}
                            style={{
                                border: formData.transaction_type !== "payment"
                                    ? "1px solid var(--danger)"
                                    : "none",
                            }}
                        >
                            Customer Collection
                        </button>
                        <button
                            type="button"
                            onClick={() => handleToggleType("adjustment")}
                            className={`btn font-bold ${formData.transaction_type === "adjustment"
                                ? "!bg-red-600 text-white"
                                : ""
                                }`}
                            style={{
                                border: formData.transaction_type !== "adjustment"
                                    ? "1px solid var(--danger)"
                                    : "none",
                            }}
                        >
                            Ledger Adjustment
                        </button>
                    </div>
                </div>

                <div className="text-left lg:text-right">
                    <span className="text-small font-bold">Present Balance</span>
                    <div className="mt-1">
                        {isBalanceLoading ? (
                            <span className="text-muted font-bold">Checking...</span>
                        ) : presentBalance !== null ? (
                            <div>
                                <h2
                                    className="text-metric m-0"
                                    style={{
                                        color: presentBalance < 0
                                            ? "var(--danger)"
                                            : "var(--success)",
                                    }}
                                >
                                    {Math.abs(presentBalance).toLocaleString()}{" "}
                                    <span className="text-sm">TK</span>
                                </h2>
                                <span
                                    className="text-xs font-bold px-2 py-[2px] rounded-full"
                                    style={{
                                        background: presentBalance < 0 ? "#FEE2E2" : "#DCFCE7",
                                        color: presentBalance < 0 ? "var(--danger)" : "var(--success)",
                                    }}
                                >
                                    {presentBalance < 0 ? "TOTAL PAYABLE" : "ADVANCE PAID"}
                                </span>
                            </div>
                        ) : (
                            <h2 className="text-metric text-gray-400">0.00</h2>
                        )}
                    </div>
                </div>
            </div>

            {formData.transaction_type && (
                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                        {userRole === "super-admin" && (
                            <div className="col-span-2 form-group">
                                <label className="text-label flex items-center gap-2 mb-1">
                                    <Building2 size={14} /> Search & Select Depot
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find(
                                        (opt) => opt.value === parseInt(selectedDepot),
                                    )}
                                    onChange={(selected) => {
                                        setSelectedDepot(selected ? selected.value : "");
                                        setFormData((prev) => ({
                                            ...prev,
                                            customer_id: "",
                                            depot_id: "",
                                        }));
                                        setPresentBalance(null);
                                    }}
                                    isClearable
                                    placeholder="Search & Select Depot..."
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        <div className="col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <User size={14} /> Search & Select Customer
                            </label>
                            <Select
                                options={filteredCustomerOptions}
                                value={filteredCustomerOptions.find(
                                    (c) => c.value === formData.customer_id,
                                )}
                                onChange={handleCustomerChange}
                                isLoading={isLoading}
                                placeholder="Type Organization or Owner Name..."
                                isClearable
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="col-span-2 grid grid-cols-1 md:grid-cols-2 gap-1">
                            <Input
                                label="Date"
                                name="payment_date"
                                type="date"
                                icon={Calendar}
                                value={formData.payment_date}
                                onChange={handleChange}
                                className="w-full"
                                required
                            />

                            <div className="form-group">
                                <label className="text-label flex items-center gap-2 mb-1">
                                    <Building2 size={14} /> Payment Method
                                </label>

                                <select
                                    name="payment_method"
                                    className="form-control"
                                    value={formData.payment_method}
                                    onChange={handleChange}
                                >
                                    {formData.transaction_type === "payment" ? (
                                        <>
                                            <option value="cash">Cash</option>
                                            <option value="bank">Bank</option>
                                            <option value="cheque">Cheque</option>
                                            <option value="card">Debit/Credit Card</option>
                                            <option value="discount">Discount</option>
                                            <option value="gift">Gift</option>
                                            <option value="other">Other</option>
                                        </>
                                    ) : (
                                        <option value="other">Manual Correction</option>
                                    )}
                                </select>
                            </div>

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

                            <Input
                                label="In Words"
                                className="text-muted w-full font-semibold text-[var(--primary)]"
                                readOnly
                                value={formData.amount ? numberToWords(formData.amount) : ""}
                            />
                        </div>
                        <div className="col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <FileText size={14} /> Remarks/Note
                            </label>
                            <textarea
                                rows="3"
                                name="note"
                                className="form-control"
                                value={formData.note}
                                onChange={handleChange}
                                placeholder="Enter note if you needed!..."
                            />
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
                                ? "Processing..."
                                : isEditMode
                                    ? "Update Collection"
                                    : "Post Collection"}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default CustomerCollection;