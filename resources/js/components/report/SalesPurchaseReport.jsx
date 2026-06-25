import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import CustomerProductPerformance from "./CustomerProductPerformance";
import SupplierCustomerPerformance from "./SupplierCustomerPerformance";
import DateWiseSalesReport from "./DateWiseSalesReport";

const SalesPurchaseReport = () => {
    const navigate = useNavigate();
    const [selectedDepot, setSelectedDepot] = useState("");

    return (
        <div className="p-4">
            <div className="mb-6 p-2 border-b border-[var(--border)]">
                <h1 className="text-title">Sales & Purchase Reports</h1>
            </div>

         

            {/* Two‑column grid: 2 per row on md+, 1 on small */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <CustomerProductPerformance selectedDepot={selectedDepot} />
                <SupplierCustomerPerformance selectedDepot={selectedDepot} />
                <DateWiseSalesReport selectedDepot={selectedDepot} />
            </div>
        </div>
    );
};

export default SalesPurchaseReport;