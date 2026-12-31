import React from 'react';
import { usePermissions } from '../permission/PermissionContext';

const DueReportButtons = () => {
    const depotId = localStorage.getItem('depot_id') || '';
    const { hasPermission } = usePermissions();

    const handleDownloadPdf = (type) => {
        const activeLang = localStorage.getItem('torvexpos_lang') === 'bn' ? 'bn' : 'en';
        const url = `/api/due-report/${type}?pdf=1&lang=${activeLang}${depotId ? `&depot_id=${depotId}` : ''}`;
        window.open(url, '_blank');
    };

    const buttons = [
        { type: 'customer', label: 'Customer Due', permission: 'customer_ledger.view', reportPerm: 'reports.due_customer_supplier' },
        { type: 'supplier', label: 'Supplier Due', permission: 'supplier_ledger.view', reportPerm: 'reports.due_customer_supplier' },
        { type: 'employee', label: 'Employee Due', permission: 'employee_ledger.view', reportPerm: 'reports.due_loan_employee' },
        { type: 'loan', label: 'Payable Loan', permission: 'loans.view', reportPerm: 'reports.due_loan_employee' },
    ].filter((btn) => hasPermission(btn.permission) && hasPermission(btn.reportPerm));

    if (buttons.length === 0) return null;

    return (
        <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {buttons.map((btn) => (
                <button
                    key={btn.type}
                    onClick={() => handleDownloadPdf(btn.type)}
                    className="neu-btn-primary h-10 px-4 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                    {btn.label}
                </button>
            ))}
        </div>
    );
};

export default DueReportButtons;