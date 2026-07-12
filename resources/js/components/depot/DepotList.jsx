import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, Building2, MapPin, Phone, User, Hash,
    Home, Users, Activity, Power, Edit, Clock, Calendar
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import ListImportExport from '../ListImportExport';

const DepotList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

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
        const confirmText = currentStatus
            ? 'This will deactivate the depot. Users will not be able to log in.'
            : 'This will activate the depot. Users will be able to log in.';

        const result = await SweetAlert.confirm(
            `${action.charAt(0).toUpperCase() + action.slice(1)} Depot?`,
            confirmText
        );

        if (result.isConfirmed) {
            try {
                await axios.put(`/api/depot-toggle-status/${id}`);
                SweetAlert.toast(`Depot ${action}d successfully.`, 'success');
                fetchData();
            } catch (error) {
                SweetAlert.error('Error!', error.response?.data?.message || 'Failed to toggle status.');
            }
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


        const payload = {
            deactivation_scheduled_at: datetime || null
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

    const paginatedData = filteredDepots.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>SL</span>
                </div>
            ),
            width: '5%',
            align: 'text-center',
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Building2 size={14} className="text-primary" />
                    <span>Depot Details</span>
                </div>
            ),
            width: "25%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="bg-primary/10 p-1.5 rounded-md text-primary">
                        <Home size={16} />
                    </div>
                    <div>
                        <div className="font-semibold text-body">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Hash size={10} /> ID: {row.username}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    <span>Management</span>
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
                    <span>Status</span>
                </div>
            ),
            width: "12%",
            render: (row) => (
                <div className={`${row.status === 1 ? 'active-badge' : 'inactive-badge'}`}>
                    <span className={`w-2 h-2 rounded-full ${row.status === 1 ? 'bg-green-500' : 'bg-red-500'}`}></span>
                    {row.status === 1 ? 'Active' : 'Inactive'}
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-primary" />
                    <span>Schedule</span>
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
                        <span className="text-gray-400">Not scheduled</span>
                    )}
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <span>Actions</span>
                </div>
            ),
            width: "20%",
            align: "center",
            render: (row) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        onClick={() => handleEdit(row)}
                        className="btn btn-edit p-1.5"
                        title="Edit Depot"
                    >
                        <Edit size={16} />
                    </button>

                    <button
                        onClick={() => handleScheduleDeactivation(row.id, row.deactivation_scheduled_at)}
                        className="btn btn-primary p-1.5"
                        title="Schedule Deactivation"
                    >
                        <Clock size={16} />
                    </button>

                    <button
                        onClick={() => handleToggleStatus(row.id, row.status)}
                        className={`btn p-1.5 ${row.status === 1 ? 'btn-delete' : 'btn-confirm'}`}
                        title={row.status === 1 ? 'Deactivate Depot' : 'Activate Depot'}
                    >
                        <Power size={16} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <div className="">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                <div>
                    <h2 className="page-title flex items-center gap-2">
                        <Building2 size={18} className="text-primary" />
                        Depot Management
                    </h2>
                    <p className="text-xs mt-1 text-[var(--primary)]">
                        Registered Depots: <span className="font-bold">{filteredDepots.length}</span>
                    </p>
                </div>
                <ListImportExport
                    listType="depots"
                    onImportSuccess={fetchData}
                />
                <button
                    onClick={() => navigate('/depot-create')}
                    className="btn flex justify-center items-center gap-2 btn-primary"
                >
                    <Plus size={14} /> Register Depot
                </button>
            </div>

            {/* Search */}
            <div className="form-group px-4">
                <div className="flex items-center gap-2 w-full pl-2 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white outline-none">
                    <Search size={16} className="text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search depot, owner, phone..."
                        className="w-full focus:outline-0"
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
                itemsPerPage={itemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredDepots.length}
                loading={loading}
            />
        </div>
    );
};

export default DepotList;