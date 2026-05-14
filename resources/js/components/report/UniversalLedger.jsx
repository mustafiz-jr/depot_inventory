import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Trash, Printer, FileText, ArrowLeft, Edit3 } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';
import SweetAlert from '../form/SweetAlert';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const UniversalLedger = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    const type = queryParams.get('type');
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

    // Configuration for each ledger type
    const config = useMemo(() => {
        const setups = {
            customer: {
                api: '/api/customer-ledger-show',
                idKey: 'customer_id',
                title: 'Customer Ledger',
                nameKey: 'organization_name',
                subNameKey: 'owner_name',
                debitLabel: 'Debit (Sale/Due)',
                creditLabel: 'Credit (Collection)',
                deleteApi: '/api/customer-ledger-delete',
                editPath: '/dashboard/customer-payment/edit',
                idField: 'payment_id',      // field name in row that holds the payment ID for edit/delete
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
            },
            employee: {
                api: '/api/employee-ledger-show',
                idKey: 'employee_id',
                title: 'Employee Ledger',
                nameKey: 'name',
                subNameKey: 'designation',
                debitLabel: 'Debit (Salary Pay)',
                creditLabel: 'Credit (Salary Gen)',
                deleteApi: '/api/employee-ledger-delete',
                editPath: '/dashboard/employee-salary/edit',
                idField: 'salary_id',       // employee ledger uses salary_id from employee_payments
            },
            loan: {
                api: '/api/loan-ledger-show',
                idKey: 'loan_id',
                title: 'Loan Ledger',
                nameKey: 'lender_name',
                subNameKey: 'lender_type',
                debitLabel: 'Debit (Interest)',
                creditLabel: 'Credit (Payment)',
                deleteApi: '/api/loan-payment-delete',
                editPath: '/dashboard/loan-payment/edit',
                idField: 'payment_id',
                showPrincipalRow: true,     // flag to display principal amount as first row
            }
        };
        return setups[type] || setups.customer;
    }, [type]);

    // Fetch ledger data from API
    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            const params = {
                start_date: startDate,
                end_date: endDate,
                depot_id: depotId,
                [config.idKey]: entityId
            };

            const response = await axios.get(config.api, { params });

            if (response.data) {
                let entries = response.data.ledger_data || [];
                let opening = Number(response.data.opening_balance) || 0;
                const meta = response.data.meta || {};
                setEntityInfo(meta[type] || null);

                // Special handling for Loan: add principal amount as first row
                if (type === 'loan' && config.showPrincipalRow) {
                    const principalAmount = meta[type]?.principal_amount || 0;
                    const loanStartDate = meta[type]?.start_date || startDate;
                    
                    if (principalAmount > 0) {
                        const principalRow = {
                            date: loanStartDate,
                            reference_no: 'PRINCIPAL',
                            description: `Loan Principal Amount (Full)`,
                            debit: 0,
                            credit: principalAmount,
                            is_virtual: true,      // mark as virtual so no edit/delete actions
                            payment_id: null,
                        };
                        // Prepend principal row to ledger entries
                        entries = [principalRow, ...entries];
                        // Set opening balance to 0 because principal row handles initial credit
                        opening = 0;
                    }
                }

                setLedgerEntries(entries);
                setOpeningBalance(opening);
            }
        } catch (err) {
            console.error("Fetch error", err);
            SweetAlert.error("Failed!", "Could not fetch ledger data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (entityId && type) {
            fetchLedgerData();
        }
    }, [entityId, type, startDate, endDate, depotId]);

    // Calculate running balance for each row
    const rows = useMemo(() => {
        let running = Number(openingBalance);
        return ledgerEntries.map((row, index) => {
            const debit = Number(row.debit) || 0;
            const credit = Number(row.credit) || 0;
            running = running + credit - debit;
            return {
                ...row,
                sl: index + 1,
                debit,
                credit,
                balance: running,
                // preserve original id for actions if available
                payment_id: row.payment_id || null,
                salary_id: row.salary_id || null,
            };
        });
    }, [ledgerEntries, openingBalance]);

    // Delete handler (supports payment_id for customer/supplier/loan, and salary_id for employee)
    const handleDelete = async (row) => {
        // Do not allow deletion of virtual rows (like loan principal row)
        if (row.is_virtual) {
            SweetAlert.error('Cannot Delete', 'This is a system generated entry.');
            return;
        }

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

        const confirmed = await SweetAlert.confirm('Are you sure?', "This transaction will be permanently deleted!", 'Yes, Delete it');
        if (confirmed.isConfirmed) {
            try {
                await axios.delete(`${config.deleteApi}/${targetId}`);
                SweetAlert.success('Deleted!', 'Transaction removed successfully.');
                fetchLedgerData();  // refresh
            } catch (err) {
                console.error(err);
                SweetAlert.error('Error!', 'Failed to delete transaction.');
            }
        }
    };

    // Edit handler – navigate to respective edit page
    const handleEdit = (row) => {
        if (row.is_virtual) {
            SweetAlert.error('Cannot Edit', 'System generated entry cannot be edited.');
            return;
        }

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

    // Determine action visibility based on user role (super-admin gets edit+delete, others only delete)
    const showEdit = userRole === 'super-admin';
    const showDelete = true;   // all roles can delete? as per requirement: non-super-admin only delete, super-admin both.

    // Dynamic table columns based on ledger type
    const columns = useMemo(() => [
        { header: "SL", render: (row) => <span className="text-xs">{row.sl}</span> },
        {
            header: "Date",
            render: (row) => <span className="text-xs">{new Date(row.date).toLocaleDateString('en-GB')}</span>
        },
        {
            header: "Particulars",
            render: (row) => (
                <div className="max-w-[300px]">
                    <div className="font-bold text-xs uppercase text-primary-dark">
                        {row.reference_no || row.type || 'Transaction'}
                    </div>
                    <div className="text-[11px] text-gray-600 leading-tight">
                        {row.description || row.note || '---'}
                    </div>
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
        },
        {
            header: "Actions",
            align: "text-center",
            className: "print:hidden",
            render: (row) => {
                // Hide actions for virtual rows
                if (row.is_virtual) return <span className="text-gray-400 text-xs">—</span>;
                
                // Check if row has valid ID for actions
                const hasId = config.idField === 'salary_id' ? row.salary_id : row.payment_id;
                if (!hasId) return <span className="text-gray-400 text-xs">—</span>;

                return (
                    <div className="flex justify-center gap-2">
                        {showDelete && (
                            <button onClick={() => handleDelete(row)} className="btn btn-delete p-1" title="Delete">
                                <Trash size={14} />
                            </button>
                        )}
                        {showEdit && (
                            <button onClick={() => handleEdit(row)} className="p-1 text-blue-600 hover:bg-blue-50 rounded" title="Edit">
                                <Edit3 size={14} />
                            </button>
                        )}
                    </div>
                );
            }
        }
    ], [config, showEdit, showDelete]);

    // Totals from displayed rows
    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
    const finalBalance = totalCredit - totalDebit;

    if (loading) return <div className="flex justify-center p-20"><BeatLoader color="var(--primary)" /></div>;

    return (
        <div className="p-3 animate-in fade-in duration-500">
            <div className="flex justify-between items-center mb-2 print:hidden">
                <button className='back-btn' onClick={() => navigate(-1)}>
                    <ArrowLeft size={18} /> Back
                </button>
                <button onClick={() => window.print()} className="btn btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print Statement
                </button>
            </div>

            <div id="ledger-print-area">
                <div className="text-center border-b-2 border-primary-dark pb-4 mb-6">
                    <h1 className="text-2xl font-black text-primary-dark uppercase">{depotName}</h1>
                    <p className="text-sm font-bold text-secondary uppercase tracking-widest">{config.title} Statement</p>
                </div>

                <div className="flex justify-between items-end mb-2">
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
                            {/* Show joining date for employees */}
                            {type === 'employee' && entityInfo?.joining_date && (
                                <p>Joining Date: {new Date(entityInfo.joining_date).toLocaleDateString('en-GB')}</p>
                            )}
                            {/* Show loan start date / end date for loans */}
                            {type === 'loan' && entityInfo?.start_date && (
                                <p>Loan Period: {new Date(entityInfo.start_date).toLocaleDateString('en-GB')} → {entityInfo.end_date ? new Date(entityInfo.end_date).toLocaleDateString('en-GB') : 'Ongoing'}</p>
                            )}
                            <p className="">{entityInfo?.address}</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="">
                            Period: {startDate || 'Start'} to {endDate || 'End'}
                        </div>
                        <p className="text-[10px] text-gray-500 italic">Generated: {new Date().toLocaleString()}</p>
                    </div>
                </div>

                <div className="mt-5">
                    <Table 
                        columns={columns} 
                        data={rows} 
                        showPagination={false} 
                        itemsPerPage={rows.length}
                        totalItems={rows.length}
                        currentPage={1}
                        setCurrentPage={() => {}}
                    />
                </div>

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
                        <span className="font-black ">{formatCurrency(finalBalance)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UniversalLedger;