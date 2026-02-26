import React from "react";
import Input from "../form/Input";
const SalesPurchaseReport = () => {
    return (
        <div className="p-4">
            <h1 className="text-2xl font-bold text-[#07508f]">Sales & Purchase Reports</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 p-4">

                <div>
                    <h2 className="font-semibold">Enter Here Invoice Number to search Invoice</h2>
                    <div className="flex p-4 rounded">
                        <Input type="text" placeholder="Sales Invoice" />
                        <button className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm">Search</button>
                    </div>
                    <div className="flex p-4 rounded">
                        <Input type="text" placeholder="Purchase Invoice" />
                        <button className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm">Search</button>
                    </div>
                </div>

            </div>
        </div>
    );
}


export default SalesPurchaseReport;