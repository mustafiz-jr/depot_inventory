import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, Building2, MapPin, Phone, User, Hash,
    Home, Users, Activity, Power, Edit, Clock, Calendar, ShieldCheck
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { escapeHtml } from '../../utils/security';
import Table from '../table/Table';
import ListImportExport from '../ListImportExport';
import { useLanguage } from '../../context/LanguageContext';

const DepotList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/depot-list');
            setDepots(response.data || []);
        } catch (error) {
            SweetAlert.error('Error', 'Failed to load depot data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleToggleStatus = async (id, currentStatus) => {
        const action = currentStatus ? 'deactivate' : 'activate';
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? 'সুপার অ্যাডমিন পাসওয়ার্ড দিন' : 'Super Admin Password',
            isBn
                ? (currentStatus
                    ? 'এই ডিপো বন্ধ করতে আপনার বর্তমান পাসওয়ার্ড দিন।'
                    : 'এই ডিপো চালু করতে আপনার বর্তমান পাসওয়ার্ড দিন।')
                : `Enter your Super Admin password to ${action} this depot.`
        );
        if (!adminPassword) return;

        try {
            await axios.put(`/api/depot-toggle-status/${id}`, { admin_password: adminPassword });
            SweetAlert.toast(`Depot ${action}d successfully.`, 'success');
            fetchData();
        } catch (error) {
            SweetAlert.error('Error!', error.response?.data?.message || 'Failed to toggle status.');
        }
    };


    const handleScheduleDeactivation = async (id, currentSchedule) => {
        const { value: datetime } = await SweetAlert.fire({
            title: 'Schedule Deactivation',
            html: `
                <p class="text-sm">Set the date & time when this depot will be automatically deactivated.</p>
                <input type="datetime-local" id="schedule-input" class="form-control" value="${escapeHtml(currentSchedule || '')}" />
                <p class="text-xs mt-2">Leave blank and confirm to remove the schedule.</p>
            `,
            preConfirm: () => {
                return document.getElementById('schedule-input').value;
            }
        });

        if (datetime === undefined) return; 


        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? 'সুপার অ্যাডমিন পাসওয়ার্ড দিন' : 'Super Admin Password',
            isBn
                ? 'ডিঅ্যাক্টিভেশন শিডিউল পরিবর্তন করতে আপনার বর্তমান পাসওয়ার্ড দিন।'
                : 'Enter your Super Admin password to update the deactivation schedule.'
        );
        if (!adminPassword) return;

        const payload = {
            deactivation_scheduled_at: datetime || null,
            admin_password: adminPassword,
        };

        try {
            await axios.put(`/api/depot-schedule-deactivation/${id}`, payload);
            SweetAlert.toast(
                datetime ? 'Deactivation scheduled successfully.' : 'Schedule removed.',
                'success'
            );
            fetchData();
        } catch (error) {
            SweetAlert.error('Error!', error.response?.data?.message || 'Failed to update schedule.');
        }
    };

    const handleEdit = (row) => {
        navigate(`/depot-update/${row.id}`);
    };

    const filteredDepots = depots.filter(d =>
        (d.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.username?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.owner_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.phone?.toLowerCase() || "").includes(searchTerm.toLowerCase())
    );

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredDepots.length, 1) : itemsPerPage;
    const paginatedData = filteredDepots.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? 'ক্রমিক' : 'SL'}</span>
                </div>
            ),
            width: '5%',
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
                    <Building2 size={14} className="text-primary" />
                    <span>{isBn ? 'ডিপোর বিবরণ' : 'Depot Details'}</span>
                </div>
            ),
            width: "25%",
            render: (row) => (
                <div className="flex items-center gap-2.5">
                    <div className="neu-well-inline flex items-center justify-center w-8 h-8 rounded-xl text-[var(--primary)] shrink-0">
                        <Home size={14} />
                    </div>
                    <div>
                        <div className="font-semibold text-sm text-[var(--text-primary)]">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                            <Hash size={10} /> {isBn ? 'আইডি' : 'ID'}: {row.username}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    <span>{isBn ? 'পরিচালনা' : 'Management'}</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                        <User size={12} className="text-muted-foreground" />
                        <span className="text-body">{row.owner_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Phone size={11} className="text-muted-foreground" />
                        <span className="text-small">{row.phone}</span>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>{isBn ? 'অবস্থা' : 'Status'}</span>
                </div>
            ),
            width: "12%",
            render: (row) => (
                <div className={`${row.status === 1 ? 'active-badge' : 'inactive-badge'}`}>
                    <span className={`w-2 h-2 rounded-full ${row.status === 1 ? 'bg-green-500' : 'bg-red-500'}`}></span>
                    {row.status === 1 ? (isBn ? 'চালু' : 'Active') : (isBn ? 'বন্ধ' : 'Inactive')}
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-primary" />
                    <span>{isBn ? 'শিডিউল' : 'Schedule'}</span>
                </div>
            ),
            width: "18%",
            render: (row) => (
                <div className="text-sm">
                    {row.deactivation_scheduled_at ? (
                        <span className="text-orange-600 font-medium">
                            {new Date(row.deactivation_scheduled_at).toLocaleString()}
                        </span>
                    ) : (
                        <span className="text-gray-400">{isBn ? 'নির্ধারিত নয়' : 'Not scheduled'}</span>
                    )}
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>{isBn ? 'অ্যাকশন' : 'Actions'}</span>
                </div>
            ),
            width: "20%",
            align: "center",
            render: (row) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => navigate(`/permissions/depots/${row.id}`)}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                        title={isBn ? 'প্যাকেজ ও পারমিশন' : 'Package & Permissions'}
                    >
                        <ShieldCheck size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleEdit(row)}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:!bg-[var(--primary)] hover:!text-white cursor-pointer transition"
                        title={isBn ? 'ডিপো সম্পাদনা' : 'Edit Depot'}
                    >
                        <Edit size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleScheduleDeactivation(row.id, row.deactivation_scheduled_at)}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-amber-600 dark:text-amber-400 hover:!bg-amber-600 hover:!text-white cursor-pointer transition"
                        title={isBn ? 'বন্ধের সময় নির্ধারণ' : 'Schedule Deactivation'}
                    >
                        <Clock size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleToggleStatus(row.id, row.status)}
                        className={`neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition ${
                            row.status === 1
                                ? 'text-red-800 dark:text-red-400 hover:!bg-red-800 hover:!text-white'
                                : 'text-emerald-700 dark:text-emerald-400 hover:!bg-emerald-700 hover:!text-white'
                        }`}
                        title={row.status === 1 ? (isBn ? 'ডিপো বন্ধ করুন' : 'Deactivate Depot') : (isBn ? 'ডিপো চালু করুন' : 'Activate Depot')}
                    >
                        <Power size={14} />
                    </button>
                </div>
            )
        }
    ];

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
                                {t('depot_management', 'Depot Management')}
                            </h1>
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                {filteredDepots.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t('depot_management_sub', 'Manage client depots, statuses, and scheduled deactivations.')}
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
                        onClick={() => navigate('/depot-create')}
                        className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={14} /> {t('add_depot', 'Add Depot')}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3">
                <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl border border-[var(--neu-bevel)] transition">
                    <Search size={15} className="text-[var(--text-muted)] shrink-0" />
                    <input
                        type="text"
                        placeholder={t('search_depots', 'Search depot, owner, phone...')}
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
                rowAnimation="dr-list-slide"
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredDepots.length}
                loading={loading}
            />
            <style>{`
                @media (min-width: 1024px) {
                    .neu-depot-list h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-depot-list p {
                        font-size: 0.875rem !important;
                    }
                    .neu-depot-list .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-depot-list .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-depot-list .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-depot-list input {
                        font-size: 0.9rem !important;
                    }
                    .neu-depot-list button {
                        font-size: 0.84rem !important;
                    }
                    .neu-depot-list .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-depot-list .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default DepotList;