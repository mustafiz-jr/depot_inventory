import React from "react";
import { Trash, ChevronLeft, ChevronRight, EditIcon, Inbox } from "lucide-react";
import { ScaleLoader } from "react-spinners";
import { useLanguage } from "../../context/LanguageContext";

const Table = ({
    columns = [],
    data = [],
    loading = false,
    onEdit,
    onDelete,
    extraActions,
    currentPage = 1,
    itemsPerPage = 10,
    setCurrentPage,
    totalItems = 0,
    itemsPerPageValue,
    onItemsPerPageChange,
    rowAnimation = "dr-row-cascade",
}) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const isAll = itemsPerPageValue === "all" || itemsPerPage === "all";
    const effectivePerPage = isAll ? Math.max(totalItems, 1) : (parseInt(itemsPerPage, 10) || 10);
    const totalPages = Math.ceil(totalItems / effectivePerPage);
    const indexOfFirstItem = (currentPage - 1) * effectivePerPage;
    const userRole = localStorage.getItem("user_role");
    const showActions = Boolean(onEdit || onDelete || extraActions);

    return (
        <div className="table-container">
            <div className="view-desktop">
                <table className="ui-table">
                    <thead>
                        <tr>
                         
                            {columns.map((col, index) => (
                                <th key={index} className={`text-table-head ${col.align || ""}`} style={{ width: col.width || "auto" }}>
                                    {col.header}
                                </th>
                            ))}
                            {showActions && (
                                <th className="text-table-head" style={{ width: extraActions ? "122px" : "86px", textAlign: "center" }}>
                                    {isBn ? "অ্যাকশন" : "Action"}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <TableLoader colSpan={columns.length + 1} />
                        ) : data.length > 0 ? (
                            data.map((row, rowIndex) => (
                                <tr
                                    key={row.id || rowIndex}
                                    className={rowAnimation}
                                    style={{ "--dr-i": Math.min(rowIndex, 11) }}
                                >
                                    {columns.map((col, colIndex) => (
                                        <td key={colIndex} className={`text-body ${col.align || ""}`}>
                                            {col.key === "sl" || col.header === "Sl" || col.header === "SL"
                                                ? <span className="neu-sl-badge">{indexOfFirstItem + rowIndex + 1}</span>
                                                : (col.render ? col.render(row, indexOfFirstItem + rowIndex) : row[col.key])
                                            }
                                        </td>
                                    ))}
                                    {showActions && (
                                        <td style={{ textAlign: "center" }}>
                                            <ActionButtons row={row} onEdit={onEdit} onDelete={onDelete} extraActions={extraActions} isBn={isBn} />
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <NoData colSpan={columns.length + 1} text={t("no_records", isBn ? "কোনো তথ্য পাওয়া যায়নি" : "No records found")} />
                        )}
                    </tbody>
                </table>
            </div>

            <div className="view-mobile">
                <div className="mobile-table-header">
                    <div className="sl-header-mini">#</div>
                    <div className="details-header-mini">{isBn ? "তথ্যের বিবরণ" : "Record Details"}</div>
                </div>

                {loading ? (
                    <div className="mobile-loader-mini"><ScaleLoader color="var(--primary)" height={20} /></div>
                ) : data.length > 0 ? (
                    data.map((row, rowIndex) => (
                        <div
                            key={row.id || rowIndex}
                            className={`mobile-row-card-mini ${rowAnimation}`}
                            style={{ "--dr-i": Math.min(rowIndex, 11) }}
                        >
                            <div className="mobile-sl-sidebar">
                                {indexOfFirstItem + rowIndex + 1}
                            </div>

                            <div className="mobile-data-stack">
                                {columns.filter(col => col.header !== "Sl" && col.header !== "SL").map((col, colIndex) => (
                                    <div key={colIndex} className="mobile-grid-row">
                                        <div className="mobile-label-mini">{col.header}</div>
                                        <div className="mobile-value-mini">
                                            {col.render ? col.render(row, indexOfFirstItem + rowIndex) : row[col.key]}
                                        </div>
                                    </div>
                                ))}
                                {showActions && (
                                    <div className="mobile-grid-row action-bg-mini">
                                        <div className="mobile-label-mini">{isBn ? "অ্যাকশন" : "Action"}</div>
                                        <div className="mobile-value-mini">
                                            <ActionButtons row={row} onEdit={onEdit} onDelete={onDelete} extraActions={extraActions} isMobile isBn={isBn} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="mobile-no-data-mini">{t("no_records", "No records found")}</div>
                )}
            </div>

            {(totalPages > 1 || onItemsPerPageChange) && (
                <div className="pagi-container-mini flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                        <p className="pagi-info">
                            {totalItems > 0
                                ? (isBn
                                    ? `${indexOfFirstItem + 1}-${Math.min(indexOfFirstItem + effectivePerPage, totalItems)} / মোট ${totalItems}`
                                    : `${indexOfFirstItem + 1}-${Math.min(indexOfFirstItem + effectivePerPage, totalItems)} of ${totalItems}`)
                                : (isBn ? "কোনো তথ্য নেই" : "0 records")}
                        </p>
                        {onItemsPerPageChange && (
                            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                                <span>{t("rows", "Rows")}:</span>
                                <select
                                    value={itemsPerPageValue ?? itemsPerPage}
                                    onChange={(e) => {
                                        const val = e.target.value === "all" ? "all" : parseInt(e.target.value, 10);
                                        onItemsPerPageChange(val);
                                        if (setCurrentPage) setCurrentPage(1);
                                    }}
                                    className="pagi-select"
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                    <option value="all">{t("all", "All")}</option>
                                </select>
                            </label>
                        )}
                    </div>
                    {totalPages > 1 && (
                        <div className="pagi-controls">
                            <button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} className="pagi-btn-sm" aria-label={isBn ? "আগের পৃষ্ঠা" : "Previous page"}>
                                <ChevronLeft size={15} />
                            </button>
                            <span className="pagi-page-pill">
                                {currentPage} / {totalPages}
                            </span>
                            <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} className="pagi-btn-sm" aria-label={isBn ? "পরের পৃষ্ঠা" : "Next page"}>
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    )}
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                    .table-container {
                        border: 1px solid var(--neu-bevel, var(--border));
                        border-radius: 18px;
                        overflow: hidden;
                        max-width: 100%;
                        width: 100%;
                        background: var(--neu-surface, var(--bg-card));
                        box-shadow: var(--neu-shadow-md, 6px 6px 14px rgba(163, 181, 196, 0.56), -6px -6px 14px rgba(255, 255, 255, 0.92));
                        animation: neuTableReveal var(--motion-data, 210ms) var(--motion-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
                    }
                    @keyframes neuTableReveal {
                        from { opacity: 0; transform: translateY(-6px); }
                        to { opacity: 1; transform: translateY(0); }
                    }
                    .table-container .view-desktop {
                        overflow-x: auto;
                        max-width: 100%;
                        padding: 2px 8px 6px;
                        background: transparent;
                        -webkit-overflow-scrolling: touch;
                        overscroll-behavior-x: contain;
                    }
                    .table-container .ui-table {
                        width: 100%;
                        border-collapse: separate;
                        border-spacing: 0 5px;
                        background: transparent;
                    }
                    .table-container .ui-table thead,
                    .table-container .ui-table thead tr {
                        background: transparent !important;
                        box-shadow: none !important;
                    }
                    .table-container .ui-table th {
                        padding: 7px 10px 4px;
                        font-size: 11px;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 0.05em;
                        color: var(--text-secondary);
                        background: transparent !important;
                        white-space: nowrap;
                        border: none;
                    }
                    .table-container .ui-table tbody tr {
                        background: var(--neu-surface, var(--bg-card));
                        border-radius: 12px;
                        box-shadow: var(--neu-shadow-xs, 2px 2px 6px rgba(163, 181, 196, 0.4), -2px -2px 6px rgba(255, 255, 255, 0.85));
                        transition: transform 0.16s ease, box-shadow 0.18s ease, background-color 0.16s ease;
                    }
                    .table-container .ui-table tbody tr:nth-child(even) {
                        background: color-mix(in srgb, var(--neu-surface-deep, var(--bg-subtle)) 20%, var(--neu-surface, var(--bg-card)));
                    }
                    .table-container .ui-table tbody tr.neu-state-row,
                    .table-container .ui-table tbody tr.neu-state-row:hover {
                        background: transparent;
                        box-shadow: none;
                        transform: none;
                    }
                    .table-container .ui-table tbody tr.neu-state-row td {
                        border: none;
                        box-shadow: none;
                    }
                    .table-container .ui-table td {
                        padding: 9px 10px;
                        font-size: clamp(12.5px, 0.74rem + 0.14vw, 13.75px);
                        color: var(--text-primary);
                        border-top: 1px solid var(--neu-bevel, rgba(255, 255, 255, 0.55));
                        border-bottom: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 16%, transparent);
                        font-variant-numeric: tabular-nums;
                        vertical-align: middle;
                        overflow-wrap: break-word;
                    }
                    .table-container .ui-table tbody td:first-child {
                        border-left: 1px solid var(--neu-bevel, rgba(255, 255, 255, 0.55));
                        border-radius: 12px 0 0 12px;
                    }
                    .table-container .ui-table tbody td:last-child {
                        border-right: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 16%, transparent);
                        border-radius: 0 12px 12px 0;
                    }
                    .table-container .ui-table tbody td:only-child {
                        border-radius: 12px;
                    }
                    .table-container .ui-table tbody tr:hover {
                        transform: translateY(-1px);
                        background: color-mix(in srgb, var(--primary) 4%, var(--neu-surface, var(--bg-hover)));
                        box-shadow: var(--neu-shadow-sm, 4px 4px 10px rgba(163, 181, 196, 0.48), -3px -3px 8px rgba(255, 255, 255, 0.9));
                    }
                    .neu-sl-badge {
                        min-width: 28px;
                        height: 28px;
                        padding: 0 7px;
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 9px;
                        font-size: 12px;
                        font-weight: 700;
                        color: var(--primary);
                        background: color-mix(in srgb, var(--primary) 8%, var(--neu-surface, var(--bg-card)));
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 4px rgba(158, 177, 193, 0.4), inset -2px -2px 4px rgba(255, 255, 255, 0.8));
                        font-variant-numeric: tabular-nums;
                    }
                    .view-mobile { display: none; padding: 8px; }
                    @media (max-width: 768px) {
                        .view-desktop { display: none; }
                        .view-mobile { display: block; }
                    }
                    .mobile-table-header {
                        display: flex;
                        background: var(--neu-surface-deep, var(--bg-subtle));
                        color: var(--text-secondary);
                        font-size: 11px;
                        font-weight: 700;
                        border-radius: 12px;
                        margin-bottom: 8px;
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 5px rgba(158, 177, 193, 0.45), inset -2px -2px 5px rgba(255, 255, 255, 0.8));
                    }
                    .sl-header-mini { width: 34px; padding: 7px 4px; text-align: center; border-right: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 25%, transparent); }
                    .details-header-mini { flex: 1; padding: 7px 10px; }
                    .mobile-row-card-mini {
                        display: flex;
                        border-radius: 14px;
                        overflow: hidden;
                        margin-bottom: 10px;
                        background: var(--neu-surface, var(--bg-card));
                        border: 1px solid var(--neu-bevel, var(--border));
                        box-shadow: var(--neu-shadow-xs, 3px 3px 7px rgba(163, 181, 196, 0.5), -3px -3px 7px rgba(255, 255, 255, 0.88));
                    }
                    .mobile-row-card-mini:last-child { margin-bottom: 0; }
                    .mobile-sl-sidebar {
                        width: 34px;
                        flex-shrink: 0;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        background: linear-gradient(180deg, color-mix(in srgb, var(--primary) 16%, var(--neu-surface, var(--accent-soft))), color-mix(in srgb, var(--primary) 8%, var(--neu-surface, var(--accent-soft))));
                        font-size: 11px;
                        font-weight: 700;
                        color: var(--primary);
                        border-right: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 22%, transparent);
                        font-variant-numeric: tabular-nums;
                    }
                    .mobile-data-stack { flex: 1; min-width: 0; }
                    .mobile-grid-row {
                        display: grid;
                        grid-template-columns: minmax(78px, 36%) minmax(0, 1fr);
                        border-bottom: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 18%, transparent);
                        font-size: 11.5px;
                    }
                    .mobile-grid-row:last-child { border-bottom: none; }
                    .mobile-label-mini {
                        background: color-mix(in srgb, var(--neu-surface-deep, var(--bg-subtle)) 72%, transparent);
                        padding: 6px 8px;
                        color: var(--text-secondary);
                        font-weight: 600;
                        font-size: 10.5px;
                        border-right: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 18%, transparent);
                        word-break: break-word;
                        display: flex;
                        align-items: center;
                    }
                    .mobile-value-mini {
                        padding: 6px 8px;
                        color: var(--text-primary);
                        font-size: 11.5px;
                        min-width: 0;
                        overflow-wrap: anywhere;
                        word-break: break-word;
                        font-variant-numeric: tabular-nums;
                        display: flex;
                        align-items: center;
                    }
                    .action-bg-mini { background: color-mix(in srgb, var(--neu-surface-deep, var(--bg-subtle)) 55%, transparent); }
                    .action-group { display: flex; gap: 6px; justify-content: center; }
                    .btn-tiny {
                        padding: 4px;
                        border-radius: 9px;
                        border: 1px solid var(--neu-bevel, transparent);
                        background: var(--neu-surface, var(--bg-card));
                        box-shadow: var(--neu-shadow-xs, 2.5px 2.5px 5px rgba(163, 181, 196, 0.5), -2px -2px 5px rgba(255, 255, 255, 0.85));
                        cursor: pointer;
                        display: inline-flex;
                        align-items: center;
                        width: 30px;
                        height: 30px;
                        justify-content: center;
                        transition: transform 0.15s ease, box-shadow 0.18s ease, color 0.15s ease, background-color 0.15s ease;
                    }
                    .btn-tiny:hover { transform: translateY(-1px); }
                    .btn-tiny:active {
                        transform: translateY(0) scale(0.95);
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 4px rgba(158, 177, 193, 0.5), inset -2px -2px 4px rgba(255, 255, 255, 0.82));
                    }
                    .pagi-container-mini {
                        padding: 10px 14px;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        background: var(--neu-surface-deep, var(--bg-subtle));
                        border-top: 1px solid color-mix(in srgb, var(--neu-dark, #94a3b8) 22%, transparent);
                        box-shadow: inset 0 2px 5px -3px var(--neu-inset-dark, rgba(0,0,0,0.16));
                    }
                    .pagi-info {
                        font-size: 12px;
                        font-weight: 600;
                        color: var(--text-secondary);
                        margin: 0;
                        padding: 4px 10px;
                        border-radius: 9999px;
                        background: var(--neu-surface, var(--bg-card));
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 4px rgba(158, 177, 193, 0.42), inset -2px -2px 4px rgba(255, 255, 255, 0.82));
                        font-variant-numeric: tabular-nums;
                    }
                    .pagi-select {
                        border: 1px solid var(--neu-bevel, var(--border));
                        border-radius: 9px;
                        padding: 3px 8px;
                        font-size: 12px;
                        font-weight: 600;
                        background: var(--neu-surface, var(--bg-card));
                        color: var(--text-primary);
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 4px rgba(158, 177, 193, 0.42), inset -2px -2px 4px rgba(255, 255, 255, 0.82));
                        outline: none;
                        cursor: pointer;
                    }
                    .pagi-controls { display: flex; align-items: center; gap: 7px; }
                    .pagi-page-pill {
                        min-width: 44px;
                        height: 30px;
                        padding: 0 10px;
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 9px;
                        font-size: 12px;
                        font-weight: 700;
                        color: var(--text-primary);
                        background: var(--neu-surface, var(--bg-card));
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 4px rgba(158, 177, 193, 0.42), inset -2px -2px 4px rgba(255, 255, 255, 0.82));
                        font-variant-numeric: tabular-nums;
                    }
                    .neu-empty-state {
                        display: inline-flex;
                        flex-direction: column;
                        align-items: center;
                        gap: 8px;
                    }
                    .neu-empty-icon {
                        width: 44px;
                        height: 44px;
                        border-radius: 14px;
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        color: var(--text-muted);
                        background: var(--neu-surface, var(--bg-card));
                        box-shadow: var(--neu-inset-sm, inset 2.5px 2.5px 5px rgba(158, 177, 193, 0.45), inset -2.5px -2.5px 5px rgba(255, 255, 255, 0.85));
                    }
                    .neu-empty-text {
                        font-size: 13px;
                        font-weight: 500;
                        color: var(--text-muted);
                    }
                    .pagi-btn-sm {
                        width: 30px;
                        height: 30px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        border-radius: 9px;
                        border: 1px solid var(--neu-bevel, var(--border));
                        background: var(--neu-surface, var(--bg-card));
                        color: var(--primary);
                        box-shadow: var(--neu-shadow-xs, 2.5px 2.5px 6px rgba(163, 181, 196, 0.52), -2.5px -2.5px 6px rgba(255, 255, 255, 0.88));
                        cursor: pointer;
                        transition: transform 0.15s ease, box-shadow 0.18s ease;
                    }
                    .pagi-btn-sm:hover:not(:disabled) {
                        transform: translateY(-1px);
                        box-shadow: var(--neu-shadow-sm, 4px 4px 9px rgba(163, 181, 196, 0.56), -3.5px -3.5px 8px rgba(255, 255, 255, 0.92));
                    }
                    .pagi-btn-sm:active:not(:disabled) {
                        transform: translateY(0) scale(0.95);
                        box-shadow: var(--neu-inset-sm, inset 2px 2px 5px rgba(158, 177, 193, 0.5), inset -2px -2px 5px rgba(255, 255, 255, 0.84));
                    }
                    .pagi-btn-sm:disabled { opacity: 0.38; cursor: not-allowed; box-shadow: none; }
                    .mobile-loader-mini, .mobile-no-data-mini { padding: 26px; text-align: center; font-size: 13px; color: var(--text-muted); }
                    .view-mobile .mobile-label-mini svg,
                    .view-mobile .mobile-value-mini svg { display: none; }
                    @media (max-width: 640px) {
                        .btn-tiny { width: 34px; height: 34px; }
                        .pagi-btn-sm { width: 36px; height: 36px; }
                        .pagi-container-mini { padding: 10px 10px; gap: 8px; }
                        .mobile-value-mini { flex-wrap: wrap; gap: 4px; }
                        .action-group { flex-wrap: wrap; }
                    }
                    @media (max-width: 360px) {
                        .view-mobile { padding: 6px; }
                        .mobile-sl-sidebar, .sl-header-mini { width: 28px; }
                        .mobile-grid-row { grid-template-columns: minmax(70px, 37%) minmax(0, 1fr); }
                        .mobile-label-mini, .mobile-value-mini { padding: 5px 6px; font-size: 11px; }
                    }
                    @media print {
                        .table-container, .mobile-row-card-mini, .btn-tiny, .pagi-btn-sm { box-shadow: none !important; border: 1px solid #cbd5e1 !important; border-radius: 4px !important; }
                    }
                    @media (prefers-reduced-motion: reduce) {
                        .table-container { animation: none !important; }
                        .btn-tiny, .pagi-btn-sm { transition: none !important; }
                    }
                `}} />
        </div>
    );
};

const ActionButtons = ({ row, onEdit, onDelete, extraActions, isMobile, isBn }) => (
    <div className="action-group" style={{ justifyContent: isMobile ? "flex-start" : "center" }}>
        {extraActions && extraActions(row, isMobile)}
        {onEdit && (
            <button onClick={() => onEdit(row)} className="btn btn-edit btn-tiny" title={isBn ? "সম্পাদনা" : "Edit"}>
                <EditIcon size={isMobile ? 14 : 15} />
            </button>
        )}
        {onDelete && (
            <button onClick={() => onDelete(row.id)} className="btn btn-delete btn-tiny" title={isBn ? "মুছুন" : "Delete"}>
                <Trash size={isMobile ? 14 : 15} />
            </button>
        )}
    </div>
);

const TableLoader = ({ colSpan }) => (
    <tr className="neu-state-row">
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "30px" }}>
            <ScaleLoader color="var(--primary)" height={25} />
        </td>
    </tr>
);

const NoData = ({ colSpan, text }) => (
    <tr className="neu-state-row">
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "36px 20px" }}>
            <div className="neu-empty-state">
                <span className="neu-empty-icon">
                    <Inbox size={20} />
                </span>
                <span className="neu-empty-text">{text}</span>
            </div>
        </td>
    </tr>
);

export default Table;