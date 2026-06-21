import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, Layers, Package, Bell, X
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
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showNotifications, setShowNotifications] = useState(false);
    const intervalRef = useRef(null);
    const notificationRef = useRef(null); 

    const [incomePage, setIncomePage] = useState(1);
    const [expensePage, setExpensePage] = useState(1);

    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    const dateInputRef = useRef(null);

    const fetchAllData = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);
        try {
            const res = await axios.get(`/api/dashboard?date=${selectedDate}`);
            const {
                stats: newStats,
                chartData: newChart,
                todayIncomeEntries: incomeEntries,
                todayExpenseEntries: expenseEntries,
                notifications: newNotifications
            } = res.data;
            setStats(newStats);
            setChartData(newChart);
            setTodayIncomeEntries(incomeEntries);
            setTodayExpenseEntries(expenseEntries);
            setNotifications(newNotifications || []);

            setIncomePage(1);
            setExpensePage(1);
        } catch (err) {
            console.error('Dashboard fetch error:', err);
        } finally {
            if (showLoader) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        fetchAllData(true);
        intervalRef.current = setInterval(() => fetchAllData(false), 60000);
        return () => clearInterval(intervalRef.current);
    }, [fetchAllData]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };

        if (showNotifications) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showNotifications]);

    const formatCurrency = (amount) => Number(amount).toLocaleString('en-IN');

    const formatDisplayDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleDateChange = (e) => {
        setSelectedDate(e.target.value);
    };

    const openCalendar = () => {
        if (dateInputRef.current) {
            dateInputRef.current.showPicker();
        }
    };

    // ---- Notification handlers ----
    const dismissNotification = async (notificationId) => {
        try {
            await axios.post('/api/notifications/mark-read', { notification_id: notificationId });
            setNotifications(prev => prev.filter(n => n.id !== notificationId));
        } catch (err) {
            console.error('Failed to dismiss notification', err);
        }
    };

    const toggleNotifications = () => setShowNotifications(prev => !prev);

    const unreadCount = notifications.length;

    // ---- Stats widgets ----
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

                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                    {/* Notification Bell - Updated Design */}
                    <div style={{ position: "relative" }} ref={notificationRef}>
                        <button
                            onClick={toggleNotifications}
                            style={{
                                background: "#fff",
                                borderRadius: "8px",
                                padding: "8px 12px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                position: "relative",
                                color: "#2f4156"
                            }}
                        >
                            <Bell size={20} color="#567c8d" />
                            {unreadCount > 0 && (
                                <span style={{
                                    position: "absolute",
                                    top: "-6px",
                                    right: "-6px",
                                    background: "#ef4444",
                                    color: "white",
                                    borderRadius: "50%",
                                    padding: "2px 6px",
                                    fontSize: "10px",
                                    fontWeight: "bold"
                                }}>
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                        {/* Dropdown - New Design */}
                        {showNotifications && (
                            <div style={{
                                position: "absolute",
                                right: 0,
                                top: "calc(100% + 8px)",
                                width: "380px",
                                maxHeight: "420px",
                                overflowY: "auto",
                                background: "#ffffff",
                                border: "1px solid #567c8d",
                                borderRadius: "8px",
                                boxShadow: "0 4px 12px rgba(47, 65, 86, 0.2)",
                                zIndex: 1000,
                                padding: "0.5rem"
                            }}>
                                {notifications.length === 0 ? (
                                    <div style={{ padding: "1rem", textAlign: "center", color: "#2f4156" }}>
                                        No new notifications
                                    </div>
                                ) : (
                                    notifications.map((notif) => {
                                        // Set border-left color based on type
                                        let borderColor = '#567c8d'; // default info
                                        if (notif.type === 'danger') borderColor = '#ef4444';
                                        else if (notif.type === 'warning') borderColor = '#f59e0b';
                                        else if (notif.type === 'success') borderColor = '#2f4156';

                                        return (
                                            <div key={notif.id} style={{
                                                display: "flex",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                padding: "0.75rem",
                                                borderBottom: "1px solid #e2e8f0",
                                                borderLeft: `4px solid ${borderColor}`,
                                                backgroundColor: "#ffffff",
                                                borderRadius: "4px",
                                                marginBottom: "4px"
                                            }}>
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ fontWeight: "bold", fontSize: "14px", color: "#2f4156" }}>
                                                        {notif.title}
                                                    </div>
                                                    <div style={{ fontSize: "13px", color: "#567c8d" }}>
                                                        {notif.message}
                                                    </div>
                                                    <div style={{ fontSize: "11px", color: "#2f4156", opacity: 0.7 }}>
                                                        {new Date(notif.created_at).toLocaleString()}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => dismissNotification(notif.id)}
                                                    style={{
                                                        background: "transparent",
                                                        border: "none",
                                                        cursor: "pointer",
                                                        color: "#ef4444",
                                                        padding: "4px",
                                                        marginLeft: "8px"
                                                    }}
                                                    title="Dismiss"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>

                    {/* Date picker */}
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={handleDateChange}
                        style={{
                            background: "var(--card-bg)",
                            border: "1px solid var(--border-color)",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            cursor: "pointer",
                            color: "var(--primary-dark)",
                            fontSize: "14px"
                        }}
                    />
                </div>
            </nav>

            <main style={{ padding: "1.5rem" }}>
                {/* Stats Grid */}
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

                {/* Today's Tables */}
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
                                data={todayIncomeEntries.slice((incomePage - 1) * 5, incomePage * 5)}
                                totalItems={todayIncomeEntries.length}
                                itemsPerPage={5}
                                currentPage={incomePage}
                                setCurrentPage={setIncomePage}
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
                                data={todayExpenseEntries.slice((expensePage - 1) * 5, expensePage * 5)}
                                totalItems={todayExpenseEntries.length}
                                itemsPerPage={5}
                                currentPage={expensePage}
                                setCurrentPage={setExpensePage}
                            />
                        </div>
                        {todayExpenseEntries.length === 0 && <p className="text-muted">No expense recorded today.</p>}
                    </div>
                </section>
            </main>

            {/* Responsive & Theme CSS */}
            <style>{`
                :root {
                    --info-light: #e6f3ff;
                    --danger: #EF4444;
                }

                .dashboard-grid {
                    display: grid;
                    gap: 1rem;
                    grid-template-columns: repeat(1, 1fr);
                }
                @media (min-width: 640px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(2, 1fr);
                    }
                }
                @media (min-width: 1024px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(3, 1fr);
                    }
                }

                .chart-wrapper {
                    height: 350px;
                }
                @media (max-width: 640px) {
                    .chart-wrapper {
                        height: 250px;
                    }
                }

                .table-responsive {
                    overflow-x: auto;
                    -webkit-overflow-scrolling: touch;
                }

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

                @media (max-width: 640px) {
                    main {
                        padding: 1rem !important;
                    }
                    .widget-card {
                        padding: 0.875rem;
                    }
                }

                .text-title {
                    font-size: 1.5rem;
                    font-weight: 700;
                    margin: 0;
                    color: var(--primary-dark);
                }
                .text-subtitle {
                    font-size: 0.875rem;
                    color: var(--text-muted);
                    margin: 0;
                }
                .text-metric {
                    font-size: 1.75rem;
                    font-weight: 700;
                    color: var(--primary-dark);
                    margin: 0.25rem 0;
                }
                .text-muted {
                    font-size: 0.8rem;
                    color: var(--text-muted);
                }
                .text-small {
                    font-size: 0.7rem;
                    color: var(--text-muted);
                }
                .text-heading {
                    font-size: 1.1rem;
                    font-weight: 600;
                    color: var(--primary-dark);
                }
                .widget-card {
                    background: var(--card-bg);
                    padding: 1.25rem;
                    border-radius: 10px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                }
                .chart-card {
                    background: var(--card-bg);
                    padding: 1.5rem;
                    border-radius: 10px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                }
                .border-b-4 {
                    border-bottom-width: 4px;
                    border-bottom-style: solid;
                }
                .border-\\[var\\(--primary-light\\)\\] {
                    border-color: var(--primary-light);
                }
                .border-\\[var\\(--primary-dark\\)\\] {
                    border-color: var(--primary-dark);
                }
            `}</style>
        </div>
    );
};

export default Dashboard;