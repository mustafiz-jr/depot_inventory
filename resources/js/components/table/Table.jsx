import React from 'react';
import { Trash, ChevronLeft, ChevronRight, EditIcon } from 'lucide-react';

import { ScaleLoader } from 'react-spinners';

const Table = ({
    columns = [],
    data = [],
    loading = false,
    onEdit,
    onDelete,
    currentPage = 1,
    itemsPerPage = 10,
    setCurrentPage,
    totalItems = 0,
}) => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const userRole = localStorage.getItem('user_role');

    return (
        <div className="bg-white rounded-sm overflow-hidden flex flex-col h-ful">
            <div className="overflow-x-auto flex-1 relative">
                <table className="w-full text-left border-collapse table-fixed">
                    <thead className="sticky top-0 z-10">
                        <tr className="bg-[#e9f0f7] border-b border-slate-300">
                            {columns.map((col, index) => (
                                <th
                                    key={index}
                                    className={`p-3 text-sm text-slate-800 ${col.className || ''} ${col.align || ''}`}
                                    style={{ width: col.width || 'auto' }}
                                >
                                    {col.header}
                                </th>
                            ))}
                            {userRole !== 'manager' && (onEdit || onDelete) && (
                                <th className="p-3 font-bold text-slate-800 text-sm text-center w-[8%]">Actions</th>
                            )}
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {loading ? (
                            <tr>
                                <td colSpan={columns.length + 1} className="py-24">
                                    <div className="flex flex-col items-center justify-center gap-3">
                                        <ScaleLoader
                                            color="#07508f"
                                            height={35}
                                            width={4}
                                            radius={2}
                                            margin={2}
                                        />
                                        <span className="text-md font-black text-slate-400 tracking-[0.2em] ">
                                            Loading Records
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        ) : data.length > 0 ? (
                            data.map((row, rowIndex) => (
                                <tr key={row.id || rowIndex} className="hover:bg-slate-100 hover:cursor-pointer transition-colors">
                                    {columns.map((col, colIndex) => (
                                        <td key={colIndex} className={`py-1 text-xs ${col.cellClassName || ''} ${col.align || ''}`}>
                                            {col.render ? col.render(row, indexOfFirstItem + rowIndex) : row[col.key]}
                                        </td>
                                    ))}

                                    {userRole !== 'manager' && (onEdit || onDelete) && (
                                        <td className="p-1">
                                            <div className="flex justify-center items-center gap-4">
                                                {onEdit && (
                                                    <button
                                                        onClick={() => onEdit(row)}
                                                        className="text-blue-500 hover:scale-[1.15] transition-all"
                                                        title="Edit"
                                                    >
                                                        <EditIcon size={18} />
                                                    </button>
                                                )}
                                                {onDelete && (
                                                    <button
                                                        onClick={() => onDelete(row.id)}
                                                        className="text-red-500 hover:scale-[1.15] transition-all"
                                                        title="Delete"
                                                    >
                                                        <Trash size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={columns.length + 1} className="text-center py-20 font-bold text-slate-400 italic text-sm">
                                    No records found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination remains the same as your code */}
            <div className="bg-transparent p-2 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-2">
                <div className="text-xs font-bold text-slate-500 tracking-wider">
                    Showing {totalItems > 0 ? indexOfFirstItem + 1 : 0} to {Math.min(indexOfLastItem, totalItems)} of {totalItems} records
                </div>

                {totalPages > 1 && (
                    <div className="flex items-center gap-1">
                        <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(currentPage - 1)}
                            className="p-1 border border-slate-300 rounded-sm bg-white text-slate-600 disabled:opacity-30 hover:bg-slate-100 transition-colors"
                        >
                            <ChevronLeft size={14} />
                        </button>

                        {[...Array(totalPages)].map((_, i) => (
                            <button
                                key={i}
                                onClick={() => setCurrentPage(i + 1)}
                                className={`px-2 text-sm font-bold border rounded-sm transition-all ${currentPage === i + 1
                                    ? 'bg-[#07508f] text-white border-[#07508f]'
                                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                    }`}
                            >
                                {i + 1}
                            </button>
                        ))}

                        <button
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(currentPage + 1)}
                            className="p-1 border border-slate-300 rounded-sm bg-white text-slate-600 disabled:opacity-30 hover:bg-slate-100 transition-colors"
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Table;