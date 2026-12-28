import React from "react";
import { Trash, ChevronLeft, ChevronRight, EditIcon } from "lucide-react";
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
}) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const isAll = itemsPerPageValue === "all" || itemsPerPage === "all";
    const effectivePerPage = isAll ? Math.max(totalItems, 1) : (parseInt(itemsPerPage, 10) || 10);
    const totalPages = Math.ceil(totalItems / effectivePerPage);
    const indexOfFirstItem = (currentPage - 1) * effectivePerPage;
    const userRole = localStorage.getItem("user_role");
    const showActions = userRole !== "manager" && (onEdit || onDelete || extraActions);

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
                                <tr key={row.id || rowIndex}>
                                    {columns.map((col, colIndex) => (
                                        <td key={colIndex} className={`text-body ${col.align || ""}`}>
                                            {col.key === "sl" || col.header === "Sl" || col.header === "SL"
                                                ? indexOfFirstItem + rowIndex + 1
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
                        <div key={row.id || rowIndex} className="mobile-row-card-mini">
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
                                    className="border border-[var(--border)] rounded px-1.5 py-0.5 text-xs bg-[var(--bg-card)] text-[var(--text-primary)] focus:outline-none"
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
                            <button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} className="pagi-btn-sm">
                                <ChevronLeft size={14} />
                            </button>
                            <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} className="pagi-btn-sm">
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    )}
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                    .table-container { border: 1px solid var(--border); border-radius: 6px; overflow: hidden; background: var(--bg-card); box-shadow: none; animation: slideDown 0.4s ease-out forwards; }
@keyframes slideDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
                    .ui-table { width: 100%; border-collapse: collapse; }
                    .ui-table thead tr { background: var(--bg-subtle); border-bottom: 1px solid var(--border); }
                    .ui-table th { padding: 9px 12px; font-size: 12px; font-weight: 600; letter-spacing: 0.01em; color: var(--text-secondary); white-space: nowrap; }
                    .ui-table td { padding: 9px 12px; font-size: 13px; color: var(--text-primary); border-bottom: 1px solid var(--border-subtle); font-variant-numeric: tabular-nums; vertical-align: middle; }
                    .ui-table tbody tr:last-child td { border-bottom: none; }
                    .ui-table tbody tr { transition: background-color 0.12s ease; }
                    .ui-table tbody tr:hover { background: var(--bg-hover); }
                    .view-mobile { display: none; }
                    @media (max-width: 768px) {
                        .view-desktop { display: none; }
                        .view-mobile { display: block; }
                    }
                    .mobile-table-header { display: flex; background: var(--bg-subtle); color: var(--text-secondary); font-size: 11px; font-weight: 600; border-bottom: 1px solid var(--border); }
                    .sl-header-mini { width: 32px; padding: 6px 4px; text-align: center; border-right: 1px solid var(--border); }
                    .details-header-mini { flex: 1; padding: 6px 8px; }
                    .mobile-row-card-mini { display: flex; border-bottom: 1px solid var(--border); background: var(--bg-card); }
                    .mobile-row-card-mini:last-child { border-bottom: none; }
                    .mobile-sl-sidebar { width: 32px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: var(--accent-soft); font-size: 11px; font-weight: 600; color: var(--primary); border-right: 1px solid var(--border); font-variant-numeric: tabular-nums; }
                    .mobile-data-stack { flex: 1; min-width: 0; }
                    .mobile-grid-row { display: grid; grid-template-columns: 92px minmax(0, 1fr); border-bottom: 1px solid var(--border-subtle); font-size: 11.5px; }
                    .mobile-grid-row:last-child { border-bottom: none; }
                    .mobile-label-mini { background: var(--bg-subtle); padding: 5px 7px; color: var(--text-secondary); font-weight: 500; font-size: 10.5px; border-right: 1px solid var(--border-subtle); word-break: break-word; display: flex; align-items: center; }
                    .mobile-value-mini { padding: 5px 7px; color: var(--text-primary); font-size: 11.5px; min-width: 0; overflow-wrap: anywhere; word-break: break-word; font-variant-numeric: tabular-nums; display: flex; align-items: center; }
                    .action-bg-mini { background: var(--bg-subtle); }
                    .action-group { display: flex; gap: 5px; justify-content: center; }
                    .btn-tiny { padding: 4px; border-radius: 4px; border: 1px solid transparent; cursor: pointer; display: inline-flex; align-items: center; width: 28px; height: 28px; justify-content: center; transition: all 0.15s ease; }
                    .pagi-container-mini { padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; background: var(--bg-subtle); border-top: 1px solid var(--border); }
                    .pagi-info { font-size: 12px; color: var(--text-secondary); margin: 0; font-variant-numeric: tabular-nums; }
                    .pagi-controls { display: flex; gap: 5px; }
                    .pagi-btn-sm { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 4px; border: 1px solid var(--border); background: var(--bg-card); color: var(--primary); cursor: pointer; transition: all 0.15s ease; }
                    .pagi-btn-sm:hover:not(:disabled) { background: var(--bg-hover); border-color: var(--primary); }
                    .pagi-btn-sm:disabled { opacity: 0.35; cursor: not-allowed; }
                    .mobile-loader-mini, .mobile-no-data-mini { padding: 24px; text-align: center; font-size: 13px; color: var(--text-muted); }
                    .view-mobile .mobile-label-mini svg,
                    .view-mobile .mobile-value-mini svg { display: none; }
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
    <tr>
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "30px" }}>
            <ScaleLoader color="var(--primary)" height={25} />
        </td>
    </tr>
);

const NoData = ({ colSpan, text }) => (
    <tr>
        <td colSpan={colSpan} style={{ textAlign: "center", padding: "28px", color: "var(--text-muted)", fontSize: "13px" }}>
            {text}
        </td>
    </tr>
);

export default Table;