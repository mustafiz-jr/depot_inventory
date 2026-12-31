import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { BarChart3, RefreshCw, Award } from 'lucide-react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';

const fmt = (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

const EFF_META = {
    good: { en: 'Good', bn: 'ভালো', bg: 'var(--success-bg)', color: 'var(--success)' },
    normal: { en: 'Normal', bn: 'স্বাভাবিক', bg: 'var(--warning-bg)', color: 'var(--warning)' },
    risky: { en: 'Risky', bn: 'ঝুঁকিপূর্ণ', bg: 'var(--danger-bg)', color: 'var(--danger)' },
    na: { en: 'N/A', bn: 'N/A', bg: 'var(--bg-subtle)', color: 'var(--text-muted)' },
};

const EmployeeLeaderboard = ({ selectedDepot = 'all' }) => {
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const isBn = lang === 'bn';
    const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
    const [effFilter, setEffFilter] = useState('all');
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchLeaderboard = useCallback(async () => {
        setLoading(true);
        try {
            const params = { month };
            if (selectedDepot && selectedDepot !== 'all') params.depot_id = selectedDepot;
            const res = await axios.get('/api/employee-commission-leaderboard', { params });
            setRows(res.data?.rows || []);
        } catch {
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [month, selectedDepot]);

    useEffect(() => {
        fetchLeaderboard();
    }, [fetchLeaderboard]);

    const filtered = rows.filter((r) => effFilter === 'all' || r.efficiency_status === effFilter);

    return (
        <div className="space-y-3.5">
            <div className="neu-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                    <Award size={16} style={{ color: 'var(--primary)' }} />
                    <span>{isBn ? 'কমিশন ও কালেকশন লিডারবোর্ড' : 'Commission & Collection Leaderboard'}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="month"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        className="neu-well-inline h-9 px-3 rounded-xl border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                    />
                    <select
                        value={effFilter}
                        onChange={(e) => setEffFilter(e.target.value)}
                        className="neu-well-inline h-9 px-3 rounded-xl border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                    >
                        <option value="all">{isBn ? 'সকল অবস্থা' : 'All Efficiency'}</option>
                        <option value="good">{isBn ? 'ভালো (>=90%)' : 'Good (>=90%)'}</option>
                        <option value="normal">{isBn ? 'স্বাভাবিক (50-89%)' : 'Normal (50-89%)'}</option>
                        <option value="risky">{isBn ? 'ঝুঁকিপূর্ণ (<50%)' : 'Risky (<50%)'}</option>
                    </select>
                    <button type="button" onClick={fetchLeaderboard} className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center cursor-pointer">
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {filtered.length > 0 && (
                <div className="neu-card rounded-2xl p-3.5">
                    <div className="h-[230px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={filtered}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={56} />
                                <Tooltip formatter={(v) => `৳${fmt(v)}`} />
                                <Legend wrapperStyle={{ fontSize: 12 }} />
                                <Bar dataKey="net_sale" name={isBn ? 'নিট বিক্রি' : 'Net Sale'} fill="#2563eb" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="total_collection" name={isBn ? 'মোট কালেকশন' : 'Collection'} fill="#16a34a" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                <th className="py-2.5 px-3 text-center">#</th>
                                <th className="py-2.5 px-3 text-left">{isBn ? 'কর্মচারী' : 'Employee'}</th>
                                <th className="py-2.5 px-3 text-right">{isBn ? 'নিট বিক্রি' : 'Net Sale'}</th>
                                <th className="py-2.5 px-3 text-right">{isBn ? 'অর্জিত কমিশন' : 'Commission'}</th>
                                <th className="py-2.5 px-3 text-right">{isBn ? 'কালেকশন' : 'Collection'}</th>
                                <th className="py-2.5 px-3 text-center">{isBn ? 'এফিসিয়েন্সি' : 'Efficiency'}</th>
                                <th className="py-2.5 px-3 text-center">{isBn ? 'অ্যানালাইসিস' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                            {loading ? (
                                <tr><td colSpan={7} className="py-6 text-center text-[var(--text-muted)]">{isBn ? 'লোড হচ্ছে...' : 'Loading...'}</td></tr>
                            ) : filtered.length === 0 ? (
                                <tr><td colSpan={7} className="py-6 text-center text-[var(--text-muted)]">{isBn ? 'কোনো কমিশন কর্মচারী পাওয়া যায়নি।' : 'No commission employees found.'}</td></tr>
                            ) : filtered.map((r) => {
                                const em = EFF_META[r.efficiency_status] || EFF_META.na;
                                return (
                                    <tr key={r.employee_id} className="hover:bg-[var(--bg-hover)]">
                                        <td className="py-2 px-3 text-center font-bold tabular-nums">{r.rank}</td>
                                        <td className="py-2 px-3">
                                            <div className="font-semibold text-[var(--text-primary)]">{r.name}</div>
                                            <div className="text-[11px] text-[var(--text-muted)]">{r.designation} • {r.commission_rate}%</div>
                                        </td>
                                        <td className="py-2 px-3 text-right tabular-nums font-semibold">৳{fmt(r.net_sale)}</td>
                                        <td className="py-2 px-3 text-right tabular-nums font-semibold" style={{ color: 'var(--primary)' }}>৳{fmt(r.earned_commission)}</td>
                                        <td className="py-2 px-3 text-right tabular-nums" style={{ color: 'var(--success)' }}>৳{fmt(r.total_collection)}</td>
                                        <td className="py-2 px-3 text-center">
                                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ backgroundColor: em.bg, color: em.color }}>
                                                {r.efficiency_pct !== null ? `${r.efficiency_pct}% ` : ''}{isBn ? em.bn : em.en}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <button type="button" onClick={() => navigate(`/employee-analysis/${r.employee_id}`)} className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] cursor-pointer">
                                                <BarChart3 size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default EmployeeLeaderboard;
