import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Search, ShieldCheck, Hash, FileText,
    Activity, Users, AlertCircle
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import { useLanguage } from "../../context/LanguageContext";

const RoleList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);

    const isSuperAdmin = localStorage.getItem("role_id") === "1";

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get("/api/role-list");
            const data = response.data.data || response.data;
            setRoles(data);
        } catch (error) {
            console.error("Error fetching roles:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? "ক্রমিক" : "SL"}</span>
                </div>
            ),
            width: "5%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {index + 1}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-primary" />
                    <span>{isBn ? "রোলের নাম" : "Role Name"}</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <div className="flex items-center gap-2.5">
                    <div className="neu-well-inline flex items-center justify-center w-8 h-8 rounded-xl text-[var(--primary)] shrink-0">
                        <ShieldCheck size={14} />
                    </div>
                    <span className="font-semibold text-sm text-[var(--text-primary)]">{row.name}</span>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>{isBn ? "অবস্থা" : "Status"}</span>
                </div>
            ),
            align: "text-center",
            width: '20%',
            render: (row) => (
                <span
                    className={` ${row.is_active
                        ? "active-badge"
                        : "inactive-badge"
                        }`}
                >
                    <Activity size={10} />
                    {row.is_active ? (isBn ? "চালু" : "Active") : (isBn ? "বন্ধ" : "Inactive")}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <FileText size={14} className="text-primary" />
                    <span>{isBn ? "বিবরণ" : "Description"}</span>
                </div>
            ),
            width: "%",
            render: (row) => (
                <div className="flex items-start gap-1.5 text-xs">
                    <FileText size={12} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">
                        {row.description || (isBn ? "কোনো বিবরণ দেওয়া হয়নি" : "No description provided")}
                    </span>
                </div>
            ),
        },

    ];

    const handleEdit = (row) => navigate(`/role-update/${row.id}`);
    const handleDelete = async (id) => {
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? "রোল ডিলিট করতে আপনার বর্তমান পাসওয়ার্ড দিন (এই কাজটি আর ফেরানো যাবে না)।"
                : "Enter your Super Admin password to delete this role. This cannot be undone."
        );
        if (!adminPassword) return;

        try {
            await axios.delete(`/api/role-delete/${id}`, {
                data: { admin_password: adminPassword },
            });
            setRoles(roles.filter((r) => r.id !== id));
            SweetAlert.toast("Role has been deleted.", "success");
        } catch (error) {
            const msg = error.response?.data?.message || "Failed to delete role.";
            SweetAlert.error("Error!", msg);
        }
    };

    const filteredRoles = roles.filter((r) =>
        r.name.toLowerCase().includes(searchTerm.toLowerCase()),
    );

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredRoles.length, 1) : itemsPerPage;
    const paginatedData = filteredRoles.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage,
    );

    return (
        <div className="neu-role-list w-full p-2.5 sm:p-3 space-y-3">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Users size={18} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("role_management", "Role Management")}
                            </h1>
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                {filteredRoles.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("role_management_sub", "Manage system access roles and descriptions.")}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => navigate("/role-create")}
                    className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                >
                    <Plus size={14} /> {t("add_role", "Add Role")}
                </button>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3">
                <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl border border-[var(--neu-bevel)] transition">
                    <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                    <input
                        type="text"
                        placeholder={t("search_roles", "Search roles...")}
                        className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                rowAnimation="dr-row-slide-left"
                extraActions={isSuperAdmin ? (row, isMobile) => (
                    <button
                        type="button"
                        onClick={() => navigate(`/permissions/roles/${row.id}`)}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                        title={isBn ? "রোল পারমিশন" : "Role Permissions"}
                    >
                        <ShieldCheck size={isMobile ? 14 : 15} />
                    </button>
                ) : null}
                onEdit={isSuperAdmin ? handleEdit : null}
                onDelete={isSuperAdmin ? handleDelete : null}
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredRoles.length}
                loading={loading}
            />
            <style>{`
                @media (min-width: 1024px) {
                    .neu-role-list h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-role-list p {
                        font-size: 0.875rem !important;
                    }
                    .neu-role-list .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-role-list .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-role-list .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-role-list input {
                        font-size: 0.9rem !important;
                    }
                    .neu-role-list button {
                        font-size: 0.84rem !important;
                    }
                    .neu-role-list .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-role-list .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default RoleList;