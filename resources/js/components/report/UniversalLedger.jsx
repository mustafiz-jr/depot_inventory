import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Printer, FileText, ArrowLeft, Edit3, Trash2 } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';       // adjust path as needed
import SweetAlert from '../form/SweetAlert';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const UniversalLedger = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    const type = queryParams.get('type');           // customer | supplier | employee | loan
    const entityId = queryParams.get('id');
    const startDate = queryParams.get('start_date');
    const endDate = queryParams.get('end_date');
    const depotId = queryParams.get('depot_id');

    const depotName = localStorage.getItem('depot_name');
    const userRole = localStorage.getItem('user_role');

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [entityInfo, setEntityInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    // ================= CONFIGURATION PER LEDGER TYPE =================
    const config = useMemo(() => {
        const base = {
            customer: {
                api: '/api/customer-ledger-show',
                idKey: 'customer_id',
                title: 'Customer Ledger',
                nameKey: 'organization_name',
                subNameKey: 'owner_name',
                debitLabel: 'Debit (Sale / Due)',
                creditLabel: 'Credit (Collection)',
                deleteApi: '/api/customer-ledger-delete',
                editPath: '/dashboard/customer-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry?.transaction_type) parts.push(`Type: ${entry.transaction_type}`);
                    if (entry.payment_method) parts.push(`Method: ${entry.payment_method}`);
                    if (entry.note) parts.push(`Note: ${entry.note}`);
                    return parts.join(' | ') || '—';
                }
            },
            supplier: {
                api: '/api/supplier-ledger-show',
                idKey: 'supplier_id',
                title: 'Supplier Ledger',
                nameKey: 'company_name',
                subNameKey: 'agent_name',
                debitLabel: 'Debit (Payment)',
                creditLabel: 'Credit (Purchase)',
                deleteApi: '/api/supplier-ledger-delete',
                editPath: '/dashboard/supplier-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.transaction_type) parts.push(`Type: ${entry.transaction_type}`);
                    if (entry.payment_method) parts.push(`Method: ${entry.payment_method}`);
                    if (entry.note) parts.push(`Note: ${entry.note}`);
                    return parts.join(' | ') || '—';
                }
            },
            employee: {
                api: '/api/employee-ledger-show',
                idKey: 'employee_id',
                title: 'Employee Ledger',
                nameKey: 'name',
                subNameKey: 'designation',
                debitLabel: 'Debit (Salary Paid)',
                creditLabel: 'Credit (Salary Generated)',
                deleteApi: '/api/employee-ledger-delete',
                editPath: '/dashboard/employee-salary/edit',
                idField: 'salary_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.payment_type) parts.push(`Type: ${entry.payment_type}`);
                    if (entry.note) parts.push(`Note: ${entry.note}`);
                    if (entry.base_salary) parts.push(`Base: ${formatCurrency(entry.base_salary)}`);
                    if (entry.bonus) parts.push(`Bonus: ${formatCurrency(entry.bonus)}`);
                    if (entry.deduction) parts.push(`Deduction: ${formatCurrency(entry.deduction)}`);
                    return parts.join(' | ') || '—';
                }
            },
            loan: {
                api: `/api/loan-ledger-show`,
                idKey: 'loan_id',
                title: 'Loan Ledger',
                nameKey: 'lender_name',
                subNameKey: 'lender_type',
                debitLabel: 'Debit (Interest)',
                creditLabel: 'Credit (Payment)',
                deleteApi: '/api/loan-payment-delete',
                editPath: '/dashboard/loan-payment/edit',
                idField: 'payment_id',
                particularsBuilder: (entry) => {
                    const parts = [];
                    if (entry.payment_method) parts.push(`Method: ${entry.payment_method}`);
                    if (entry.note) parts.push(`Note: ${entry.note}`);
                    if (entry.principal_paid) parts.push(`Principal: ${formatCurrency(entry.principal_paid)}`);
                    if (entry.interest_paid) parts.push(`Interest: ${formatCurrency(entry.interest_paid)}`);
                    return parts.join(' | ') || '—';
                }
            }
        };
        return base[type] || base.customer;
    }, [type]);

    // ================= FETCH LEDGER DATA =================
    // Inside UniversalLedger.jsx, replace the fetchLedgerData function

    const fetchLedgerData = async () => {
        if (!entityId || !type) return;
        setLoading(true);
        try {
            const params = {
                start_date: startDate,
                end_date: endDate,
                depot_id: depotId,
                [config.idKey]: entityId
            };
            const response = await axios.get(config.api, { params });

            if (response.data && response.data.status === 'success') {
                setLedgerEntries(response.data.ledger_data || []);
                setOpeningBalance(Number(response.data.opening_balance) || 0);
                setEntityInfo(response.data.meta?.[type] || null);
            } else {
                throw new Error(response.data?.message || 'Invalid response format');
            }
        } catch (err) {
            console.error("Fetch error:", err);
            const errorMsg = err.response?.data?.message || err.message || "Could not fetch ledger data.";
            SweetAlert.error("Failed!", errorMsg);
            setLedgerEntries([]);
            setOpeningBalance(0);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLedgerData();
    }, [entityId, type, startDate, endDate, depotId]);

    // ================= PROCESS ROWS WITH RUNNING BALANCE =================
    const rows = useMemo(() => {
        let running = openingBalance;
        return ledgerEntries.map((entry, idx) => {
            const debit = Number(entry.debit) || 0;
            const credit = Number(entry.credit) || 0;
            // For employee: note that employee_ledgers already have debit/credit.
            // For others: same calculation.
            running = running + credit - debit;
            return {
                ...entry,
                sl: idx + 1,
                debit,
                credit,
                balance: running,
                // ensure id fields are accessible
                payment_id: entry.payment_id || null,
                salary_id: entry.salary_id || null,
            };
        });
    }, [ledgerEntries, openingBalance]);

    // ================= DELETE HANDLER =================
    const handleDelete = async (row) => {
        let targetId = null;
        if (config.idField === 'salary_id') {
            targetId = row.salary_id;
        } else {
            targetId = row.payment_id;
        }

        if (!targetId) {
            SweetAlert.error('Cannot Delete', 'No associated payment record found.');
            return;
        }

        const confirmed = await SweetAlert.confirm(
            'Are you sure?',
            'This transaction will be permanently deleted!',
            'Yes, Delete it'
        );
        if (confirmed.isConfirmed) {
            try {
                await axios.delete(`${config.deleteApi}/${targetId}`);
                SweetAlert.success('Deleted!', 'Transaction removed successfully.');
                fetchLedgerData(); // refresh
            } catch (err) {
                console.error(err);
                SweetAlert.error('Error!', 'Failed to delete transaction.');
            }
        }
    };

    // ================= EDIT HANDLER =================
    const handleEdit = (row) => {
        let targetId = null;
        if (config.idField === 'salary_id') {
            targetId = row.salary_id;
        } else {
            targetId = row.payment_id;
        }
        if (!targetId) {
            SweetAlert.error('Cannot Edit', 'No associated payment record found.');
            return;
        }
        navigate(`${config.editPath}/${targetId}`);
    };

    // ================= TABLE COLUMNS =================
    const columns = useMemo(() => {
        const cols = [
            { header: "SL", render: (row) => <span className="text-xs font-medium">{row.sl}</span> },
            {
                header: "Date",
                render: (row) => (
                    <span className="text-xs whitespace-nowrap">
                        {new Date(row.date).toLocaleDateString('en-GB')}
                    </span>
                )
            },
            {
                header: "Reference No.",
                render: (row) => (
                    <span className="text-xs font-semibold text-primary-dark">
                        {row.reference_no || '—'}
                    </span>
                )
            },
            {
                header: "Particulars",
                render: (row) => (
                    <div className="text-xs text-gray-700 max-w-xs break-words">
                        {config.particularsBuilder(row)}
                    </div>
                )
            },
            {
                header: config.debitLabel,
                align: "text-right",
                render: (row) => <span className="text-danger font-bold">{formatCurrency(row.debit)}</span>
            },
            {
                header: config.creditLabel,
                align: "text-right",
                render: (row) => <span className="text-success font-bold">{formatCurrency(row.credit)}</span>
            },
            {
                header: "Balance",
                align: "text-right",
                render: (row) => (
                    <span className={`font-black ${row.balance >= 0 ? 'text-primary-dark' : 'text-danger'}`}>
                        {formatCurrency(row.balance)}
                    </span>
                )
            }
        ];

        // Actions column (only if there is an id to act upon)
        if (rows.some(r => r.payment_id || r.salary_id)) {
            cols.push({
                header: "Actions",
                align: "text-center",
                className: "print:hidden",
                render: (row) => {
                    const hasId = !!(row.payment_id || row.salary_id);
                    if (!hasId) return <span className="text-xs text-gray-400">—</span>;
                    return (
                        <div className="flex justify-center gap-2">
                            <button
                                onClick={() => handleDelete(row)}
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                                title="Delete"
                            >
                                <Trash2 size={14} />
                            </button>
                            {userRole === 'super-admin' && (
                                <button
                                    onClick={() => handleEdit(row)}
                                    className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                    title="Edit"
                                >
                                    <Edit3 size={14} />
                                </button>
                            )}
                        </div>
                    );
                }
            });
        }
        return cols;
    }, [config, userRole, rows]);

    // ================= TOTALS =================
    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
    const finalBalance = totalCredit - totalDebit;

    if (loading) {
        return (
            <div className="flex justify-center items-center h-96">
                <BeatLoader color="var(--primary)" />
            </div>
        );
    }

    return (
        <div className="p-4 animate-in fade-in duration-500">
            {/* Header Buttons */}
            <div className="flex justify-between items-center mb-4 print:hidden">
                <button className="back-btn flex items-center gap-1" onClick={() => navigate(-1)}>
                    <ArrowLeft size={18} /> Back
                </button>
                <button onClick={() => window.print()} className="btn btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print Statement
                </button>
            </div>

            {/* Printable Area */}
            <div id="ledger-print-area">
                {/* Depot Header */}
                <div className="text-center border-b-2 border-primary-dark pb-4 mb-6">
                    <h1 className="text-2xl font-black text-primary-dark uppercase">{depotName || 'ERP System'}</h1>
                    <p className="text-sm font-bold text-secondary uppercase tracking-widest">
                        {config.title} Statement
                    </p>
                </div>

                {/* Entity Info & Period */}
                <div className="flex justify-between items-end mb-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <FileText size={20} className="text-primary" />
                            <h2 className="text-lg font-black text-primary-dark uppercase">
                                {entityInfo?.[config.nameKey] || 'N/A'}
                            </h2>
                        </div>
                        <div className="text-xs font-medium text-gray-600 ml-7">
                            <p className="font-bold text-primary-dark">{entityInfo?.[config.subNameKey]}</p>
                            <p>{entityInfo?.phone || entityInfo?.email || ''}</p>
                            {type === 'employee' && entityInfo?.joining_date && (
                                <p>Joining: {new Date(entityInfo.joining_date).toLocaleDateString('en-GB')}</p>
                            )}
                            {type === 'loan' && entityInfo?.start_date && (
                                <p>Period: {new Date(entityInfo.start_date).toLocaleDateString('en-GB')} → {entityInfo.end_date ? new Date(entityInfo.end_date).toLocaleDateString('en-GB') : 'Ongoing'}</p>
                            )}
                            <p>{entityInfo?.address}</p>
                        </div>
                    </div>
                    <div className="text-right text-sm">
                        <div>Period: {startDate || 'Start'} to {endDate || 'End'}</div>
                        <p className="text-[10px] text-gray-500">Generated: {new Date().toLocaleString()}</p>
                    </div>
                </div>

                {/* Ledger Table */}
                <div className="mt-5">
                    <Table columns={columns} data={rows} showPagination={false} />
                </div>

                {/* Summary Footer */}
                <div className="grid grid-cols-3 border-2 border-primary-dark bg-white mt-0 divide-x-2 divide-primary-dark">
                    <div className="p-3">
                        <span className="text-[10px] uppercase font-black text-secondary block mb-1">Total {config.debitLabel}</span>
                        <span className="text-lg font-black text-danger">{formatCurrency(totalDebit)}</span>
                    </div>
                    <div className="p-3">
                        <span className="text-[10px] uppercase font-black text-secondary block mb-1">Total {config.creditLabel}</span>
                        <span className="text-lg font-black text-success">{formatCurrency(totalCredit)}</span>
                    </div>
                    <div className="p-3 text-right bg-primary-dark">
                        <span className="text-[10px] uppercase font-black text-accent block mb-1">Final Balance</span>
                        <span className="font-black text-white">{formatCurrency(finalBalance)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UniversalLedger;