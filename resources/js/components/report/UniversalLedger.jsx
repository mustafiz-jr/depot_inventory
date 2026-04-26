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
                editPath: '/dashboard/customer-payment/edit'
            },
            supplier: {
                api: '/api/supplier-ledger',
                idKey: 'supplier_id',
                title: 'Supplier Ledger',
                nameKey: 'company_name',
                subNameKey: 'agent_name',
                debitLabel: 'Debit (Payment)',
                creditLabel: 'Credit (Purchase)',
                deleteApi: '/api/supplier-ledger-delete',
                editPath: '/dashboard/supplier-payment/edit'
            },
            employee: {
                api: '/api/employee-ledger',
                idKey: 'employee_id',
                title: 'Employee Ledger',
                nameKey: 'name',
                subNameKey: 'designation',
                debitLabel: 'Debit (Salary Pay)',
                creditLabel: 'Credit (Salary Generated)',
                deleteApi: '/api/employee-ledger-delete',
                editPath: '/dashboard/employee-salary/edit'
            },
            loan: {
                api: `/api/loan-ledger/${entityId}`,
                idKey: 'loan_id',
                title: 'Loan Ledger',
                nameKey: 'lender_name',
                subNameKey: 'loan_reference_no',
                debitLabel: 'Debit (Repayment)',
                creditLabel: 'Credit (Loan Principal)',
                deleteApi: '/api/loan-payment-delete',
                editPath: '/dashboard/loan-payment/edit'
            }
        };
        return setups[type] || setups.customer;
    }, [type, entityId]);

    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            const params = {
                start_date: startDate,
                end_date: endDate,
                depot_id: depotId
            };
            if (type !== 'loan') params[config.idKey] = entityId;

            const response = await axios.get(config.api, { params });

            if (response.data) {
                setLedgerEntries(response.data.ledger_data || []);
                setOpeningBalance(Number(response.data.opening_balance) || 0);
                const meta = response.data.meta || {};
                setEntityInfo(meta.customer || meta.supplier || meta.employee || meta.loan || null);
            }
        } catch (err) {
            console.error("Fetch error", err);
            SweetAlert.error("Failed!", "Could not fetch ledger data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (entityId && type) fetchLedgerData();
    }, [entityId, type, startDate, endDate, depotId]);

    // Delete Logic Using your SweetAlert.confirm
    const handleDelete = async (row) => {
        const confirmed = await SweetAlert.confirm(
            'Are you sure?',
            "This action will affect the total balance and cannot be undone!",
            'Yes, Delete it'
        );

        if (confirmed.isConfirmed) {
            try {
                const targetId = row.payment_id || row.id;
                await axios.delete(`${config.deleteApi}/${targetId}`);

                SweetAlert.success('Deleted!', 'Transaction has been removed successfully.');
                fetchLedgerData();
            } catch (err) {
                SweetAlert.error('Error!', 'Failed to delete transaction. Please try again.');
            }
        }
    };

    const handleEdit = async (row) => {
        const confirmed = await SweetAlert.confirm(
            'Edit Transaction?',
            'You will be redirected to the edit page.',
            'Go to Edit'
        );

        if (confirmed.isConfirmed) {
            const targetId = row.payment_id || row.id;
            navigate(`${config.editPath}/${targetId}`);
        }
    };

    const rows = useMemo(() => {
        let running = Number(openingBalance);
        return ledgerEntries.map((row, index) => {
            const debit = Number(row.debit) || 0;
            const credit = Number(row.credit) || 0;
            running = running + debit - credit;
            return {
                ...row,
                sl: index + 1,
                debit,
                credit,
                balance: running
            };
        });
    }, [ledgerEntries, openingBalance]);

    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
    const finalBalance = rows.length > 0 ? rows[rows.length - 1].balance : openingBalance;

    const columns = [
        { header: "SL", render: (row) => <span className="text-xs">{row.sl}</span> },
        {
            header: "Date",
            render: (row) => <span className="text-xs">{new Date(row.date || row.created_at).toLocaleDateString('en-GB')}</span>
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
            render: (row) => (
                <div className="flex justify-center gap-2">
                    <button onClick={() => handleEdit(row)} className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors">
                        <Edit3 size={14} />
                    </button>
                    {userRole === 'super-admin' && (
                        <button onClick={() => handleDelete(row)} className="p-1 text-danger hover:bg-red-50 rounded transition-colors">
                            <Trash size={14} />
                        </button>
                    )}
                </div>
            )
        }
    ];

    if (loading) return <div className="flex justify-center p-20"><BeatLoader color="var(--primary)" /></div>;

    return (
        <div className="ui-card animate-in fade-in duration-500">
            {/* Header, Print Area, and Table logic stays the same as your code */}
            <div className="flex justify-between items-center mb-6 print:hidden">
                <button className='text-sm font-bold flex items-center gap-1 hover:text-primary transition-colors' onClick={() => navigate(-1)}>
                    <ArrowLeft size={18} /> Back
                </button>
                <button onClick={() => window.print()} className="btn btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print Statement
                </button>
            </div>

            <div id="ledger-print-area">
                <div className="text-center border-b-2 border-primary-dark pb-4 mb-6">
                    <h1 className="text-2xl font-black text-primary-dark uppercase tracking-tight">{depotName}</h1>
                    <p className="text-sm font-bold text-secondary uppercase tracking-widest">{config.title} Statement</p>
                </div>

                <div className="flex justify-between items-end mb-6">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <FileText size={20} className="text-primary" />
                            <h2 className="text-lg font-black text-primary-dark uppercase">
                                {entityInfo?.[config.nameKey] || 'General Ledger'}
                            </h2>
                        </div>
                        <div className="text-xs font-medium text-gray-600 ml-7">
                            <p className="font-bold text-primary-dark">{entityInfo?.[config.subNameKey]}</p>
                            <p>{entityInfo?.phone || entityInfo?.email || 'N/A'}</p>
                            <p className="max-w-xs italic">{entityInfo?.address}</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="bg-primary-dark text-white px-3 py-1 rounded text-[10px] font-bold inline-block mb-1 uppercase">
                            Period: {startDate || 'All'} to {endDate || 'Today'}
                        </div>
                        <p className="text-[10px] text-gray-500 italic">Generated: {new Date().toLocaleString()}</p>
                    </div>
                </div>

                <div className="flex justify-between font-bold bg-accent-soft p-3 rounded-t border-x border-t border-border text-sm">
                    <span className="text-primary-dark uppercase tracking-wider">Opening Balance</span>
                    <span className="font-black text-primary-dark">{formatCurrency(openingBalance)}</span>
                </div>

                <div className="border-x border-border">
                    <Table
                        columns={columns}
                        data={rows}
                        showPagination={false}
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
                        <span className="text-xl font-black text-white">{formatCurrency(finalBalance)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UniversalLedger;