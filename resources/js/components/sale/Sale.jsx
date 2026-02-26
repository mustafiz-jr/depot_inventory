import React, { useState } from 'react';

const Sale = () => {
    const [isOpen, setIsOpen] = useState(true);

    const toggleSidebar = () => {
        setIsOpen(!isOpen);
    };

    return (
        <div className="flex h-screen bg-gray-100 overflow-hidden font-sans">

            {/* Sidebar Section */}
            <aside
                className={`bg-slate-900 text-white transition-all duration-300 ease-in-out 
        ${isOpen ? 'w-64' : 'w-0 -translate-x-full lg:w-20 lg:translate-x-0'}`}
            >
                <div className="p-4 flex flex-col h-full">
                    <div className="flex items-center justify-between mb-8">
                        {isOpen && <h2 className="text-xl font-bold">Sale Panel</h2>}
                        {/* Mobile close button */}
                        <button onClick={toggleSidebar} className="lg:hidden">✕</button>
                    </div>

                    <nav className="flex-1 space-y-2">
                        <a href="#" className="flex items-center p-2 hover:bg-slate-700 rounded transition">
                            <span className="ml-2">{isOpen ? 'Orders' : '📦'}</span>
                        </a>
                        <a href="#" className="flex items-center p-2 hover:bg-slate-700 rounded transition">
                            <span className="ml-2">{isOpen ? 'Inventory' : '📊'}</span>
                        </a>
                        <a href="#" className="flex items-center p-2 hover:bg-slate-700 rounded transition">
                            <span className="ml-2">{isOpen ? 'Customers' : '👥'}</span>
                        </a>
                    </nav>
                </div>
            </aside>

            {/* Main Content Section */}
            <div className="flex-1 flex flex-col overflow-hidden">

                {/* Header/Navbar */}
                <header className="bg-white shadow-sm h-16 flex items-center px-6">
                    <button
                        onClick={toggleSidebar}
                        className="p-2 rounded-md hover:bg-gray-200 transition"
                    >
                        {/* Hamburger Icon */}
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                    <h1 className="ml-4 text-lg font-medium">Sales Dashboard</h1>
                </header>

                {/* Dynamic Content Area */}
                <main className="p-6 overflow-y-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="p-4 bg-white rounded shadow">Total Sales: $5000</div>
                        <div className="p-4 bg-white rounded shadow">Today's Deals: 12</div>
                        <div className="p-4 bg-white rounded shadow">New Leads: 5</div>
                    </div>

                    <div className="mt-8 bg-white p-6 rounded shadow-sm h-[80vh]">
                        <p className="text-gray-500">Apnar baki content eikhane thakbe...</p>
                    </div>
                </main>

            </div>
        </div>
    );
};

export default Sale;