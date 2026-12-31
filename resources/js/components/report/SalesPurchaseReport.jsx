import React, { useState } from "react";
import { BarChart3 } from "lucide-react";
import CustomerProductPerformance from "./CustomerProductPerformance";
import SupplierCustomerPerformance from "./SupplierCustomerPerformance";
import DateWiseSalesReport from "./DateWiseSalesReport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const SalesPurchaseReport = () => {
    const [selectedDepot] = useState("");
    const { t } = useLanguage();
    const { hasPermission, hasAnyPermission } = usePermissions();

    const showCustomerProduct = hasPermission("reports.customer_product");
    const showSupplierCustomer = hasPermission("reports.supplier_customer");
    const showDateWise = hasAnyPermission(["reports.date_wise_sales", "reports.invoice_wise_sales"]);

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[var(--neu-bevel)]">
                <div className="flex items-center gap-3">
                    <div
                        className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                        <BarChart3 size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t("sales_purchase_reports", "Sales & Purchase Reports")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("sales_purchase_reports_sub", "Generate customer, supplier, product performance, and date-wise sales reports.")}
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
                {showCustomerProduct && <CustomerProductPerformance selectedDepot={selectedDepot} />}
                {showSupplierCustomer && <SupplierCustomerPerformance selectedDepot={selectedDepot} />}
                {showDateWise && <DateWiseSalesReport selectedDepot={selectedDepot} />}
            </div>
        </div>
    );
};

export default SalesPurchaseReport;
