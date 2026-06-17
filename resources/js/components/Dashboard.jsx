import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, Layers, Package
} from 'lucide-react';
import Table from './table/Table';

const Dashboard = () => {
    const [stats, setStats] = useState({
        today_income: 0, this_month_income: 0, this_year_income: 0,
        today_expense: 0, this_month_expense: 0, this_year_expense: 0,
        total_stock_value: 0,
    });
    const [chartData, setChartData] = useState([]);
    const [todayIncomeEntries, setTodayIncomeEntries] = useState([]);
    const [todayExpenseEntries, setTodayExpenseEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const intervalRef = useRef(null);

    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    const dateInputRef = useRef(null);

    const fetchAllData = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);
        try {
            const res = await axios.get('/api/dashboard');
            const {
                stats: newStats,
                chartData: newChart,
                todayIncomeEntries: incomeEntries,
                todayExpenseEntries: expenseEntries
            } = res.data;
            setStats(newStats);
            setChartData(newChart);
            setTodayIncomeEntries(incomeEntries);
            setTodayExpenseEntries(expenseEntries);
        } catch (err) {
            console.error('Dashboard fetch error:', err);
        } finally {
            if (showLoader) setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllData(true);
        intervalRef.current = setInterval(() => fetchAllData(false), 60000);
        return () => clearInterval(intervalRef.current);
    }, [fetchAllData]);

    const formatCurrency = (amount) => Number(amount).toLocaleString('en-IN');

    const formatDisplayDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleDateChange = (e) => {
        setSelectedDate(e.target.value);
        console.log('Selected date:', e.target.value);
    };

    const openCalendar = () => {
        if (dateInputRef.current) {
            dateInputRef.current.showPicker();
        }
    };

    const statsWidgets = [
        { title: "Today's Income", amount: stats.today_income, delta: "Today", icon: DollarSign },
        { title: "This Month Income", amount: stats.this_month_income, delta: "Current month", icon: Calendar },
        { title: "This Year Income", amount: stats.this_year_income, delta: "Year to date", icon: Activity },
        { title: "Today's Expense", amount: stats.today_expense, delta: "Today", icon: TrendingDown },
        { title: "This Month Expense", amount: stats.this_month_expense, delta: "Current month", icon: Calendar },
        { title: "This Year Expense", amount: stats.this_year_expense, delta: "Year to date", icon: Activity },
    ];

    return (
        <div className="dashboard-container">
            <nav className="page-header p-4">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Layers size={22} color="var(--primary)" />
                    <div>
                        <h1 className="text-title">Business Dashboard</h1>
                    </div>
                </div>

                <div style={{ textAlign: "right" }}>
                    <button
                        onClick={openCalendar}
                        style={{
                            background: "var(--card-bg)",
                            border: "1px solid var(--border-color)",
                            borderRadius: "8px",
                            padding: "8px 16px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            fontFamily: "inherit"
                        }}
                    >
                        <Calendar size={18} color="var(--primary)" />
                        <span style={{ fontWeight: 500 }}>{formatDisplayDate(selectedDate)}</span>
                    </button>
                    <input
                        ref={dateInputRef}
                        type="date"
                        value={selectedDate}
                        onChange={handleDateChange}
                        style={{ display: 'none' }}
                        readOnly
                    />
                </div>
            </nav>

            <main style={{ padding: "1.5rem" }}>


                <section className="dashboard-grid" style={{ marginBottom: "1rem" }}>
                    {statsWidgets.map((stat, i) => {

                        const isExpense = stat.title.toLowerCase().includes("expense");
                        const borderStyle = isExpense
                            ? { borderBottom: "4px solid var(--primary-light)" }
                            : { borderTop: "4px solid var(--primary)" };
                        return (
                            <div key={i} className="widget-card" style={borderStyle}>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <stat.icon size={20} color="var(--primary)" />
                                    <span className="text-small">Live</span>
                                </div>
                                <p className="text-subtitle" style={{ marginTop: "10px" }}>{stat.title}</p>
                                <h2 className="text-metric">{formatCurrency(stat.amount)}</h2>
                                <p className="text-muted">{stat.delta}</p>
                            </div>
                        );
                    })}
                </section>

                {/* Stock Value Card */}
                <section style={{ marginBottom: "2rem" }}>
                    <div className="widget-card" style={{ borderLeft: "4px solid var(--primary)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <Package size={28} color="var(--primary)" />
                                <div>
                                    <p className="text-subtitle" style={{ margin: 0 }}>Present Stock Price Value</p>
                                    <h2 className="text-metric" style={{ margin: "4px 0 0" }}>{formatCurrency(stats.total_stock_value)}</h2>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Chart Section */}
                <section className="chart-card" style={{ marginBottom: "2rem" }}>
                    <h3 className="text-heading">Last 7 Days – <span className='border-b-4 border-[var(--primary-light)]'>Income</span> vs <span className='border-b-4 border-[var(--primary-dark)]'>Expense</span></h3>
                    <p className="text-muted" style={{ marginBottom: "1.5rem" }}>Daily totals </p>
                    <div className="chart-wrapper" style={{ width: '100%', height: 400 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} angle={-15} textAnchor="end" height={60} />
                                <YAxis />
                                <Tooltip formatter={(value) => formatCurrency(value)} />
                                <Bar dataKey="income" fill="var(--primary-light)" name="Income" />
                                <Bar dataKey="expense" fill="var(--primary-dark)" name="Expense" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </section>

                {/* Today's Tables - make overflow scrollable */}
                <section className="tables-section" style={{ display: "grid", gap: "1.5rem" }}>
                    <div className="">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "2px" }}>Today's Income Entries</h4>
                        <div className="table-responsive">
                            <Table
                                columns={[
                                    { header: "Type", key: "type" },
                                    { header: "Reference / Details", key: "reference" },
                                    { header: "Amount", key: "amount", align: "right", render: (row) => formatCurrency(row.amount) }
                                ]}
                                data={todayIncomeEntries}
                                totalItems={todayIncomeEntries.length}
                                itemsPerPage={5}
                                currentPage={1}
                                setCurrentPage={() => { }}
                            />
                        </div>
                        {todayIncomeEntries.length === 0 && <p className="text-muted">No income recorded today.</p>}
                    </div>

                    <div className="">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "2px" }}>Today's Expense Entries</h4>
                        <div className="table-responsive">
                            <Table
                                columns={[
                                    { header: "Type", key: "type" },
                                    { header: "Reference / Details", key: "reference" },
                                    { header: "Amount", key: "amount", align: "right", render: (row) => formatCurrency(row.amount) }
                                ]}
                                data={todayExpenseEntries}
                                totalItems={todayExpenseEntries.length}
                                itemsPerPage={5}
                                currentPage={1}
                                setCurrentPage={() => { }}
                            />
                        </div>
                        {todayExpenseEntries.length === 0 && <p className="text-muted">No expense recorded today.</p>}
                    </div>
                </section>
            </main>

            {/* Responsive CSS */}
            <style>{`
                /* Dashboard Grid - Responsive columns */
                .dashboard-grid {
                    display: grid;
                    gap: 1rem;
                    grid-template-columns: repeat(1, 1fr);
                }

                /* Tablet (min-width: 640px) */
                @media (min-width: 640px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(2, 1fr);
                    }
                }

                /* Desktop (min-width: 1024px) */
                @media (min-width: 1024px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(3, 1fr);
                    }
                }

                /* Chart wrapper responsiveness */
                .chart-wrapper {
                    height: 350px;
                }
                @media (max-width: 640px) {
                    .chart-wrapper {
                        height: 250px;
                    }
                }

                /* Tables responsive - horizontal scroll on small screens */
                .table-responsive {
                    overflow-x: auto;
                    -webkit-overflow-scrolling: touch;
                }

                /* Tables section layout */
                .tables-section {
                    display: grid;
                    gap: 1.5rem;
                    grid-template-columns: 1fr;
                }
                @media (min-width: 768px) {
                    .tables-section {
                        grid-template-columns: repeat(2, 1fr);
                    }
                }

                /* Page header adjustments for small screens */
                .page-header {
                    display: flex;
                    flex-direction: column;
                    gap: 1rem;
                }
                @media (min-width: 768px) {
                    .page-header {
                        flex-direction: row;
                        justify-content: space-between;
                        align-items: center;
                    }
                }

                /* Reduce main padding on mobile */
                @media (max-width: 640px) {
                    main {
                        padding: 1rem !important;
                    }
                    .widget-card {
                        padding: 0.875rem;
                    }
                }
            `}</style>
        </div>
    );
};

export default Dashboard;