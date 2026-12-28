import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, PlusCircle, Save, ShoppingBag } from "lucide-react";
import axios from "axios";
import { BeatLoader } from "react-spinners";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";

const SalesCreate = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const location = useLocation();
    const navigate = useNavigate();
    const { id: editSaleId } = useParams();
    const isEditMode = Boolean(editSaleId);
    const { customerId, employeeId, saleTarget } = location.state || {};
    const isEmployeeSale = Boolean(employeeId) || saleTarget === "employee";
    const [effectiveCustomerId, setEffectiveCustomerId] = useState(customerId || "");
    const [effectiveEmployeeId, setEffectiveEmployeeId] = useState(employeeId || "");
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [customerData, setCustomerData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(Boolean(customerId || employeeId || editSaleId));
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);
    const [invoiceNo, setInvoiceNo] = useState("");

    const [stagedItem, setStagedItem] = useState({
        carton_qty: "0",
        piece_qty: "0",
        bonus_piece: "0",
        carton_price: "0",
        piece_price: "0",
        discount_per_ctn: "0",
        net_carton_price: "0",
        total: "0",
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        discount_percent: "0",
        discount_amount: "0",
        paid_amount: "0",
        payment_method: "cash",
        approved_by: null,
        depot_id: depotId,
        note: "",
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, height: "34px", padding: "0 8px" }),
        indicatorsContainer: (base) => ({ ...base, height: "34px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        if (isEditMode) {
            setLoading(true);
            axios
                .get(`/api/sale-edit-data/${editSaleId}`)
                .then(async (res) => {
                    const sale = res.data.sale;
                    setEffectiveCustomerId(sale.customer_id);
                    setCustomerData(sale.customer);
                    setInvoiceNo(sale.invoice_no);

                    const seenNames = new Set();
                    const combinedOptions = [];
                    (res.data.users || []).forEach((u) => {
                        const key = (u.name || "").trim().toLowerCase();
                        if (key && !seenNames.has(key)) {
                            seenNames.add(key);
                            combinedOptions.push({
                                value: u.name,
                                label: u.name,
                            });
                        }
                    });
                    (res.data.employees || []).forEach((emp) => {
                        const key = (emp.name || "").trim().toLowerCase();
                        if (key && !seenNames.has(key)) {
                            seenNames.add(key);
                            combinedOptions.push({
                                value: emp.name,
                                label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
                            });
                        }
                    });
                    setUsers(combinedOptions);

                    setFormData((prev) => ({
                        ...prev,
                        date: sale.date ? sale.date.split("T")[0] : prev.date,
                        discount_percent: String(sale.discount_percent ?? 0),
                        discount_amount: String(sale.discount_amount ?? 0),
                        paid_amount: String(sale.paid_amount ?? 0),
                        depot_id: sale.depot_id,
                        note: sale.note || "",
                        approved_by: sale.approved_by_name
                            ? { value: sale.approved_by_name, label: sale.approved_by_name }
                            : combinedOptions[0] || null,
                    }));

                    const mappedItems = (sale.items || []).map((it) => {
                        const pcsPerCtn = parseFloat(it.product?.pcs_per_carton) || 1;
                        const qty = parseFloat(it.quantity) || 0;
                        const unitPrice = parseFloat(it.unit_price) || 0;
                        return {
                            product_id: it.product_id,
                            name: it.product?.name || "Product",
                            product_name: it.product?.name || "Product",
                            big_unit_name: it.product?.big_unit_name || "Ctn",
                            small_unit_name: it.product?.small_unit_name || "Pcs",
                            pcs_per_carton: pcsPerCtn,
                            carton_qty: qty / pcsPerCtn,
                            piece_qty: qty,
                            bonus_piece: parseFloat(it.free_quantity ?? 0),
                            carton_price: unitPrice * pcsPerCtn,
                            piece_price: unitPrice,
                            discount_per_ctn: parseFloat(it.discount_amount ?? 0),
                            net_carton_price: parseFloat(it.net_unit_price ?? unitPrice),
                            total: parseFloat(it.total_price ?? 0),
                        };
                    });
                    setItems(mappedItems);

                    setProducts(
                        (res.data.products || []).map((p) => ({
                            value: p.id,
                            label: `${p.name} | ${p.stock_in_pcs}Pcs`,
                            ...p,
                        }))
                    );
                })
                .catch(() => {
                    SweetAlert.error("Error", "Failed to load sale invoice for editing.");
                    navigate("/sale-list");
                })
                .finally(() => setLoading(false));
            return;
        }

        if (customerId || employeeId) {
            setLoading(true);
            const queryParam = employeeId
                ? `employee_id=${employeeId}`
                : `customer_id=${customerId}`;
            axios
                .get(`/api/sale-create?${queryParam}`)
                .then((res) => {
                    const data = res.data.data;
                    if (data.sale_target === "employee" && data.selected_employee) {
                        const emp = data.selected_employee;
                        setEffectiveEmployeeId(emp.id);
                        setCustomerData({
                            organization_name: emp.name,
                            owner_name: emp.designation || (isBn ? "কর্মচারী" : "Employee"),
                            phone: emp.phone,
                            email: emp.email,
                            current_balance: emp.current_balance || 0,
                        });
                    } else {
                        setCustomerData(data.selected_customer);
                    }
                    setInvoiceNo(data.invoice_no);

                    const seenNames = new Set();
                    const combinedOptions = [];
                    (data.users || []).forEach((u) => {
                        const key = (u.name || "").trim().toLowerCase();
                        if (key && !seenNames.has(key)) {
                            seenNames.add(key);
                            combinedOptions.push({
                                value: u.name,
                                label: u.name,
                            });
                        }
                    });
                    (data.employees || []).forEach((emp) => {
                        const key = (emp.name || "").trim().toLowerCase();
                        if (key && !seenNames.has(key)) {
                            seenNames.add(key);
                            combinedOptions.push({
                                value: emp.name,
                                label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
                            });
                        }
                    });
                    setUsers(combinedOptions);

                    const productOptions = data.products
                        .filter((p) => parseFloat(p.stock_in_pcs) > 0)
                        .map((p) => ({
                            value: p.id,
                            label: `${p.name} | ${p.stock_in_pcs}Pcs${p.price_source === "customer_last_invoice" ? " • Last Price" : ""}`,
                            ...p,
                        }));
                    setProducts(productOptions);

                    setFormData((prev) => ({
                        ...prev,
                        approved_by: null,
                    }));
                })
                .catch(() =>
                    SweetAlert.error("Error", "Failed to load sales data"),
                )
                .finally(() => setLoading(false));
        }
    }, [customerId, employeeId, depotId]);

    const parseNumber = (value) => {
        if (value === "" || value === null || value === undefined) return 0;
        let cleaned = String(value).trim().replace(/[^0-9.-]/g, "");
        const parts = cleaned.split(".");
        if (parts.length > 2) {
            cleaned = parts[0] + "." + parts.slice(1).join("");
        }
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) ? 0 : parsed;
    };

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const sizing = parseFloat(selected.pcs_per_carton) || 1;
            const ctnPrice = parseFloat(selected.sale_price_big_unit) || 0;
            const pcsPrice = parseFloat(selected.sale_price_small_unit) || (ctnPrice / sizing);

            setStagedItem({
                carton_qty: "1",
                piece_qty: String(sizing),
                bonus_piece: "0",
                carton_price: String(ctnPrice),
                piece_price: String(pcsPrice),
                discount_per_ctn: "0",
                net_carton_price: String(ctnPrice),
                total: String(ctnPrice),
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let updated = { ...stagedItem, [field]: value };

        const cartonQty = parseNumber(updated.carton_qty);
        const pieceQty = parseNumber(updated.piece_qty);
        const cartonPrice = parseNumber(updated.carton_price);
        const piecePrice = parseNumber(updated.piece_price);
        const discountPerCtn = parseNumber(updated.discount_per_ctn);

        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;
        const availableStock = parseFloat(selectedProduct?.stock_in_pcs) || 0;

        if (field === "carton_qty") {
            const newPieceQty = cartonQty * sizing;
            updated.piece_qty = String(newPieceQty);
        } else if (field === "piece_qty") {
            const newCartonQty = sizing > 0 ? pieceQty / sizing : 0;
            updated.carton_qty = String(newCartonQty);
        }

        if (field === "carton_price") {
            const newPiecePrice = sizing > 0 ? cartonPrice / sizing : 0;
            updated.piece_price = String(newPiecePrice);
        } else if (field === "piece_price") {
            const newCartonPrice = piecePrice * sizing;
            updated.carton_price = String(newCartonPrice);
        }

        const netCartonPrice = parseNumber(updated.carton_price) - discountPerCtn;
        updated.net_carton_price = String(netCartonPrice);

        const total = cartonQty * netCartonPrice;
        updated.total = String(total);

        if (field === "carton_qty" || field === "piece_qty") {
            const finalPieceQty = parseNumber(updated.piece_qty);
            if (finalPieceQty > availableStock) {
                SweetAlert.error(
                    "Inadequate Stock",
                    `Only ${availableStock} pcs available.`
                );
            }
        }

        setStagedItem(updated);
    };

    const addItem = () => {
        const pieceQty = parseNumber(stagedItem.piece_qty);
        if (!selectedProduct || pieceQty <= 0) {
            SweetAlert.warning("Validation", "Please enter a valid quantity.");
            return;
        }
        if (items.find((item) => item.product_id === selectedProduct.value)) {
            SweetAlert.error("Info", "Product already in cart.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            sizing: parseFloat(selectedProduct.pcs_per_carton) || 1,
            carton_qty: parseNumber(stagedItem.carton_qty),
            piece_qty: pieceQty,
            bonus_piece: parseNumber(stagedItem.bonus_piece),
            carton_price: parseNumber(stagedItem.carton_price),
            piece_price: parseNumber(stagedItem.piece_price),
            discount_per_ctn: parseNumber(stagedItem.discount_per_ctn),
            net_carton_price: parseNumber(stagedItem.net_carton_price),
            total: parseNumber(stagedItem.total),
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
        setStagedItem({
            carton_qty: "0",
            piece_qty: "0",
            bonus_piece: "0",
            carton_price: "0",
            piece_price: "0",
            discount_per_ctn: "0",
            net_carton_price: "0",
            total: "0",
        });
    };

    const subtotal = items.reduce((acc, item) => acc + (parseFloat(item.total) || 0), 0);
    const discountAmount = parseNumber(formData.discount_amount);
    const afterDiscount = subtotal - discountAmount;
    const prevBalance = parseFloat(customerData?.current_balance ?? 0);
    const totalOutstanding = prevBalance - afterDiscount;

    const handleDiscountAmountChange = (e) => {
        setFormData({
            ...formData,
            discount_amount: e.target.value,
            discount_percent: "0",
        });
    };

    const handleDiscountPercentChange = (e) => {
        const pct = parseNumber(e.target.value);
        const calculatedAmt = (subtotal * pct) / 100;
        setFormData({
            ...formData,
            discount_percent: e.target.value,
            discount_amount: String(calculatedAmt),
        });
    };

    const handleBack = async () => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "Any unsaved changes will be lost. Do you want to leave?"
        );
        if (!result.isConfirmed) return;
        navigate(-1);
    };

    const handleSave = async () => {
        if (!formData.date || !formData.approved_by || items.length === 0) {
            return SweetAlert.error("Validation", "Please complete all required fields.");
        }

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Sale?" : "Confirm Sale?",
            isEditMode ? "Update this sales invoice?" : "Generate this invoice?"
        );
        if (!result.isConfirmed) return;

        setLoading(true);
        const payload = {
            ...formData,
            invoice_no: invoiceNo,
            items: items,
            customer_id: isEmployeeSale ? null : (effectiveCustomerId || customerId),
            employee_id: isEmployeeSale ? (effectiveEmployeeId || employeeId) : null,
            subtotal_amount: subtotal,
            total_amount: afterDiscount,
            discount_amount: parseNumber(formData.discount_amount),
            discount_percent: parseNumber(formData.discount_percent),
            approved_by_name: formData.approved_by?.value || "",
        };

        try {
            const response = isEditMode
                ? await axios.put(`/api/sale-update/${editSaleId}`, payload)
                : await axios.post("/api/sale-store", payload);
            if (response.data.status === "success") {
                SweetAlert.toast(
                    isEditMode ? "Sales invoice updated." : "Sales invoice created.",
                    "success"
                );
                const newInvoiceNo = response.data.invoice_no;


                setTimeout(async () => {
                    try {
                        const pdfRes = await fetch(`/api/sale-invoice-pdf/${newInvoiceNo}`);
                        if (!pdfRes.ok) {
                            const errText = await pdfRes.text();
                            throw new Error(errText.substring(0, 200));
                        }
                        const blob = await pdfRes.blob();
                        const url = URL.createObjectURL(blob);
                        window.open(url, '_blank');
                        setTimeout(() => URL.revokeObjectURL(url), 10000);
                    } catch (pdfError) {
                        SweetAlert.error("PDF Error", pdfError.message);
                    } finally {
                        navigate(-1);
                    }
                }, 1000);
            }
        } catch (error) {
            SweetAlert.error("Error", error.response?.data?.message || "Failed to save sale.");
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        {
            header: isBn ? "ক্রমিক" : "SL",
            width: "3%",
            align: "text-center",
            render: (_, index) => <span>{index + 1}</span>,
        },
        { header: isBn ? "প্রোডাক্ট" : "Product", key: "name", align: "text-left" },
        {
            header: isBn ? "কার্টন" : "Ctn",
            render: (row) => Number(row.carton_qty || 0).toFixed(2),
        },
        { header: isBn ? "পিস" : "Pcs", render: (row) => row.piece_qty },
        { header: isBn ? "মূল্য/কার্টন" : "Price/Ctn", render: (row) => Number(row.carton_price || 0).toFixed(2) },
        { header: isBn ? "মূল্য/পিস" : "Price/Pcs", render: (row) => Number(row.piece_price || 0).toFixed(2) },
        { header: isBn ? "বোনাস" : "Bonus", render: (row) => Number(row.bonus_piece || 0).toFixed(2) },
        {
            header: isBn ? "ছাড়/কার্টন" : "Disc/Ctn",
            render: (row) => Number(row.discount_per_ctn || 0).toFixed(2),
            align: "",
        },
        {
            header: isBn ? "নিট মূল্য/কার্টন" : "Net Price/Ctn",
            render: (row) => Number(row.net_carton_price || 0).toFixed(2),
            align: "",
        },
        {
            header: isBn ? "মোট" : "Total",
            render: (row) => Number(row.total || 0).toFixed(2),
            align: "text-right font-black",
        },
        {
            header: "X",
            render: (_, index) => (
                <Trash2
                    size={16}
                    className="text-red-500 cursor-pointer"
                    onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                    }
                />
            ),
        },
    ];

    if (!customerId && !employeeId && !isEditMode)
        return (
            <div className="p-10 text-center text-[var(--text-muted)]">
                {isBn ? "অনুগ্রহ করে প্রথমে একটি কাস্টমার বা কর্মচারী নির্ধারণ করুন।" : "Please select a customer or employee first."}
            </div>
        );

    return (
        <div className="relative min-h-[70vh] w-full p-2.5 sm:p-3 space-y-2.5 text-xs sm:text-[13px] lg:text-sm">
            {loading && (
                <div className="absolute inset-0 z-9999 flex flex-col items-center justify-center gap-3 bg-[var(--bg-main)]/75 backdrop-blur-sm">
                    <BeatLoader color="var(--primary)" size={15} margin={2} />
                    <p className="text-sm font-medium text-[var(--primary)]">
                        {isBn ? "কাস্টমারের তথ্য ও প্রোডাক্টের মূল্য লোড হচ্ছে..." : "Loading customer information and products pricing..."}
                    </p>
                </div>
            )}

            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <ShoppingBag size={16} />
                    </div>
                    <div>
                        <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode
                                ? (isBn ? "সেলস অর্ডার সম্পাদনা" : "Edit Sales Order")
                                : t("sales_order", "Sales Order")}
                        </h1>
                        <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                            {isBn
                                ? "কাস্টমারের জন্য প্রোডাক্ট যোগ, ছাড় নির্ধারণ ও বিক্রয় ইনভয়েস সংরক্ষণ করুন।"
                                : "Add sold products, apply discounts, and confirm the customer invoice."}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleBack}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                >
                    <ArrowLeft size={14} /> {isBn ? "ফিরে যান" : "Back"}
                </button>
            </div>

            {/* CUSTOMER INFO & PRODUCT ENTRY CARD */}
            <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <ShoppingBag size={13} className="text-[var(--primary)]" />
                        {isBn ? "কাস্টমার তথ্য ও প্রোডাক্ট এন্ট্রি" : "Customer Info & Product Entry"}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                        {items.length} {isBn ? "টি আইটেম" : "items"}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 space-y-3">
                    {/* Customer Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)]">
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "কাস্টমার" : "Customer"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-semibold text-[var(--text-primary)] truncate">
                                {customerData?.organization_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "মালিক" : "Owner"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] truncate">
                                {customerData?.owner_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ফোন" : "Phone"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                {customerData?.phone || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ইমেইল" : "Email"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] truncate">
                                {customerData?.email || "N/A"}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "লেজার ব্যালেন্স" : "Ledger Balance"}
                            </span>
                            <p
                                className={`text-xs sm:text-sm lg:text-[15px] font-bold tabular-nums ${
                                    prevBalance < 0 ? "text-red-500" : "text-emerald-500"
                                }`}
                            >
                                {isBn ? "৳" : "BDT "} {prevBalance.toLocaleString()}
                            </p>
                        </div>
                    </div>

                    {/* Product Search */}
                    <div>
                        <label className="text-[12px] sm:text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                            {t("search_select_product", "Search & Select Product")}
                        </label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={handleProductSelect}
                            placeholder={
                                loading
                                    ? (isBn ? "প্রোডাক্ট লোড হচ্ছে..." : "Loading products...")
                                    : products.length === 0
                                        ? (isBn ? "স্টকসহ কোনো প্রোডাক্ট নেই" : "No products available with stock")
                                        : (isBn ? "ইনভেন্টরি প্রোডাক্ট সার্চ করুন..." : "Search Inventory Product...")
                            }
                            isLoading={loading}
                            isSearchable
                            isClearable
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                        />

                        {selectedProduct && (
                            <div className="mt-3 p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-2.5">
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "কার্টন পরিমাণ" : "Ctn Qty"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.carton_qty}
                                            onChange={(e) => updateStagedItem("carton_qty", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "পিস পরিমাণ" : "Pcs Qty"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.piece_qty}
                                            onChange={(e) => updateStagedItem("piece_qty", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "মূল্য/কার্টন" : "Price/Ctn"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.carton_price}
                                            onChange={(e) => updateStagedItem("carton_price", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "মূল্য/পিস" : "Price/Pcs"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.piece_price}
                                            onChange={(e) => updateStagedItem("piece_price", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "বোনাস" : "Bonus"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.bonus_piece}
                                            onChange={(e) => updateStagedItem("bonus_piece", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "ছাড়/কার্টন" : "Disc/Ctn"}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm text-center focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                            value={stagedItem.discount_per_ctn}
                                            onChange={(e) => updateStagedItem("discount_per_ctn", e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "মোট" : "Total"}
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            className="w-full h-[36px] px-2 rounded border border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] font-bold text-xs sm:text-sm text-center tabular-nums"
                                            value={stagedItem.total}
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={addItem}
                                        className="h-8 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition shadow-none"
                                    >
                                        <PlusCircle size={14} /> {isBn ? "কার্টে যোগ করুন" : "Add Item"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ITEMS TABLE */}
            <Table columns={columns} data={items} loading={loading} />

            {/* BOTTOM 2-COLUMN WORKSPACE: NOTE LEFT, SUMMARY RIGHT */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                <div className="md:col-span-8 tvx-card !rounded-md !shadow-none overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                        <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">
                            {t("note_remarks", "Note / Remarks")}
                        </span>
                    </div>
                    <div className="p-3 flex-grow flex">
                        <textarea
                            className="w-full min-h-[220px] p-2.5 text-xs sm:text-sm outline-none bg-[var(--bg-card)] text-[var(--text-primary)] flex-grow rounded border border-[var(--border)] focus:border-[var(--primary)]"
                            placeholder={isBn ? "অতিরিক্ত তথ্য লিখুন..." : "Enter additional details..."}
                            value={formData.note}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    note: e.target.value,
                                })
                            }
                        ></textarea>
                    </div>
                </div>

                <div className="md:col-span-4 space-y-2.5 p-3.5 tvx-card !rounded-md !shadow-none">
                    <div className="grid grid-cols-1 gap-2 border-b border-[var(--border)] pb-3">
                        <div className="flex flex-col gap-1">
                            <Input
                                label={isBn ? "বিক্রয়ের তারিখ" : "Sale Date"}
                                type="date"
                                value={formData.date}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        date: e.target.value,
                                    })
                                }
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[12px] sm:text-[13px] font-medium text-[var(--text-secondary)]">
                                {isBn ? "বিক্রয়কারী" : "Sales By"}{" "}
                                <span className="text-red-500">*</span>
                            </label>
                            <Select
                                options={users}
                                value={formData.approved_by}
                                onChange={(opt) =>
                                    setFormData({
                                        ...formData,
                                        approved_by: opt,
                                    })
                                }
                                placeholder={isBn ? "ব্যবহারকারী নির্ধারণ করুন" : "Select..."}
                                className="text-sm"
                                isSearchable
                                isClearable
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    </div>

                    <div className="flex justify-between items-center text-xs sm:text-[13px] border-b border-[var(--border-subtle)] pb-2 pt-1">
                        <span className="text-[var(--text-secondary)]">
                            {t("ledger_balance", "Ledger Balance")}:
                        </span>
                        <span className="font-semibold tabular-nums">
                            {prevBalance.toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between items-center text-xs sm:text-[13px] border-b border-[var(--border-subtle)] pb-2">
                        <span className="text-[var(--primary)] font-medium">
                            {t("subtotal_label", "Subtotal")}:
                        </span>
                        <span className="font-semibold text-[var(--primary)] tabular-nums">
                            {subtotal.toFixed(2)}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 py-1.5 border-b border-[var(--border-subtle)]">
                        <div className="flex flex-col gap-1">
                            <Input
                                label={isBn ? "ছাড় %" : "Discount %"}
                                type="text"
                                value={formData.discount_percent}
                                onChange={handleDiscountPercentChange}
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <Input
                                label={isBn ? "ছাড় টাকা" : "Discount Amt"}
                                type="text"
                                value={formData.discount_amount}
                                onChange={handleDiscountAmountChange}
                            />
                        </div>
                    </div>

                    <div className="flex justify-between items-center py-1 text-xs sm:text-[13px]">
                        <span className="text-[var(--text-primary)] font-medium">
                            {t("net_invoice", "Net Invoice")}:
                        </span>
                        <span className="font-bold text-[var(--text-primary)] tabular-nums">
                            {afterDiscount.toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-t-2 border-[var(--primary)]">
                        <span className="text-xs sm:text-[13px] font-semibold">
                            {t("total_outstanding", "Total Outstanding")}:
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                            {totalOutstanding.toFixed(2)}
                        </span>
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="w-full h-9 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-none"
                    >
                        <Save size={16} />{" "}
                        {loading ? t("processing", "Processing...") : t("confirm_sale", "Confirm Sale")}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SalesCreate;