import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, User, Mail, Building2, ShieldCheck,
    Hash, Activity, Users
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';
import { useLanguage } from '../../context/LanguageContext';

const UserList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [users, setUsers] = useState([]);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");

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

    const fetchData = async () => {
        setLoading(true);
        try {
            const [userRes, depotRes] = await Promise.all([
                axios.get('/api/user-list'),
                isSuperAdmin ? axios.get('/api/depot-list').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
            ]);

            const userData = userRes.data.data || userRes.data || [];
            setUsers(userData);

            const formattedDepots = [
                { value: "all", label: "ALL DEPOTS" },
                ...(depotRes.data || []).map(d => ({
                    value: String(d.id),
                    label: d.name.toUpperCase()
                }))
            ];
            setDepotOptions(formattedDepots);

        } catch (error) {
            console.error("Error fetching user data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleDepotChange = (selectedOption) => {
        setSelectedDepot(selectedOption ? selectedOption.value : "all");
        setCurrentPage(1);
    };

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? 'ক্রমিক' : 'SL'}</span>
                </div>
            ),
            width: '2%',
            align: 'text-center',
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {index + 1}
                </span>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={14} className="text-primary" />
                    <span>{isBn ? 'ব্যবহারকারীর পরিচয়' : 'User Identity'}</span>
                </div>
            ),
            render: (row) => (
                <div className="flex items-center gap-2.5">
                    <div className="neu-well-inline flex items-center justify-center w-8 h-8 rounded-xl text-[var(--primary)] shrink-0">
                        <User size={14} />
                    </div>
                    <div className="truncate">
                        <div className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-1">
                            {row.name}
                        </div>
                        <div className="text-xs flex gap-1 items-center text-[var(--text-muted)]">
                            <Mail size={11} className="shrink-0" /> {row.email}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    {isSuperAdmin ? (
                        <>
                            <ShieldCheck size={14} className="text-primary" />
                            <Building2 size={14} className="text-primary" />
                        </>
                    ) : (
                        <ShieldCheck size={14} className="text-primary" />
                    )}
                    <span>{isSuperAdmin ? (isBn ? 'রোল ও ডিপো' : 'Role & Depot') : (isBn ? 'রোল' : 'Role')}</span>
                </div>
            ),
            render: (row) => (
                <div className="flex flex-col items-start gap-1">
                    <span className="neu-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-primary)]">
                        <ShieldCheck size={11} className="text-[var(--primary)] shrink-0" />
                        {row.role?.name || (isBn ? 'রোল নেই' : 'No Role')}
                    </span>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] pl-0.5">
                            <Building2 size={11} className="shrink-0" />
                            <span>
                                {row.depot?.name || (isBn ? 'সকল ডিপো অ্যাক্সেস' : 'Global Access')}
                            </span>
                        </div>
                    )}
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>{isBn ? 'অবস্থা' : 'Status'}</span>
                </div>
            ),
            align: 'text-center',
            render: (row) => (
                <span
                    className={`${Number(row.status) === 1 ? "active-badge" : "inactive-badge"}`}
                >
                    <Activity size={9} />
                    {Number(row.status) === 1 ? (isBn ? 'চালু' : 'Active') : (isBn ? 'লকড' : 'Locked')}
                </span>
            )
        }
    ];

    const handleEdit = (row) => navigate(`/user-update/${row.id}`);
    const handleDelete = async (id) => {
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? "এই ইউজার ডিলিট করতে আপনার বর্তমান পাসওয়ার্ড দিন (সাথে সাথে অ্যাক্সেস বন্ধ হয়ে যাবে)।"
                : "Enter your Super Admin password to delete this user immediately."
        );
        if (!adminPassword) return;

        try {
            await axios.delete(`/api/user-delete/${id}`, {
                data: { admin_password: adminPassword },
            });
            setUsers(prev => prev.filter(u => u.id !== id));
            SweetAlert.toast('User record purged.', 'success');
        } catch (error) {
            SweetAlert.error('Error!', error.response?.data?.message || 'Failed to Delete account.');
        }
    };

    const filteredUsers = users.filter(u => {
        const matchesSearch =
            (u.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (u.email?.toLowerCase() || "").includes(searchTerm.toLowerCase());

        const matchesDepot = selectedDepot === "all" || String(u.depot_id) === selectedDepot;

        return matchesSearch && matchesDepot;
    });

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredUsers.length, 1) : itemsPerPage;
    const paginatedData = filteredUsers.slice((currentPage - 1) * effectiveItemsPerPage, currentPage * effectiveItemsPerPage);

    return (
        <div className="neu-user-list w-full p-2.5 sm:p-3 space-y-3">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Users size={18} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('user_management', 'User Management')}
                            </h1>
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                {filteredUsers.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('user_management_sub', 'Manage system users, roles, and depot access.')}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ListImportExport
                        listType="users"
                        onImportSuccess={fetchData}
                    />
                    {isSuperAdmin && (
                        <button
                            type="button"
                            onClick={() => navigate('/user-create')}
                            className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={14} /> {t('add_user', 'Add User')}
                        </button>
                    )}
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                    <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl border border-[var(--neu-bevel)] flex-1 transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t('search_users', 'Search users...')}
                            className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full md:w-56 shrink-0">
                            <Select
                                options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                onChange={handleDepotChange}
                                styles={customSelectStyles}
                                isSearchable={true}
                                isClearable={true}
                                placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                classNamePrefix="react-select"
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                rowAnimation="dr-row-slide-right"
                onEdit={isSuperAdmin ? handleEdit : undefined}
                onDelete={isSuperAdmin ? handleDelete : undefined}
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredUsers.length}
                loading={loading}
            />
            <style>{`
                @media (min-width: 1024px) {
                    .neu-user-list h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-user-list p {
                        font-size: 0.875rem !important;
                    }
                    .neu-user-list .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-user-list .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-user-list .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-user-list input,
                    .neu-user-list .react-select__control {
                        font-size: 0.9rem !important;
                    }
                    .neu-user-list button {
                        font-size: 0.84rem !important;
                    }
                    .neu-user-list .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-user-list .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default UserList;