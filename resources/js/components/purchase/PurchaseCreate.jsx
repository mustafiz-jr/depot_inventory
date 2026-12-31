import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Trash2,
    PlusCircle,
    Save,
    ShoppingCart,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";

const PurchaseCreate = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const location = useLocation();
    const navigate = useNavigate();
    const { id: editPurchaseId } = useParams();
    const isEditMode = Boolean(editPurchaseId);
    const { supplierId } = location.state || {};
    const [effectiveSupplierId, setEffectiveSupplierId] = useState(supplierId || "");
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [supplierData, setSupplierData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);

    const [stagedItem, setStagedItem] = useState({
        carton_qty: 0,
        piece_qty: 0,
        bonus_piece: 0,
        carton_price: 0,
        piece_price: 0,
        discount_per_ctn: 0,
        net_carton_price: 0,
        total: 0,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        discount_percent: 0,
        discount_amount: 0,
        paid_amount: 0,
        payment_method: "cash",
        approved_by: null,
        depot_id: depotId,
        note: "",
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.8125rem",
            minHeight: "38px",
            height: "38px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, height: "36px", padding: "0 10px" }),
        indicatorsContainer: (base) => ({ ...base, height: "36px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    useEffect(() => {
        if (isEditMode) {
            setLoading(true);
            axios
                .get(`/api/purchase-edit-data/${editPurchaseId}`)
                .then((res) => {
                    const purchase = res.data.purchase;
                    setEffectiveSupplierId(purchase.supplier_id);
                    setSupplierData(purchase.supplier);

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
                        date: purchase.date ? purchase.date.split("T")[0] : prev.date,
                        discount_percent: String(purchase.discount_percent ?? 0),
                        discount_amount: String(purchase.discount_amount ?? 0),
                        paid_amount: String(purchase.paid_amount ?? 0),
                        depot_id: purchase.depot_id,
                        note: purchase.note || "",
                        approved_by: purchase.approved_by
                            ? { value: purchase.approved_by, label: purchase.approved_by }
                            : combinedOptions[0] || null,
                    }));

                    const mappedItems = (purchase.items || []).map((it) => {
                        const sizing = parseFloat(it.product?.pcs_per_carton) || 1;
                        const qty = parseFloat(it.quantity) || 0;
                        const unitPrice = parseFloat(it.unit_price) || 0;
                        const ctnQty = qty / sizing;
                        const discPerCtn = ctnQty > 0
                            ? ((parseFloat(it.discount_amount) || 0) * sizing) / ctnQty
                            : 0;
                        return {
                            product_id: it.product_id,
                            name: it.product?.name || "Product",
                            sizing: sizing,
                            carton_qty: ctnQty,
                            piece_qty: qty,
                            bonus_piece: parseFloat(it.free_quantity ?? 0),
                            carton_price: unitPrice * sizing,
                            piece_price: unitPrice,
                            discount_per_ctn: discPerCtn,
                            net_carton_price: parseFloat(it.net_unit_price ?? (unitPrice * sizing)),
                            total: parseFloat(it.total_price ?? 0),
                        };
                    });
                    setItems(mappedItems);

                    setProducts(
                        (res.data.products || []).map((p) => ({
                            value: p.id,
                            label: `${p.name} (${p.code})`,
                            ...p,
                        }))
                    );
                })
                .catch(() => {
                    SweetAlert.error("Error", "Failed to load purchase invoice for editing.");
                    navigate("/purchase-list");
                })
                .finally(() => setLoading(false));
            return;
        }

        if (supplierId) {
            setLoading(true);
            axios
                .get(`/api/purchase-create?supplier_id=${supplierId}`)
                .then((res) => {
                    const data = res.data.data;
                    setSupplierData(data.selected_supplier);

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

                    const productOptions = data.products.map((p) => ({
                        value: p.id,
                        label: `${p.name} (${p.code})`,
                        ...p,
                    }));
                    setProducts(productOptions);

                    setFormData((prev) => ({
                        ...prev,
                        approved_by: null,
                    }));
                })
                .catch((err) => {
                    SweetAlert.error("Error", "Failed to load purchase data");
                })
                .finally(() => setLoading(false));
        }
    }, [supplierId]);

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const sizing = parseFloat(selected.pcs_per_carton) || 1;
            const ctnPrice = parseFloat(selected.buy_price_big_unit) || 0;
            const pcsPrice =
                parseFloat(selected.buy_price_small_unit) || ctnPrice / sizing;

            setStagedItem({
                carton_qty: 1,
                piece_qty: sizing,
                bonus_piece: 0,
                carton_price: ctnPrice,
                piece_price: pcsPrice,
                discount_per_ctn: 0,
                net_carton_price: ctnPrice,
                total: ctnPrice,
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: val };
        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = val * sizing;
        } else if (field === "piece_qty") {
            updated.carton_qty = sizing > 0 ? val / sizing : 0;
        } else if (field === "carton_price") {
            updated.piece_price = sizing > 0 ? val / sizing : 0;
        } else if (field === "piece_price") {
            updated.carton_price = val * sizing;
        }

        updated.net_carton_price =
            updated.carton_price - updated.discount_per_ctn;

        updated.total = updated.carton_qty * updated.net_carton_price;

        setStagedItem(updated);
    };

    const addItem = () => {
        if (!selectedProduct) return;
        if (stagedItem.piece_qty <= 0) {
            SweetAlert.error(
                "Validation",
                "Quantity must be greater than zero.",
            );
            return;
        }
        if (items.find((item) => item.product_id === selectedProduct.value)) {
            SweetAlert.error("Info", "Product already exists in the list.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            sizing: parseFloat(selectedProduct.pcs_per_carton) || 1,
            carton_qty: stagedItem.carton_qty,
            piece_qty: stagedItem.piece_qty,
            bonus_piece: stagedItem.bonus_piece,
            carton_price: stagedItem.carton_price,
            piece_price: stagedItem.piece_price,
            discount_per_ctn: stagedItem.discount_per_ctn,
            net_carton_price: stagedItem.net_carton_price,
            total: stagedItem.total,
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
    };

    const subtotal = items.reduce((acc, item) => acc + item.total, 0);

    useEffect(() => {
        const percent = parseFloat(formData.discount_percent) || 0;

        if (percent > 0) {
            const discAmt = (subtotal * percent) / 100;

            setFormData((prev) => ({
                ...prev,
                discount_amount: discAmt.toFixed(2),
            }));
        }
    }, [formData.discount_percent, subtotal]);

    const handleDiscountAmountChange = (e) => {
        const val = parseNumber(e.target.value);

        setFormData((prev) => ({
            ...prev,
            discount_amount: val,
            discount_percent: "0",
        }));
    };

    const prevBalance = parseFloat(supplierData?.current_balance ?? 0);
    const balanceColor = prevBalance < 0 ? "text-red-600" : "text-green-600";
    const discountAmount = parseFloat(formData.discount_amount) || 0;
    const afterDiscount = subtotal - discountAmount;
    const outstanding = prevBalance - afterDiscount; 

    const handleSave = async () => {
        if (!formData.date)
            return SweetAlert.error("Validation", "Purchase date is required.");
        if (!formData.approved_by)
            return SweetAlert.error(
                "Validation",
                "Please select who approved this purchase.",
            );
        if (items.length === 0)
            return SweetAlert.error(
                "Validation",
                "Cannot process an empty purchase order.",
            );

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Purchase?" : "Confirm Purchase?",
            isEditMode
                ? "Are you sure you want to update this purchase invoice?"
                : "Are you sure you want to finalize this purchase?",
        );
        if (!result.isConfirmed) return;

        setLoading(true);

        const payload = {
            ...formData,
            items: items.map((item) => ({
                product_id: item.product_id,
                quantity: item.piece_qty,
                free_quantity: item.bonus_piece,
                unit_price: item.piece_price,
                net_carton_price: item.net_carton_price,
                discount_amount:
                    (item.discount_per_ctn / item.sizing) * item.carton_qty,
                net_unit_price: (item.total / item.piece_qty).toFixed(4),
                total_price: item.total,
            })),
            supplier_id: effectiveSupplierId || supplierId,
            subtotal_amount: subtotal,
            total_amount: afterDiscount,
            approved_by_name: formData.approved_by?.value || "",
        };

        try {
            const response = isEditMode
                ? await axios.put(`/api/purchase-update/${editPurchaseId}`, payload)
                : await axios.post("/api/purchase-store", payload);
            if (response.data.status === "success") {
                SweetAlert.toast(
                    isEditMode
                        ? "Purchase updated successfully."
                        : "Purchase confirmed successfully.",
                    "success",
                );

               
                const invoiceNo = response.data.invoice_no;
                setTimeout(() => {
                    window.open(`/api/purchase-invoice-pdf/${invoiceNo}`, '_blank');
                    navigate(-1);
                }, 1500);
            }
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message ||
                "Failed to save purchase order.",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async () => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "This will clear all items and changes!",
        );
        if (result.isConfirmed) navigate(-1);
    };

    const columns = [
        { header: isBn ? "প্রোডাক্ট" : "Product", key: "name", align: "text-left" },
        {
            header: isBn ? "কার্টন" : "Ctn",
            render: (row) => Number(row.carton_qty || 0).toFixed(2),
        },
        { header: isBn ? "পিস" : "Pcs", render: (row) => row.piece_qty },
        { header: isBn ? "বোনাস" : "Bonus", render: (row) => row.bonus_piece },
        { header: isBn ? "কার্টন মূল্য" : "Ctn Price", render: (row) => Number(row.carton_price || 0).toFixed(2) },
        { header: isBn ? "পিস মূল্য" : "Pcs Price", render: (row) => Number(row.piece_price || 0).toFixed(2) },
        {
            header: isBn ? "ছাড়/কার্টন" : "Disc/Ctn",
            render: (row) => Number(row.discount_per_ctn || 0).toFixed(2),
        },
        {
            header: isBn ? "নিট কার্টন মূল্য" : "Net Ctn Price",
            render: (row) => Number(row.net_carton_price || 0).toFixed(2),
            align: "text-center ",
        },
        {
            header: isBn ? "মোট" : "Total",
            render: (row) => Number(row.total || 0).toFixed(2),
            align: "text-right font-black",
        },
        {
            header: "Action",
            align: "text-center",
            render: (_, index) => (
                <button
                    type="button"
                    onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                    }
                    className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-red-500 hover:!bg-red-500 hover:!text-white cursor-pointer transition"
                    title="Remove Item"
                >
                    <Trash2 size={15} />
                </button>
            ),
        },
    ];

    if (!supplierId && !isEditMode)
        return (
            <div className="p-10 text-center text-[var(--text-muted)]">
                {isBn ? "অনুগ্রহ করে প্রথমে একটি সাপ্লায়ার নির্ধারণ করুন।" : "Please select a supplier first."}
            </div>
        );

    return (
        <div className="neu-purchase-create w-full p-2.5 sm:p-3 space-y-2.5 text-xs sm:text-[13px] lg:text-sm">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: "var(--primary)" }}
                    >
                        <ShoppingCart size={19} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg lg:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode
                                ? (isBn ? "পারচেজ অর্ডার সম্পাদনা" : "Edit Purchase Order")
                                : t("purchase_order", "Purchase Order")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {isBn
                                ? "সাপ্লায়ার নির্বাচন, প্রোডাক্ট যোগ ও ক্রয় ইনভয়েস সংরক্ষণ করুন।"
                                : "Add purchased products, adjust discounts, and confirm the supplier invoice."}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleCancel}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                >
                    <ArrowLeft size={14} />
                    {isBn ? "ফিরে যান" : "Back"}
                </button>
            </div>

            {/* SUPPLIER INFO & PRODUCT ENTRY CARD */}
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <ShoppingCart size={14} className="text-[var(--primary)]" />
                        {isBn ? "সাপ্লায়ার তথ্য ও প্রোডাক্ট এন্ট্রি" : "Supplier Info & Product Entry"}
                    </span>
                    <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                        {items.length} {isBn ? "টি আইটেম" : "items"}
                    </span>
                </div>

                <div className="p-3.5 space-y-3">
                    {/* Supplier Summary Strip */}
                    <div className="neu-well-inline grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 p-3 sm:p-3.5 rounded-2xl border border-[var(--neu-bevel)]">
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "সাপ্লায়ার" : "Supplier"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-semibold text-[var(--text-primary)] truncate">
                                {supplierData?.company_name || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ফোন" : "Phone"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                {supplierData?.phone || "N/A"}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "ঠিকানা" : "Address"}
                            </span>
                            <p className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-primary)] truncate">
                                {supplierData?.address || "N/A"}
                            </p>
                        </div>
                        <div className="col-span-2">
                            <span className="text-xs sm:text-[13px] lg:text-sm font-medium text-[var(--text-muted)] block">
                                {isBn ? "লেজার ব্যালেন্স" : "Ledger Balance"}
                            </span>
                            <p className={`text-xs sm:text-sm lg:text-[15px] font-bold tabular-nums ${balanceColor}`}>
                                {isBn ? "৳" : "BDT "}
                                {prevBalance.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                })}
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
                            isClearable
                            placeholder={isBn ? "প্রোডাক্ট সার্চ করুন..." : "Search Product..."}
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            classNamePrefix="react-select"
                        />

                        {selectedProduct && (
                            <div className="neu-well-inline mt-3 p-3 rounded-2xl border border-[var(--neu-bevel)] space-y-3">
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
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
                                            {isBn ? "কার্টন মূল্য" : "Ctn Price"}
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
                                            {isBn ? "পিস মূল্য" : "Pcs Price"}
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
                                            {isBn ? "বোনাস পিস" : "Bonus Pcs"}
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
                                            {isBn ? "নিট/কার্টন" : "Net/Ctn"}
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            className="w-full h-[36px] px-2 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs sm:text-sm text-center tabular-nums opacity-90"
                                            value={stagedItem.net_carton_price.toFixed(2)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "মোট টাকা" : "Total Amount"}
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            className="w-full h-[36px] px-2 rounded border border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] font-bold text-xs sm:text-sm text-center tabular-nums"
                                            value={stagedItem.total.toFixed(2)}
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={addItem}
                                        className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                                    >
                                        <PlusCircle size={15} /> {isBn ? "কার্টে যোগ করুন" : "Add Item"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ITEMS TABLE */}
            <Table
                columns={columns}
                data={items.map((item, index) => ({
                    ...item,
                    sl: index + 1,
                }))}
                loading={loading}
                totalItems={items.length}
                itemsPerPage={100}
            />

            {/* BOTTOM 2-COLUMN WORKSPACE: NOTE LEFT, SUMMARY RIGHT */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                <div className="md:col-span-8 neu-card rounded-2xl overflow-hidden flex flex-col">
                    <div className="px-4 py-2.5 border-b border-[var(--border-subtle)]">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                            {t("note_remarks", "Note / Remarks")}
                        </span>
                    </div>
                    <div className="p-3.5 flex-grow flex">
                        <textarea
                            className="w-full min-h-[220px] p-3 text-xs sm:text-sm outline-none bg-[var(--neu-surface-deep,var(--bg-subtle))] text-[var(--text-primary)] flex-grow rounded-xl border border-[var(--neu-bevel)] focus:border-[var(--primary)] transition"
                            placeholder={isBn ? "অতিরিক্ত তথ্য বা মন্তব্য লিখুন..." : "Enter additional details or remarks here..."}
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

                    <div className="md:col-span-4 space-y-3 p-4 neu-card rounded-2xl">
                        <div className="grid grid-cols-1 gap-2 border-b border-[var(--border)] pb-3">
                            <div className="flex flex-col gap-1">
                                <Input
                                    label={isBn ? "ক্রয়ের তারিখ" : "Purchase Date"}
                                    type="date"
                                    required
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
                                <label className="form-label">
                                    {isBn ? "ক্রয়কারী" : "Purchased By"}{" "}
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
                                    placeholder={isBn ? "ব্যবহারকারী নির্ধারণ করুন" : "Select User"}
                                    className="text-sm"
                                    isClearable
                                    styles={customSelectStyles}
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-xs sm:text-[13px] border-b border-[var(--border-subtle)] pb-2 pt-1">
                            <span className="text-[var(--text-secondary)]">
                                {isBn ? "পূর্ববর্তী লেজার ব্যালেন্স:" : "Previous Ledger Balance:"}
                            </span>
                            <span className="font-semibold tabular-nums">
                                {prevBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center text-xs sm:text-[13px] border-b border-[var(--border-subtle)] pb-2">
                            <span className="text-[var(--primary)] font-medium">
                                {isBn ? "বর্তমান ইনভয়েস মোট:" : "Current Invoice Total:"}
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
                                    onChange={(e) => {
                                        const val = parseNumber(e.target.value);
                                        setFormData({
                                            ...formData,
                                            discount_percent: val,
                                            discount_amount: "0",
                                        });
                                    }}
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <Input
                                    label={isBn ? "ছাড় টাকা" : "Discount Amount"}
                                    type="text"
                                    value={formData.discount_amount}
                                    onChange={handleDiscountAmountChange}
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center py-1 text-xs sm:text-[13px]">
                            <span className="text-[var(--text-primary)] font-medium">
                                {isBn ? "নিট প্রদেয় (ইনভয়েস):" : "Net Payable (Invoice):"}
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
                                {outstanding.toFixed(2)}
                            </span>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="w-full h-10 rounded-xl neu-btn-primary text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition"
                        >
                            <Save size={16} />{" "}
                            {loading ? t("processing", "Processing...") : t("confirm_purchase", "Confirm Purchase")}
                        </button>
                    </div>
                </div>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-purchase-create h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-purchase-create p {
                        font-size: 0.875rem !important;
                    }
                    .neu-purchase-create label {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-create .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-purchase-create .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-create .text-\\[13px\\] {
                        font-size: 0.88rem !important;
                    }
                    .neu-purchase-create .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-purchase-create input,
                    .neu-purchase-create select,
                    .neu-purchase-create textarea,
                    .neu-purchase-create .react-select__control {
                        font-size: 0.9rem !important;
                    }
                    .neu-purchase-create button {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-create .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-purchase-create .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default PurchaseCreate;