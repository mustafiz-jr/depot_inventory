import React, { useState, useEffect, useCallback } from "react";
import {
    ArrowLeft,
    Save,
    Building2,
    User,
    Mail,
    Phone,
    MapPin,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import { useNavigate, useParams } from "react-router-dom";
import Input from "../form/Input";
import Select from "react-select"; // react-select ইমপোর্ট করা হয়েছে

const CustomerForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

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

    const [depotOptions, setDepotOptions] = useState([]); // react-select এর ফরম্যাটে ডাটা
    const [loading, setLoading] = useState(false);

    // react-select custom styles
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            padding: "2px",
            fontSize: "0.875rem",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, fontSize: "0.875rem", zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                  ? "#f3f4f6"
                  : "white",
            color: state.isSelected ? "white" : "black",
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

    // react-select handle change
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
                "Please select an assigned depot before saving.",
            );
            return;
        }

        const result = await SweetAlert.confirm(
            id ? "Update Registry?" : "Confirm Registration?",
            "Verify all entity details before proceeding.",
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };
                if (!isSuperAdmin) {
                    dataToSubmit.depot_id = userDepotId;
                }

                if (id) {
                    await axios.put(`/api/customer-update/${id}`, dataToSubmit);
                    SweetAlert.success(
                        "Updated!",
                        "Registry modified successfully.",
                    );
                } else {
                    await axios.post("/api/customer-store", dataToSubmit);
                    SweetAlert.success(
                        "Saved!",
                        "New customer enrollment completed.",
                    );
                }
                navigate("/customer-list");
            } catch (error) {
                const errorMsg =
                    error.response?.data?.message ||
                    "Storage protocol failure.";
                SweetAlert.error("Error!", errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                {/* Header Section */}
                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate("/customer-list")}
                        className="back-btn"
                    >
                        <ArrowLeft size={20} />
                        Back to Registry
                    </button>
                    <h2 className="page-title">
                        {id
                            ? "Modify Customer Record"
                            : "New Customer Registration"}
                    </h2>
                </div>

                <div className="space-y-2">
                    <form onSubmit={handleSubmit} className="space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {/* Depot Selection with react-select */}
                            {isSuperAdmin && (
                                <div className="col-span-1 md:col-span-2">
                                    <label className="form-label flex items-center gap-2">
                                        <Building2 size={16} /> Select Depot *
                                    </label>
                                    <Select
                                        options={depotOptions}
                                        value={depotOptions.find(
                                            (opt) =>
                                                opt.value === formData.depot_id,
                                        )}
                                        onChange={handleSelectChange}
                                        styles={customSelectStyles}
                                        placeholder="-- SEARCH & SELECT TARGET DEPOT --"
                                        isSearchable={true}
                                        isClearable={true}
                                    />
                                </div>
                            )}

                            <Input
                                label="Organization Name"
                                name="organization_name"
                                value={formData.organization_name}
                                onChange={handleChange}
                                placeholder="Legal Business Name"
                                icon={Building2}
                                required
                            />

                            <Input
                                label="Owner / Representative"
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                placeholder="Full Name"
                                icon={User}
                                required
                            />

                            <Input
                                type="email"
                                label="Official Email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="contact@business.com"
                                icon={Mail}
                            />

                            <Input
                                label="Contact Number"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="+880 1XXX-XXXXXX"
                                icon={Phone}
                            />

                            <div className="form-group col-span-1 md:col-span-2">
                                <label className="text-label flex items-center gap-1">
                                    <MapPin size={16} /> Registered Office
                                    Address
                                </label>
                                <textarea
                                    name="address"
                                    rows="3"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="form-control"
                                    placeholder="Street, Area, City and Postal Code..."
                                ></textarea>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate("/customer-list")}
                                className="btn btn-delete border-red-500 border"
                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3 "
                            >
                                <Save size={18} />
                                {loading
                                    ? "PROCESSING..."
                                    : id
                                      ? "Update Customer Registry"
                                      : "Save Customer"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CustomerForm;
