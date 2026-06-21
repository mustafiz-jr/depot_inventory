// resources/js/components/SalesReturn.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';

const SalesReturn = () => {
    const [invoiceNo, setInvoiceNo] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleProceed = async () => {
        if (!invoiceNo.trim()) {
            SweetAlert.warning('Validation', 'Please enter an invoice number.');
            return;
        }

        // Show confirmation dialog before proceeding
        const confirmResult = await SweetAlert.confirm(
            'Confirm Return',
            `Are you sure you want to process a return for invoice ${invoiceNo.trim()}?`
        );
        if (!confirmResult.isConfirmed) return;

        setLoading(true);
        try {
            const res = await axios.get(`/api/sales-return-create?invoice_no=${invoiceNo.trim()}`);

            if (res.data.status === 'success') {
                navigate('/sales-return-create', {
                    state: {
                        customer: res.data.customer,
                        returnableProducts: res.data.returnable_products,
                        users: res.data.users,
                        sale: res.data.sale,
                        invoiceNo: invoiceNo.trim()
                    }
                });
            } else {
                SweetAlert.error('Error', res.data.message || 'Invoice not found or depot mismatch.');
            }
        } catch (error) {
            const msg = error.response?.data?.message || 'Failed to fetch invoice data.';
            SweetAlert.error('Error', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-1 gap-6">
                <h2 className="text-title">Sales Return</h2>

                <div className="border p-5 rounded border-[#d1dbe5]">
                    <div className="flex items-center gap-2 mb-6 border-l-4 border-[#567C8D] pl-3">
                        <FileText className="text-[#567C8D]" size={20} />
                        <h2 className="text-lg font-bold text-[#2F4156]">Enter Sales Invoice Number</h2>
                    </div>

                    <div className="">
                        <label className="form-label">Invoice Number</label>
                        <input
                            type="text"
                            className="w-full p-2 border border-[var(--border)] focus:border-0 rounded outline-none focus:ring focus:ring-[var(--primary)]"
                            placeholder="e.g. 250101000001"
                            value={invoiceNo}
                            onChange={(e) => setInvoiceNo(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={handleProceed}
                        disabled={loading || !invoiceNo.trim()}
                        className="btn-primary btn mt-4"
                    >
                        {loading ? 'Validating Invoice...' : 'Go For Return'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SalesReturn;