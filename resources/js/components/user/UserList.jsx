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
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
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
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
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
                <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary">
                        <User size={14} />
                    </div>
                    <div className="truncate">
                        <div className="font-medium text-sm flex items-center gap-1">
                            {row.name}
                        </div>
                        <div className="text-xs flex gap-1 items-center text-gray-500">
                            <Mail size={10} /> {row.email}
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
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                        <ShieldCheck size={12} className="text-muted-foreground" />
                        <span className="text-xs">
                            {row.role?.name || (isBn ? 'রোল নেই' : 'No Role')}
                        </span>
                    </div>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1.5">
                            <Building2 size={12} className="text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">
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
                headers: { "X-Admin-Password": adminPassword },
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
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('user_management', 'User Management')}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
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
                            className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                        >
                            <Plus size={14} /> {t('add_user', 'Add User')}
                        </button>
                    )}
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t('search_users', 'Search users...')}
                            className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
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
                            />
                        </div>
                    )}
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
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
        </div>
    );
};

export default UserList;