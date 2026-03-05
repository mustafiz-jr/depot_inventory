import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import axios from "axios";

const SalesPurchaseReport = () => {
    const navigate = useNavigate();
    const [purchaseInv, setPurchaseInv] = useState("");
    const [salesInv, setSalesInv] = useState("");
    const [loading, setLoading] = useState(false);

    const handlePurchasePrint = () => {
        if (!purchaseInv.trim()) {
            return Swal.fire("Error", "Please enter a purchase invoice number", "error");
        }

        const baseUrl = axios.defaults.baseURL || window.location.origin;
        const pdfUrl = `${baseUrl}/api/purchase-invoice-pdf/${purchaseInv.trim()}`;

        window.open(pdfUrl, '_blank');
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            handlePurchasePrint();
        }
    };

    const handlePurchaseSearch = () => {
        if (!purchaseInv.trim()) {
            Swal.fire("Error", "Please enter a purchase invoice number", "error");
            return;
        }
        navigate(`/purchase-invoice-view/${purchaseInv.trim()}`);
    };

    return (
        <div className="p-4 bg-[var(--bg-main)]">
            <div className="mb-6 p-2 border-b border-[var(--border)]">
                <h1 className="text-title">Sales & Purchase Reports</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="ui-card p-6 rounded-lg shadow-sm border border-[var(--border)]">
                    <h2 className="text-subtitle mb-4">Invoice Search</h2>
                    <p className="text-small mb-4">Enter the invoice number below to locate or print records.</p>

                    {/* Purchase Invoice Section */}
                    <div className="mb-6">
                        <label className="text-label block mb-1">Purchase Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. 1910240001"
                                value={purchaseInv}
                                onChange={(e) => setPurchaseInv(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handlePurchaseSearch()}
                            />
                            <button
                                onClick={handlePurchasePrint}
                                disabled={loading}
                                className="btn btn-primary"
                            >
                                {loading ? "Searching..." : "Search"}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="text-label block mb-1">Sales Invoice</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. SINV-1001"
                                value={salesInv}
                                onChange={(e) => setSalesInv(e.target.value)}
                            />
                            <button className="btn btn-primary">Search</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalesPurchaseReport;