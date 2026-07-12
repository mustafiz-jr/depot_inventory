import React, { useState, useEffect, useCallback } from "react";
import {
    ArrowLeft,
    Save,
    Building2,
    ShieldCheck,
    Power,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import { useNavigate, useParams } from "react-router-dom";
import Input from "../form/Input";
import Select from 'react-select';

const UserForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();

    const currentUserRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = currentUserRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    useEffect(() => {
        if (!isSuperAdmin) {
            SweetAlert.error("Access Denied", "You are not authorized to manage users.");
            navigate("/user-management");
        }
    }, [isSuperAdmin, navigate]);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
        role_id: "",
        depot_id: "",
        status: 1,
    });

    const [depots, setDepots] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);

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

    const fetchDependencies = useCallback(async () => {
        try {
            const [roleRes, depotRes] = await Promise.all([
                axios.get("/api/role-list"),
                axios.get("/api/depot-list")
            ]);

            const roleOptions = (roleRes.data.data || roleRes.data || []).map(r => ({
                value: String(r.id),
                label: r.name
            }));
            setRoles(roleOptions);

            const depotOptions = (depotRes.data.data || depotRes.data || []).map(d => ({
                value: String(d.id),
                label: d.name
            }));
            setDepots(depotOptions);
        } catch (error) {
            console.error("Dependency fetch error:", error);
        }
    }, []);

    const fetchUserData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/user-show/${id}`);
                const userData = response.data.data || response.data;
                setFormData({
                    name: userData.name || "",
                    email: userData.email || "",
                    password: "",
                    password_confirmation: "",
                    role_id: String(userData.role_id) || "",
                    depot_id: String(userData.depot_id) || "",
                    status: userData.status ?? 1,
                });
            } catch {
                SweetAlert.error("Error!", "Could not load user data.");
                navigate("/user-management");
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        if (isSuperAdmin) {
            fetchDependencies();
            fetchUserData();
        }
    }, [isSuperAdmin, fetchDependencies, fetchUserData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSelectChange = (field, selectedOption) => {
        setFormData(prev => ({ ...prev, [field]: selectedOption ? selectedOption.value : "" }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.depot_id) {
            SweetAlert.error("Error!", "Please assign a depot.");
            return;
        }

        if (!formData.role_id) {
            SweetAlert.error("Error!", "Select a role.");
            return;
        }

        if (!id && !formData.password) {
            SweetAlert.error("Error!", "Password is required for new user.");
            return;
        }

        if (formData.password && formData.password !== formData.password_confirmation) {
            SweetAlert.error("Error!", "Password confirmation does not match.");
            return;
        }

        const result = await SweetAlert.confirm(
            id ? "Update User Record?" : "Confirm Registration?",
            "Verify all details before saving.",
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const dataToSubmit = { ...formData };
                if (id && !dataToSubmit.password) {
                    delete dataToSubmit.password;
                    delete dataToSubmit.password_confirmation;
                } else {
                    delete dataToSubmit.password_confirmation;
                }

                if (id) {
                    await axios.put(`/api/user-update/${id}`, dataToSubmit);
                    SweetAlert.toast("User modified successfully.", "success");
                } else {
                    await axios.post("/api/user-store", dataToSubmit);
                    SweetAlert.toast("User registered successfully.", "success");
                }
                navigate("/user-management");
            } catch (error) {
                const errorMsg = error.response?.data?.message || "Failed to save user.";
                SweetAlert.error("Error!", errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                <div className="flex justify-between items-center mb-4">
                    <button onClick={() => navigate("/user-management")} className="back-btn">
                        <ArrowLeft size={16} /> Back to List
                    </button>
                    <h2 className="page-title">
                        {id ? "Update User Access" : "Create New User"}
                    </h2>
                </div>

                <form onSubmit={handleSubmit} className="space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div className="form-group">
                            <label className="text-label mb-1.5 flex items-center gap-1">
                                <Building2 size={14} /> Assigned Depot *
                            </label>
                            <Select
                                options={depots}
                                value={depots.find(d => d.value === String(formData.depot_id))}
                                onChange={(opt) => handleSelectChange('depot_id', opt)}
                                styles={customSelectStyles}
                                placeholder="Select Depot"
                                isClearable
                            />
                        </div>

                        <div className="form-group">
                            <label className="text-label mb-1.5 flex items-center gap-1">
                                <ShieldCheck size={14} /> Assign Role *
                            </label>
                            <Select
                                options={roles}
                                value={roles.find(r => r.value === String(formData.role_id))}
                                onChange={(opt) => handleSelectChange('role_id', opt)}
                                styles={customSelectStyles}
                                placeholder="Select Role"
                                isClearable
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <Input
                            label="Full Name"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Full name"
                            required
                        />

                        <Input
                            label="Email"
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="example@mail.com"
                            required
                        />

                        <Input
                            label="Password"
                            name="password"
                            type="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="••••••••"
                            required={!id}
                        />

                        <Input
                            label="Confirm Password"
                            name="password_confirmation"
                            type="password"
                            value={formData.password_confirmation}
                            onChange={handleChange}
                            placeholder="••••••••"
                            required={!id || !!formData.password}
                        />

                        <div className="form-group">
                            <label className="text-label flex items-center gap-1 mb-1">
                                <Power size={14} /> Status
                            </label>
                            <select
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                                className="form-control"
                            >
                                <option value={1}>Active</option>
                                <option value={0}>Inactive</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="btn btn-delete border-red-500 border"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-primary w-full font-bold flex justify-center items-center gap-2"
                        >
                            <Save size={16} />
                            {loading ? "Processing..." : id ? "Update User" : "Register User"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default UserForm;