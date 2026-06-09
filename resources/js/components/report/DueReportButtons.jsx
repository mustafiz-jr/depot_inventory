import React from 'react';

const DueReportButtons = () => {
    const depotId = localStorage.getItem('depot_id') || '';

    const handleDownloadPdf = (type) => {
        const url = `api/due-report/${type}?pdf=1${depotId ? `&depot_id=${depotId}` : ''}`;
        window.open(url, '_blank');
    };

    const buttons = [
        { type: 'customer', label: 'Customer Due' },
        { type: 'employee', label: 'Employee Due' },
        { type: 'supplier', label: 'Supplier Due' },
        { type: 'loan', label: 'Payable Loan' },
    ];

    return (
        <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {buttons.map((btn) => (
                <button
                    key={btn.type}
                    onClick={() => handleDownloadPdf(btn.type)}
                    className='btn btn-primary'
                >
                    {btn.label}
                </button>
            ))}
        </div>
    );
};

export default DueReportButtons;