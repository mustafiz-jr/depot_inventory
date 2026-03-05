import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Trash, Printer, FileText, ArrowLeft } from 'lucide-react';
import Swal from 'sweetalert2';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const UniversalLedger = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    // URL parameters
    const type = queryParams.get('type'); // customer, supplier, employee, loan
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

    // ১. টাইপ অনুযায়ী কনফিগারেশন সেটআপ (API Routes matching api.php)
    const config = useMemo(() => {
        const setups = {
            customer: {
                api: '/api/customer-ledger-show',
                idKey: 'customer_id',
                title: 'Customer Ledger',
                nameKey: 'organization_name',
                debitLabel: 'Debit (Sale)',
                creditLabel: 'Credit (Coll.)',
                deleteApi: '/api/customer-ledger-delete'
            },
            supplier: {
                api: '/api/supplier-ledger',
                idKey: 'supplier_id',
                title: 'Supplier Ledger',
                nameKey: 'company_name',
                debitLabel: 'Debit (Payment)',
                creditLabel: 'Credit (Purchase)',
                deleteApi: '/api/supplier-ledger-delete'
            },
            employee: {
                api: '/api/employee-ledger',
                idKey: 'employee_id',
                title: 'Employee Ledger',
                nameKey: 'name',
                debitLabel: 'Debit (Payment)',
                creditLabel: 'Credit (Salary)',
                deleteApi: '/api/employee-ledger-delete'
            },
            loan: {
                // Loan এর জন্য URL ফরম্যাট আলাদা: /api/loan-ledger/{id}
                api: `/api/loan-ledger/${entityId}`,
                idKey: 'loan_id',
                title: 'Loan Ledger',
                nameKey: 'lender_name',
                debitLabel: 'Debit (Payment)',
                creditLabel: 'Credit (Loan)',
                deleteApi: '/api/loan-payment-delete'
            }
        };
        return setups[type] || setups.customer;
    }, [type, entityId]);

    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            // Loan এর ক্ষেত্রে আলাদা params দরকার নেই কারণ ID ইউআরএল এ আছে
            const params = {
                start_date: startDate,
                end_date: endDate,
                depot_id: depotId
            };

            // যদি লোন না হয়, তবেই params এ আইডি যোগ হবে
            if (type !== 'loan') {
                params[config.idKey] = entityId;
            }

            const response = await axios.get(config.api, { params });

            if (response.data) {
                setLedgerEntries(response.data.ledger_data || []);
                setOpeningBalance(response.data.opening_balance || 0);

                // Metadata extraction
                const meta = response.data.meta || {};
                setEntityInfo(meta.customer || meta.supplier || meta.employee || meta.loan || null);
            }
        } catch (err) {
            console.error("Fetch error", err);
            if (err.response?.status === 403) {
                Swal.fire('Access Denied', 'You do not have permission to view this ledger.', 'error');
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (entityId && type) fetchLedgerData();
    }, [entityId, type, startDate, endDate]);

    const handleDelete = async (row) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This will delete the transaction and update the balance!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!',
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`${config.deleteApi}/${row.id}`);
                    Swal.fire('Deleted!', 'Transaction removed.', 'success');
                    fetchLedgerData();
                } catch (err) {
                    Swal.fire('Error!', 'Failed to delete transaction.', 'error');
                }
            }
        });
    };

    const rows = useMemo(() => {
        let running = Number(openingBalance) || 0;
        return ledgerEntries.map((row) => {
            const debit = Number(row.debit) || 0;
            const credit = Number(row.credit) || 0;
            // Balance Logic: Balance = Opening + Debit - Credit
            running = running + debit - credit;
            return { ...row, debit, credit, balance: running };
        });
    }, [ledgerEntries, openingBalance]);

    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);

    const columns = [
        {
            header: "Date",
            render: (row) => new Date(row.date || row.created_at).toLocaleDateString('en-GB')
        },
        {
            header: "Ref/Type",
            render: (row) => <span className="font-semibold uppercase text-xs">{row.reference_no || row.type || '—'}</span>
        },
        {
            header: "Particulars",
            render: (row) => (
                <div>
                    <div className="font-medium text-body">{row.description || row.note || 'Transaction Entry'}</div>
                    {row.payment_method && (
                        <div className="text-xs text-muted italic">({row.payment_method})</div>
                    )}
                </div>
            )
        },
        {
            header: config.debitLabel,
            align: "text-right",
            render: (row) => <span className="text-red-600 font-bold">{formatCurrency(row.debit)}</span>
        },
        {
            header: config.creditLabel,
            align: "text-right",
            render: (row) => <span className="text-green-600 font-bold">{formatCurrency(row.credit)}</span>
        },
        {
            header: "Balance",
            align: "text-right",
            render: (row) => <span className="font-black text-primary-dark">{formatCurrency(row.balance)}</span>
        }
    ];

    if (loading) return <div className="flex justify-center p-20"><BeatLoader color="#567C8D" /></div>;

    return (
        <div className="ui-card">
            <button className='text-sm font-bold mb-4 flex items-center gap-1 hover:opacity-80 print:hidden' onClick={() => navigate(-1)}>
                <ArrowLeft size={18} /> Back
            </button>

            <div id="ledger">
                <div className="text-center border-b pb-4">
                    <h1 className="text-xl font-bold uppercase text-primary-dark">{depotName}</h1>
                    <p className="text-gray-500 font-medium">{config.title} Statement</p>
                </div>

                <div className="flex justify-between items-start py-6">
                    <div>
                        <h2 className="text-lg font-bold flex items-center gap-2">
                            <FileText size={20} className="text-primary" />
                            {entityInfo?.[config.nameKey] || 'N/A'}
                        </h2>
                        <div className="text-sm flex gap-3 mt-1 text-gray-600">
                            <span>{entityInfo?.phone || entityInfo?.lender_phone || ''}</span>
                            <span>|</span>
                            <span>{entityInfo?.address || 'Address N/A'}</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <button onClick={() => window.print()} className="btn btn-primary btn-sm mb-2 print:hidden">
                            <Printer size={14} className="mr-1" /> Print
                        </button>
                        <p className="text-xs font-bold text-primary">Period: {startDate || 'Start'} to {endDate || 'End'}</p>
                    </div>
                </div>

                <div className="flex justify-between font-bold bg-gray-100 p-3 rounded mb-2 text-sm border">
                    <span>Opening Balance</span>
                    <span>{formatCurrency(openingBalance)}</span>
                </div>

                <Table
                    columns={columns}
                    data={rows}
                    onDelete={userRole === 'super-admin' ? handleDelete : null}
                    totalItems={rows.length}
                    itemsPerPage={rows.length}
                />

                <div className="p-4 grid grid-cols-3 gap-4 border-t mt-4 bg-gray-50 rounded-b">
                    <div className="flex flex-col">
                        <span className="text-xs text-muted uppercase font-bold">Total {config.debitLabel}</span>
                        <span className="text-lg font-bold text-red-600">{formatCurrency(totalDebit)}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xs text-muted uppercase font-bold">Total {config.creditLabel}</span>
                        <span className="text-lg font-bold text-green-600">{formatCurrency(totalCredit)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                        <span className="text-xs text-muted uppercase font-bold">Final Balance</span>
                        <span className="text-xl font-black text-primary-dark">
                            {formatCurrency(rows.length > 0 ? rows[rows.length - 1].balance : openingBalance)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UniversalLedger;