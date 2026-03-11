import React from 'react'
import { Package, ArrowRight, Tag } from 'lucide-react'
export default function PurchaseReturn() {
    return (
        <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* STOCK REPORT */}
                <div className="p-6 ui-card flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#567C8D] pl-3">
                            <Package className="text-[#567C8D]" size={20} />
                            <h2 className='text-lg font-bold text-[#2F4156]'>Product Return from Stock</h2>
                        </div>

                    </div>
                    <button

                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        VIEW STOCK REPORT <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                {/* PRICE REPORT */}
                <div className="p-6 ui-card flex flex-col justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                            <Tag className="text-[#7A9FB0]" size={20} />
                            <h2 className='text-lg font-bold text-[#2F4156]'>Product Return From Invoice</h2>
                        </div>
                    </div>
                    <button

                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        VIEW PRICE REPORT <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>
            </div>
        </div>
    )
}
