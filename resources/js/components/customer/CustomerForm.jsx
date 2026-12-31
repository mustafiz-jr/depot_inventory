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
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            height: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 18%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, padding: "0 10px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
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
        "neu-well-inline w-full h-10 px-3 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-xs sm:text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    return (
        <div className="neu-customer-form w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Users size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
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
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? "কাস্টমার তালিকা" : "Customer List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: BASIC INFORMATION */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Building2 size={14} className="text-[var(--primary)]" />
                        {t("organization_details", "1. Organization Details")}
                    </span>
                    <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                        {isEditMode ? (isBn ? `কাস্টমার আইডি #${id}` : `Customer ID #${id}`) : (isBn ? "নতুন রেকর্ড" : "New Record")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3.5">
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
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone size={14} className="text-[var(--primary)]" />
                        {t("contact_address", "2. Contact & Address")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                            className="neu-well-inline w-full px-3 py-2.5 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] transition"
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isBn ? "তালিকায় সংরক্ষণের আগে কাস্টমারের তথ্য যাচাই করে নিন।" : "Verify customer details before saving to the registry."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/customer-list")}
                            className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={14} />
                            {loading
                                ? (isBn ? "প্রসেসিং..." : "Processing...")
                                : isEditMode
                                    ? t("update_customer", "Update Customer")
                                    : t("save_customer", "Save Customer")}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-customer-form h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-customer-form p {
                        font-size: 0.875rem !important;
                    }
                    .neu-customer-form label {
                        font-size: 0.86rem !important;
                    }
                    .neu-customer-form input,
                    .neu-customer-form textarea,
                    .neu-customer-form .react-select__control {
                        font-size: 0.92rem !important;
                    }
                    .neu-customer-form button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default CustomerForm;
