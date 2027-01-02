import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus,
    Search,
    Building2,
    MapPin,
    Phone,
    User,
    Hash,
    Home,
    Users,
    Activity,
    Power,
    Edit,
    Clock,
    Calendar,
    ShieldCheck,
    Wallet,
    LogIn as LogInIcon,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import { useLanguage } from "../../context/LanguageContext";

const DepotList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    // ---------------------------------------------------------
    // Super Admin check (from localStorage)
    // ---------------------------------------------------------
    const isSuperAdmin = () => {
        try {
            const role = (localStorage.getItem("user_role") || "")
                .toLowerCase()
                .trim();
            return (
                role === "super-admin" || role === "super admin" || role === "1"
            );
        } catch {
            return false;
        }
    };

    // ---------------------------------------------------------
    // DATA FETCH
    // ---------------------------------------------------------
    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get("/api/depot-list");
            setDepots(response.data || []);
        } catch (error) {
            SweetAlert.error("Error", "Failed to load depot data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // ---------------------------------------------------------
    // HANDLERS
    // ---------------------------------------------------------
    const handleToggleStatus = async (id, currentStatus) => {
        const action = currentStatus ? "deactivate" : "activate";
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? currentStatus
                    ? "এই ডিপো বন্ধ করতে আপনার বর্তমান পাসওয়ার্ড দিন।"
                    : "এই ডিপো চালু করতে আপনার বর্তমান পাসওয়ার্ড দিন।"
                : `Enter your Super Admin password to ${action} this depot.`,
        );
        if (!adminPassword) return;

        try {
            await axios.put(`/api/depot-toggle-status/${id}`, {
                admin_password: adminPassword,
            });
            SweetAlert.toast(`Depot ${action}d successfully.`, "success");
            fetchData();
        } catch (error) {
            SweetAlert.error(
                "Error!",
                error.response?.data?.message || "Failed to toggle status.",
            );
        }
    };

    const handleEdit = (row) => {
        navigate(`/depot-update/${row.id}`);
    };

    // ---------------------------------------------------------
    // LOGIN AS DEPOT (super admin only)
    // ---------------------------------------------------------
    const handleLoginAsDepot = async (row) => {
        try {
            const res = await axios.post(`/api/login-as-depot/${row.id}`);
            if (res.data?.status === "success") {
                const u = res.data.user;
                const roleNameRaw = u?.role?.name || "";
                const formattedRole = roleNameRaw.toLowerCase().replace(/\s+/g, "-");

                localStorage.setItem("user_name", u?.name || "");
                localStorage.setItem("user_email", u?.email || "");
                localStorage.setItem("user_role", u?.role?.slug || formattedRole);
                localStorage.setItem("role_name", roleNameRaw);
                localStorage.setItem("role_id", String(u?.role_id ?? ""));

                if (u?.depot) {
                    localStorage.setItem("depot_id", String(u.depot.id));
                    localStorage.setItem("depot_name", u.depot.name || "");
                    localStorage.setItem("owner_name", u.depot.owner_name || u?.name || "");
                    localStorage.setItem("depot_username", u.depot.username || "");
                    if (u.depot.logo_url) {
                        localStorage.setItem("depot_logo_url", u.depot.logo_url);
                    } else {
                        localStorage.removeItem("depot_logo_url");
                    }
                }

                // Save impersonation metadata (verified server-side in session)
                localStorage.setItem(
                    "impersonating_admin_name",
                    res.data.impersonating_admin_name || "Super Admin",
                );

                // Full reload to cleanly switch router basename & permissions
                window.location.replace(res.data.redirect || "/dashboard");
            }
        } catch (error) {
            SweetAlert.error(
                "Error!",
                error.response?.data?.message || "Failed to login as depot.",
            );
        }
    };

    // ---------------------------------------------------------
    // HELPERS
    // ---------------------------------------------------------
    const formatNumber = (num) => (Number(num) || 0).toLocaleString("en-US");

    const formatDate = (dateStr) => {
        if (!dateStr) return "—";
        try {
            return new Date(dateStr).toLocaleDateString("en-GB", {
                year: "numeric",
                month: "short",
                day: "numeric",
            });
        } catch {
            return "—";
        }
    };

    const getTotalOpeningBalance = (row) => {
        return (
            (Number(row.opening_bank_balance) || 0) +
            (Number(row.opening_mobile_bank_balance) || 0) +
            (Number(row.opening_cash_balance) || 0)
        );
    };

    const getBalanceTooltip = (row) => {
        const cash = Number(row.opening_cash_balance) || 0;
        const bank = Number(row.opening_bank_balance) || 0;
        const mobile = Number(row.opening_mobile_bank_balance) || 0;
        return [
            `${isBn ? "ক্যাশ" : "Cash"}: ৳ ${formatNumber(cash)}`,
            `${isBn ? "ব্যাংক" : "Bank"}: ৳ ${formatNumber(bank)}`,
            `${isBn ? "মোবাইল" : "Mobile"}: ৳ ${formatNumber(mobile)}`,
        ].join("  |  ");
    };

    // ---------------------------------------------------------
    // FILTER & PAGINATION
    // ---------------------------------------------------------
    const filteredDepots = depots.filter(
        (d) =>
            (d.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (d.username?.toLowerCase() || "").includes(
                searchTerm.toLowerCase(),
            ) ||
            (d.owner_name?.toLowerCase() || "").includes(
                searchTerm.toLowerCase(),
            ) ||
            (d.phone?.toLowerCase() || "").includes(searchTerm.toLowerCase()),
    );

    const effectiveItemsPerPage =
        itemsPerPage === "all"
            ? Math.max(filteredDepots.length, 1)
            : itemsPerPage;
    const paginatedData = filteredDepots.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage,
    );

    // ---------------------------------------------------------
    // COLUMNS
    // ---------------------------------------------------------
    const columns = [
        // 1. SL
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? "ক্রমিক" : "SL"}</span>
                </div>
            ),
            width: "4%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">{index + 1}</span>
            ),
        },

        // 2. Depot Details
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Building2 size={14} className="text-primary" />
                    <span>{isBn ? "ডিপোর বিবরণ" : "Depot Details"}</span>
                </div>
            ),
            width: "18%",
            render: (row) => {
                const logoSrc = row.logo_url || (row.logo ? `/${row.logo}` : "");
                return (
                    <div className="flex items-center gap-2.5">
                        <div className="neu-well-inline flex items-center justify-center w-9 h-9 rounded-xl text-[var(--primary)] shrink-0 overflow-hidden bg-[var(--bg-card)] border border-[var(--neu-bevel)]">
                            {logoSrc ? (
                                <>
                                    <img
                                        src={logoSrc}
                                        alt={row.name}
                                        className="w-full h-full object-contain p-0.5"
                                        onError={(e) => {
                                            e.currentTarget.style.display = "none";
                                            const fallback = e.currentTarget.nextElementSibling;
                                            if (fallback) fallback.style.display = "flex";
                                        }}
                                    />
                                    <span className="hidden items-center justify-center w-full h-full">
                                        <Home size={14} />
                                    </span>
                                </>
                            ) : (
                                <Home size={14} />
                            )}
                        </div>
                        <div className="min-w-0">
                            <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                                {row.name}
                            </div>
                            <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                <Hash size={10} />
                                {isBn ? "ইউজার" : "User"}: {row.username}
                            </div>
                        </div>
                    </div>
                );
            },
        },

        // 3. Owner
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    <span>{isBn ? "মালিক" : "Owner"}</span>
                </div>
            ),
            width: "14%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                        <User
                            size={12}
                            className="text-muted-foreground shrink-0"
                        />
                        <span className="text-body truncate">
                            {row.owner_name || "—"}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Phone
                            size={11}
                            className="text-muted-foreground shrink-0"
                        />
                        <span className="text-small">{row.phone || "—"}</span>
                    </div>
                </div>
            ),
        },

        // 4. Address
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-primary" />
                    <span>{isBn ? "ঠিকানা" : "Address"}</span>
                </div>
            ),
            width: "13%",
            render: (row) => (
                <div className="flex items-start gap-1.5">
                    <MapPin
                        size={11}
                        className="text-muted-foreground mt-0.5 shrink-0"
                    />
                    <span className="text-xs text-body line-clamp-2 break-words">
                        {row.address || "—"}
                    </span>
                </div>
            ),
        },

        // 5. Total Opening Balance
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Wallet size={14} className="text-primary" />
                    <span>{isBn ? "ওপেনিং ব্যালেন্স" : "Opening Balance"}</span>
                </div>
            ),
            width: "11%",
            align: "text-right",
            render: (row) => {
                const total = getTotalOpeningBalance(row);
                return (
                    <div
                        className="text-right cursor-help"
                        title={getBalanceTooltip(row)}
                    >
                        <div className="font-semibold text-sm text-[var(--text-primary)] tabular-nums">
                            ৳ {formatNumber(total)}
                        </div>
                    </div>
                );
            },
        },

        // 6. Status
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>{isBn ? "অবস্থা" : "Status"}</span>
                </div>
            ),
            width: "8%",
            render: (row) => (
                <div
                    className={`${row.status === 1 ? "active-badge" : "inactive-badge"}`}
                >
                    <span
                        className={`w-2 h-2 rounded-full ${row.status === 1 ? "bg-green-500" : "bg-red-500"}`}
                    ></span>
                    {row.status === 1
                        ? isBn
                            ? "চালু"
                            : "Active"
                        : isBn
                          ? "বন্ধ"
                          : "Inactive"}
                </div>
            ),
        },

        // 7. Started
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-primary" />
                    <span>{isBn ? "শুরুর সময়" : "Started"}</span>
                </div>
            ),
            width: "9%",
            render: (row) => (
                <div className="text-xs text-body">
                    {formatDate(row.created_at)}
                </div>
            ),
        },

        // 8. Cutoff Date
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-primary" />
                    <span>{isBn ? "কাটঅফ তারিখ" : "Cutoff Date"}</span>
                </div>
            ),
            width: "9%",
            render: (row) => (
                <div className="text-xs text-body">
                    {formatDate(row.accounting_spine_cutoff_date)}
                </div>
            ),
        },

        // 9. Deactivation (auto — subscription expiry)
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-primary" />
                    <span>{isBn ? "ডিঅ্যাক্টিভেশন" : "Deactivation"}</span>
                </div>
            ),
            width: "12%",
            render: (row) => {
                const expiry = row.subscription?.expiry_date;

                if (!expiry) {
                    return (
                        <div className="text-xs text-gray-400">
                            {isBn ? "নির্ধারিত নয়" : "Not set"}
                        </div>
                    );
                }

                const expiryDate = new Date(expiry + "T00:00:00");
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const daysLeft = Math.ceil(
                    (expiryDate - today) / (1000 * 60 * 60 * 24),
                );

                const isExpired = daysLeft < 0;
                const isSoon = daysLeft >= 0 && daysLeft <= 15;

                const statusColor = isExpired
                    ? "text-red-600 dark:text-red-400"
                    : isSoon
                      ? "text-orange-600 dark:text-orange-400"
                      : "text-[var(--text-primary)]";

                const subTextColor = isExpired
                    ? "text-red-500"
                    : isSoon
                      ? "text-orange-500"
                      : "text-gray-400";

                return (
                    <div className="text-xs">
                        <div className={`font-medium ${statusColor}`}>
                            {formatDate(expiry)}
                        </div>
                        <div className={`text-[10px] mt-0.5 ${subTextColor}`}>
                            {isExpired
                                ? `${Math.abs(daysLeft)} ${isBn ? "দিন অতিক্রান্ত" : "days overdue"}`
                                : daysLeft === 0
                                  ? isBn
                                      ? "আজ শেষ"
                                      : "Expires today"
                                  : `${daysLeft} ${isBn ? "দিন বাকি" : "days left"}`}
                        </div>
                    </div>
                );
            },
        },

        // 10. Actions
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>{isBn ? "অ্যাকশন" : "Actions"}</span>
                </div>
            ),
            width: "16%",
            align: "center",
            render: (row) => (
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {isSuperAdmin() && (
                        <button
                            type="button"
                            onClick={() => handleLoginAsDepot(row)}
                            className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                            title={
                                isBn
                                    ? "এই ডিপো হিসেবে লগইন"
                                    : "Login as this Depot"
                            }
                        >
                            <LogInIcon size={14} />
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() =>
                            navigate(`/permissions/depots/${row.id}`)
                        }
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                        title={
                            isBn ? "প্যাকেজ ও পারমিশন" : "Package & Permissions"
                        }
                    >
                        <ShieldCheck size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleEdit(row)}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                        title={isBn ? "ডিপো সম্পাদনা" : "Edit Depot"}
                    >
                        <Edit size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleToggleStatus(row.id, row.status)}
                        className={`neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition ${
                            row.status === 1
                                ? "text-red-800 dark:text-red-400 hover:!bg-red-800 hover:!text-white"
                                : "text-emerald-700 dark:text-emerald-400 hover:!bg-emerald-700 hover:!text-white"
                        }`}
                        title={
                            row.status === 1
                                ? isBn
                                    ? "ডিপো বন্ধ করুন"
                                    : "Deactivate Depot"
                                : isBn
                                  ? "ডিপো চালু করুন"
                                  : "Activate Depot"
                        }
                    >
                        <Power size={14} />
                    </button>
                </div>
            ),
        },
    ];

    // ---------------------------------------------------------
    // RENDER
    // ---------------------------------------------------------
    return (
        <div className="neu-depot-list w-full p-2.5 sm:p-3 space-y-3">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Building2 size={18} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("depot_management", "Depot Management")}
                            </h1>
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                {filteredDepots.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t(
                                "depot_management_sub",
                                "Manage client depots, statuses, and scheduled deactivations.",
                            )}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ListImportExport
                        listType="depots"
                        onImportSuccess={fetchData}
                    />
                    <button
                        type="button"
                        onClick={() => navigate("/depot-create")}
                        className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={14} /> {t("add_depot", "Add Depot")}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3">
                <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl border border-[var(--neu-bevel)] transition">
                    <Search
                        size={15}
                        className="text-[var(--text-muted)] shrink-0"
                    />
                    <input
                        type="text"
                        placeholder={t(
                            "search_depots",
                            "Search depot, owner, phone...",
                        )}
                        className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>
            </div>

            {/* TABLE */}
            <Table
                columns={columns}
                data={paginatedData}
                rowAnimation="dr-list-slide"
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredDepots.length}
                loading={loading}
            />

            {/* DESKTOP FONT SIZE OVERRIDES */}
            <style>{`
                @media (min-width: 1024px) {
                    .neu-depot-list h1 { font-size: 1.4rem !important; }
                    .neu-depot-list p { font-size: 0.875rem !important; }
                    .neu-depot-list .text-\\[11px\\] { font-size: 0.78rem !important; }
                    .neu-depot-list .text-xs { font-size: 0.84rem !important; }
                    .neu-depot-list .text-sm { font-size: 0.92rem !important; }
                    .neu-depot-list input { font-size: 0.9rem !important; }
                    .neu-depot-list button { font-size: 0.84rem !important; }
                    .neu-depot-list .ui-table th { font-size: 0.8rem !important; }
                    .neu-depot-list .ui-table td { font-size: 0.88rem !important; }
                }
            `}</style>
        </div>
    );
};

export default DepotList;
