import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import axios from "axios";

const SalesPurchaseReport = () => {
    const navigate = useNavigate();
    const [purchaseInv, setPurchaseInv] = useState("");
    const [purchaseReturnInv, setPurchaseReturnInv] = useState("");

    // New states for Sales
    const [salesInv, setSalesInv] = useState("");
    const [salesReturnInv, setSalesReturnInv] = useState("");

    const [loading, setLoading] = useState(false);

    // Purchase Handlers
    const handlePurchasePrint = () => {
        if (!purchaseInv.trim()) {
            return Swal.fire("Error", "Please enter a purchase invoice number", "error");
        }
        const baseUrl = axios.defaults.baseURL || window.location.origin;
        const pdfUrl = `${baseUrl}/api/purchase-invoice-pdf/${purchaseInv.trim()}`;
        window.open(pdfUrl, '_blank');
    };

    const handlePurchaseReturnPrint = () => {
        if (!purchaseReturnInv.trim()) {
            return Swal.fire("Error", "Please enter a purchase return invoice number", "error");
        }
        const baseUrl = axios.defaults.baseURL || window.location.origin;
        const pdfUrl = `${baseUrl}/api/purchase-return-invoice-pdf/${purchaseReturnInv.trim()}`;
        window.open(pdfUrl, '_blank');
    };

    // New Sales Handlers
    const handleSalesPrint = () => {
        if (!salesInv.trim()) {
            return Swal.fire("Error", "Please enter a sales invoice number", "error");
        }
        const baseUrl = axios.defaults.baseURL || window.location.origin;
        // Logic mapping to sales_invoice.blade.php
        const pdfUrl = `${baseUrl}/api/sale-invoice-pdf/${salesInv.trim()}`;
        window.open(pdfUrl, '_blank');
    };

    const handleSalesReturnPrint = () => {
        if (!salesReturnInv.trim()) {
            return Swal.fire("Error", "Please enter a sales return invoice number", "error");
        }
        const baseUrl = axios.defaults.baseURL || window.location.origin;
        // Logic mapping to sales_return_invoice.blade.php
        const pdfUrl = `${baseUrl}/api/sales-return-invoice-pdf/${salesReturnInv.trim()}`;
        window.open(pdfUrl, '_blank');
    };

    return (
        <div className="p-4 bg-[var(--bg-main)]">
            <div className="mb-6 p-2 border-b border-[var(--border)]">
                <h1 className="text-title">Sales & Purchase Reports</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Purchase Section (Existing) */}
                <div className="ui-card p-6 rounded-lg shadow-sm border border-[var(--border)]">
                    <h2 className="text-subtitle mb-4">Supplier Invoice Search</h2>
                    <p className="text-small mb-4">Enter the invoice number below to locate or print records.</p>

                    <div className="mb-6">
                        <label className="text-label block mb-1">Purchase Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. 1910240001"
                                value={purchaseInv}
                                onChange={(e) => setPurchaseInv(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handlePurchasePrint()}
                            />
                            <button onClick={handlePurchasePrint} className="btn btn-primary">
                                Search
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="text-label block mb-1">Purchase Return Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. 0001191025"
                                value={purchaseReturnInv}
                                onChange={(e) => setPurchaseReturnInv(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handlePurchaseReturnPrint()}
                            />
                            <button onClick={handlePurchaseReturnPrint} className="btn btn-primary">
                                Search
                            </button>
                        </div>
                    </div>
                </div>

                {/* Sales Section (New) */}
                <div className="ui-card p-6 rounded-lg shadow-sm border border-[var(--border)]">
                    <h2 className="text-subtitle mb-4">Customer Invoice Search</h2>
                    <p className="text-small mb-4">Enter the sales or return invoice number for customer records.</p>

                    <div className="mb-6">
                        <label className="text-label block mb-1">Sales Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. INV-1001"
                                value={salesInv}
                                onChange={(e) => setSalesInv(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSalesPrint()}
                            />
                            <button onClick={handleSalesPrint} className="btn btn-primary">
                                Search
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="text-label block mb-1">Sales Return Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. RET-1001"
                                value={salesReturnInv}
                                onChange={(e) => setSalesReturnInv(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSalesReturnPrint()}
                            />
                            <button onClick={handleSalesReturnPrint} className="btn btn-primary">
                                Search
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalesPurchaseReport;