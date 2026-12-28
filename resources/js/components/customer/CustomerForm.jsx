import React, { useState, useEffect, useCallback } from "react";
import {
    ArrowLeft,
    Save,
    Building2,
    User,
    Mail,
    Phone,
    MapPin,
    CheckCircle2,
    Users,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import { useNavigate, useParams } from "react-router-dom";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";

const CustomerForm = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const { id } = useParams();
    const isEditMode = !!id;

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin =
        userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem("depot_id");

    const [formData, setFormData] = useState({
        depot_id: "",
        organization_name: "",
        owner_name: "",
        email: "",
        phone: "",
        address: "",
    });

    const [depotOptions, setDepotOptions] = useState([]);
    const [loading, setLoading] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const fetchDepots = useCallback(async () => {
        if (isSuperAdmin) {
            try {
                const response = await axios.get("/api/depot-list");
                const options = (response.data || []).map((d) => ({
                    value: String(d.id),
                    label: d.name.toUpperCase(),
                }));
                setDepotOptions(options);
            } catch (error) {
                console.error("Depot fetch error:", error);
            }
        }
    }, [isSuperAdmin]);

    const fetchCustomerData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/customer-show/${id}`);
                const customerData = response.data.data;

                setFormData({
                    depot_id: String(customerData.depot_id || ""),
                    organization_name: customerData.organization_name || "",
                    owner_name: customerData.owner_name || "",
                    email: customerData.email || "",
                    phone: customerData.phone || "",
                    address: customerData.address || "",
                });
            } catch (error) {
                SweetAlert.error("Error!", "Could not load customer data.");
                navigate("/customer-list");
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        fetchDepots();
        fetchCustomerData();

        if (!id && !isSuperAdmin && userDepotId) {
            setFormData((prev) => ({
                ...prev,
                depot_id: String(userDepotId),
            }));
        }
    }, [fetchDepots, fetchCustomerData, id, isSuperAdmin, userDepotId]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSelectChange = (selectedOption) => {
        setFormData({
            ...formData,
            depot_id: selectedOption ? selectedOption.value : "",
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            SweetAlert.error(
                "Attention!",
                "Please select an assigned depot before saving."
            );
            return;
        }

        const result = await SweetAlert.confirm(
            id ? "Update Registry?" : "Confirm Registration?",
            "Verify all entity details before proceeding."
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = {
                    ...formData,
                    email: typeof formData.email === "string" && formData.email.trim() !== "" ? formData.email.trim() : null,
                };
                if (!isSuperAdmin) {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/customer-update/${id}`, dataToSubmit);
                    SweetAlert.toast("Registry modified successfully.", "success");
                } else {
                    await axios.post("/api/customer-store", dataToSubmit);
                    SweetAlert.toast("New customer enrollment completed.", "success");
                }
                navigate("/customer-list");
            } catch (error) {
                const errorMsg =
                    error.response?.data?.message || "Storage protocol failure.";
                SweetAlert.error("Error!", errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    const inputClass =
        "w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition shadow-none";
    const labelClass =
        "text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1";

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <Users size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t("modify_customer_record", "Modify Customer Record") : t("new_customer_registration", "New Customer Registration")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("customer_form_sub", "Register business identity, representative contact, and office address.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/customer-list")}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none"
                >
                    <ArrowLeft size={14} /> {isBn ? "কাস্টমার তালিকা" : "Customer List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* SECTION 1: BASIC INFORMATION */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Building2 size={13} className="text-[var(--primary)]" />
                        {t("organization_details", "1. Organization Details")}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `কাস্টমার আইডি #${id}` : `Customer ID #${id}`) : (isBn ? "নতুন রেকর্ড" : "New Record")}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)] space-y-2.5">
                    {isSuperAdmin && (
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {isBn ? "নির্ধারিত ডিপো" : "Assigned Depot"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={depotOptions}
                                value={depotOptions.find((opt) => opt.value === formData.depot_id) || null}
                                onChange={handleSelectChange}
                                styles={customSelectStyles}
                                placeholder={isBn ? "ডিপো সার্চ ও নির্ধারণ করুন..." : "Search & Select Depot..."}
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {t("organization_name", "Organization Name")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="organization_name"
                                value={formData.organization_name}
                                onChange={handleChange}
                                placeholder={isBn ? "প্রতিষ্ঠানের নাম" : "Legal Business Name"}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t("owner_representative", "Owner / Representative")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                placeholder={isBn ? "পূর্ণ নাম" : "Full Name"}
                                required
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 2: CONTACT & ADDRESS */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone size={13} className="text-[var(--primary)]" />
                        {t("contact_address", "2. Contact & Address")}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>
                                <Mail size={13} className="text-[var(--primary)]" />
                                {t("official_email", "Official Email")}
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="contact@business.com"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Phone size={13} className="text-[var(--primary)]" />
                                {t("contact_number", "Contact Number")}
                            </label>
                            <input
                                type="text"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="+880 1XXX-XXXXXX"
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            <MapPin size={13} className="text-[var(--primary)]" />
                            {t("office_address", "Registered Office Address")}
                        </label>
                        <textarea
                            name="address"
                            rows="2"
                            value={formData.address}
                            onChange={handleChange}
                            placeholder={isBn ? "রাস্তা, এলাকা, শহর ও পোস্টাল কোড..." : "Street, Area, City and Postal Code..."}
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] shadow-none"
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn ? "তালিকায় সংরক্ষণের আগে কাস্টমারের তথ্য যাচাই করে নিন।" : "Verify customer details before saving to the registry."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/customer-list")}
                            className="h-8 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold shadow-none"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-8 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none"
                        >
                            <Save size={14} />
                            {loading
                                ? "Processing..."
                                : isEditMode
                                    ? t("update_customer", "Update Customer")
                                    : t("save_customer", "Save Customer")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default CustomerForm;
