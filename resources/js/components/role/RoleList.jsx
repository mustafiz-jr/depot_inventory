import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Search, ShieldCheck, Hash, FileText,
    Activity, Users, AlertCircle
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";


const RoleList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);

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
                    <span>SL</span>
                </div>
            ),
            width: "5%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-primary" />
                    <span>Role Name</span>
                </div>
            ),
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-primary/70" />
                    <span className="font-medium">{row.name}</span>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <FileText size={14} className="text-primary" />
                    <span>Description</span>
                </div>
            ),
            width: "50%",
            render: (row) => (
                <div className="flex items-start gap-1.5 text-xs">
                    <FileText size={12} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">
                        {row.description || "No description provided"}
                    </span>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>Status</span>
                </div>
            ),
            align: "text-center",
            render: (row) => (
                <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${row.is_active
                        ? "bg-green-50 text-green-700 border border-green-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                >
                    <Activity size={10} />
                    {row.is_active ? "Active" : "Inactive"}
                </span>
            ),
        },
    ];

    const handleEdit = (row) => navigate(`/role-update/${row.id}`);

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            "Delete Role?",
            "This action cannot be undone!",
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/role-delete/${id}`);
                setRoles(roles.filter((r) => r.id !== id));

                // Replaced success alert with toast
                SweetAlert.toast("Role has been deleted.", "success");
            } catch (error) {
                SweetAlert.error("Error!", "Failed to delete role.");
            }
        }
    };

    const filteredRoles = roles.filter((r) =>
        r.name.toLowerCase().includes(searchTerm.toLowerCase()),
    );

    const paginatedData = filteredRoles.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage,
    );

    return (
        <div className="flex flex-col">
            <div className="p-3">
                <div className="grid grid-cols-1 lg:grid-cols-1 gap-3 items-center">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                        <div>
                            <h2 className="page-title flex items-center gap-2">
                                <Users size={18} className="text-primary" />
                                Role Management
                            </h2>
                            <p className="text-xs mt-1 text-[var(--primary)]">
                                Total: <span className="font-bold">{filteredRoles.length}</span> Roles
                            </p>
                        </div>
                        <ListImportExport
                            listType="roles"
                            onImportSuccess={fetchData}
                        />
                        <div>
                            <button
                                onClick={() => navigate("/role-create")}
                                className="btn btn-primary flex items-center gap-2"
                            >
                                <Plus size={14} strokeWidth={3} /> Add New Role
                            </button>
                        </div>
                    </div>

                    <div className="px-4">
                        <div className="flex items-center justify-center w-full gap-2 pl-2 pr-4 border border-[var(--border)] rounded-sm text-sm bg-white outline-none">
                            <Search className="text-muted-foreground" size={14} />
                            <input
                                type="text"
                                placeholder="Search roles..."
                                className="w-full py-1.5 outline-none text-xs"
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="">
                <Table
                    columns={columns}
                    data={paginatedData}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    currentPage={currentPage}
                    itemsPerPage={itemsPerPage}
                    setCurrentPage={setCurrentPage}
                    totalItems={filteredRoles.length}
                    loading={loading}
                />
            </div>
        </div>
    );
};

export default RoleList;