import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, Building2, MapPin, Phone, User, Hash,
    Home, Users, Activity, Power, Edit, Clock, Calendar, ShieldCheck
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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
                <input type="datetime-local" id="schedule-input" class="form-control" value="${currentSchedule || ''}" />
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
                <div className="flex items-center gap-2">
                    <div className="bg-primary/10 p-1.5 rounded text-primary">
                        <Home size={16} />
                    </div>
                    <div>
                        <div className="font-semibold text-body">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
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
                        className="btn btn-tiny cursor-pointer transition-all duration-150"
                        style={{
                            backgroundColor: "var(--primary-soft)",
                            borderColor: "var(--primary)",
                            color: "var(--primary)",
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = "var(--primary)";
                            e.currentTarget.style.color = "#ffffff";
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = "var(--primary-soft)";
                            e.currentTarget.style.color = "var(--primary)";
                        }}
                        title={isBn ? 'প্যাকেজ ও পারমিশন' : 'Package & Permissions'}
                    >
                        <ShieldCheck size={15} />
                    </button>

                    <button
                        onClick={() => handleEdit(row)}
                        className="btn btn-edit p-1.5"
                        title={isBn ? 'ডিপো সম্পাদনা' : 'Edit Depot'}
                    >
                        <Edit size={16} />
                    </button>

                    <button
                        onClick={() => handleScheduleDeactivation(row.id, row.deactivation_scheduled_at)}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none p-1.5"
                        title={isBn ? 'বন্ধের সময় নির্ধারণ' : 'Schedule Deactivation'}
                    >
                        <Clock size={16} />
                    </button>

                    <button
                        onClick={() => handleToggleStatus(row.id, row.status)}
                        className={`btn p-1.5 ${row.status === 1 ? 'btn-delete' : 'btn-confirm'}`}
                        title={row.status === 1 ? (isBn ? 'ডিপো বন্ধ করুন' : 'Deactivate Depot') : (isBn ? 'ডিপো চালু করুন' : 'Activate Depot')}
                    >
                        <Power size={16} />
                    </button>
                </div>
            )
        }
    ];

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
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t('depot_management', 'Depot Management')}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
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
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t('add_depot', 'Add Depot')}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] transition">
                    <Search size={15} className="text-[var(--text-muted)] shrink-0" />
                    <input
                        type="text"
                        placeholder={t('search_depots', 'Search depot, owner, phone...')}
                        className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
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
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredDepots.length}
                loading={loading}
            />
        </div>
    );
};

export default DepotList;