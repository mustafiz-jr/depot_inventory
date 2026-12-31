@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? ($survival['period']['depot_id'] ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;

    $wf = $survival['waterfall'] ?? [];
    $ds = $survival['debt_service'] ?? [];
    $cb = $survival['cash_basis'] ?? [];
    $lb = $cb['liquid_balances'] ?? [];
    $dscr = $survival['dscr'] ?? [];
    $loans = $survival['loan_breakdown'] ?? [];

    $statusKey = $dscr['status_key'] ?? 'no_debt_due';
    $statusColor = match($statusKey) {
        'safe' => '#0f766e',
        'tight' => '#b45309',
        'risky' => '#991b1b',
        default => '#475569',
    };
    $statusBg = match($statusKey) {
        'safe' => '#f0fdfa',
        'tight' => '#fffbeb',
        'risky' => '#fef2f2',
        default => '#f8fafc',
    };
    $chunks = count($loans) > 0 ? array_chunk($loans, 35) : [[]];
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Business Survival & DSCR Report', 'ব্যবসার টিকে থাকা ও DSCR রিপোর্ট') }}</title>
    <style>
        @page { margin: 14mm 12mm 14mm 12mm; }
        body { font-size: 8.8pt; color: #1f2937; line-height: 1.38; margin: 0; padding: 0; }
        table { border-collapse: collapse; width: 100%; }
        .company-name { font-size: 19px; font-weight: bold; color: {{ $selectedColor }}; text-align: center; }
        .report-title { font-size: 12.5px; font-weight: bold; color: #334155; text-align: center; margin-top: 2px; }
        .hdr-rule { border-bottom: 2px solid {{ $selectedColor }}; height: 5px; font-size: 1pt; line-height: 1pt; margin-bottom: 8px; }
        .verdict-box {
            border: 1px solid {{ $statusColor }};
            background-color: {{ $statusBg }};
            padding: 8px 10px;
            margin-bottom: 10px;
        }
        .section-title {
            font-size: 9.2pt;
            font-weight: bold;
            color: {{ $selectedColor }};
            border-bottom: 0.8px solid #cbd5e1;
            padding-bottom: 2px;
            margin: 10px 0 5px 0;
        }
        table.wf td, table.wf th { border: 0.5px solid #e2e8f0; padding: 4.5px 7px; font-size: 8.4pt; }
        table.wf th { background-color: #f1f5f9; color: #334155; font-weight: bold; }
        .subtotal td { background-color: #f8fafc; font-weight: bold; color: #0f172a; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td style="width:15%;">&nbsp;</td>
            <td style="width:70%; text-align:center;">
                <div class="company-name">{{ $depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                <div class="report-title">{{ $t('Monthly Loan Obligation & Business Survival (DSCR) Report', 'মাসিক লোন দায় ও ব্যবসার টিকে থাকা (DSCR) রিপোর্ট') }}</div>
                <div style="font-size:8pt; color:#64748b; margin-top:2px;">
                    {{ $t('Period:', 'সময়কাল:') }} {{ $d($survival['period']['start_date'] ?? null, 'd-m-Y') }} &rarr; {{ $d($survival['period']['end_date'] ?? null, 'd-m-Y') }}
                    &nbsp;|&nbsp;
                    {{ $t('Debt Basis:', 'দায় হিসাবের ভিত্তি:') }} {{ ($ds['debt_basis'] ?? '') === 'scheduled_plus_unscheduled_paid' ? $t('Scheduled + Unscheduled Paid', 'নির্ধারিত কিস্তি + অনির্ধারিত পরিশোধ') : $t('Actual Paid Only', 'শুধু প্রকৃত পরিশোধ') }}
                </div>
            </td>
            <td style="width:15%; text-align:right; vertical-align:top;">
                @if(!empty($logoDataUri))
                    <img src="{{ $logoDataUri }}" alt="Logo" style="width:50px; height:50px;" />
                @endif
            </td>
        </tr>
    </table>
    <div class="hdr-rule">&nbsp;</div>

    <div class="verdict-box">
        <strong style="color:{{ $statusColor }}; font-size:9.8pt;">
            {{ $isBn ? ($dscr['status_bn'] ?? '') : ($dscr['status_en'] ?? '') }}
            @if(($dscr['dscr_profit'] ?? null) !== null)
                ({{ $n($dscr['dscr_profit'], 2) }}x)
            @endif
        </strong><br>
        <span style="color:#1e293b; font-size:8.6pt;">{{ $isBn ? ($dscr['verdict_bn'] ?? '') : ($dscr['verdict_en'] ?? '') }}</span>
    </div>

    <div class="section-title">{{ $t('1. Profit & Business Survival Waterfall', '১. লাভ ও ব্যবসার অবশিষ্ট হিসাব (Waterfall)') }}</div>
    <table class="wf">
        <thead>
            <tr>
                <th class="text-left" style="width:68%;">{{ $t('Component', 'বিবরণ') }}</th>
                <th class="text-right" style="width:32%;">{{ $t('Amount (TK)', 'পরিমাণ (টাকা)') }}</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>{{ $t('Net Sales (Gross Sales − Sales Returns)', 'নিট বিক্রয় (মোট বিক্রয় − ফেরত)') }}</td><td class="text-right">{{ $n($wf['net_sales'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Less: Net COGS (Product Cost)', 'বাদ: পণ্যের ক্রয়মূল্য (COGS)') }}</td><td class="text-right">-{{ $n($wf['net_cogs'] ?? 0, 2) }}</td></tr>
            <tr class="subtotal"><td>{{ $t('Gross Profit', 'মোট লাভ (Gross Profit)') }}</td><td class="text-right">{{ $n($wf['gross_profit'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Less: Operating Expenses (Rent, Payroll, Utilities, Bank/Loan Charges)', 'বাদ: পরিচালনা খরচ (ভাড়া, বেতন, বিল, ব্যাংক চার্জ)') }}</td><td class="text-right">-{{ $n($wf['operating_expenses_ex_interest'] ?? 0, 2) }}</td></tr>
            <tr class="subtotal"><td>{{ $t('Operating Profit (Profit BEFORE Loan Interest)', 'অপারেটিং লাভ (সুদ বাদ দেওয়ার আগে)') }}</td><td class="text-right">{{ $n($wf['operating_profit'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Less: Loan Interest Cost (Accrued / Legacy Paid)', 'বাদ: লোনের সুদ খরচ') }}</td><td class="text-right">-{{ $n($wf['loan_interest_cost'] ?? 0, 2) }}</td></tr>
            <tr class="subtotal"><td>{{ $t('Net Profit (Profit AFTER Loan Interest)', 'নিট লাভ (সুদ বাদ দেওয়ার পর)') }}</td><td class="text-right">{{ $n($wf['net_profit'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Less: Loan Principal Burden (Scheduled / Effective)', 'বাদ: লোনের আসল কিস্তি') }}</td><td class="text-right">-{{ $n($wf['effective_principal_burden'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Remaining After Principal', 'আসল কিস্তির পর অবশিষ্ট') }}</td><td class="text-right">{{ $n($wf['free_remaining_after_principal'] ?? 0, 2) }}</td></tr>
            <tr><td>{{ $t('Less: Owner Drawings (Non-OPEX Equity)', 'বাদ: মালিকের উত্তোলন (খরচ নয়)') }}</td><td class="text-right">-{{ $n($wf['owner_drawings_outflow'] ?? 0, 2) }}</td></tr>
            <tr class="subtotal">
                <td>{{ $t('Depot Free Remaining (Profit Basis)', 'ডিপোর নিট অবশিষ্ট (লাভ ভিত্তিক)') }}</td>
                <td class="text-right" style="color:{{ ($wf['free_remaining_profit_basis'] ?? 0) < 0 ? '#991b1b' : '#0f766e' }};">{{ $n($wf['free_remaining_profit_basis'] ?? 0, 2) }}</td>
            </tr>
            <tr>
                <td style="color:#64748b;"><em>{{ $t('Memo: Owner Capital Inflow (NOT counted as Profit)', 'নোট: মালিকের মূলধন জমা (লাভে ধরা হয়নি)') }}</em></td>
                <td class="text-right" style="color:#64748b;">{{ $n($wf['owner_capital_inflow'] ?? 0, 2) }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-title">{{ $t('2. Operating Cash Flow, Liquid Cushion & Dual-Basis DSCR', '২. ক্যাশ প্রবাহ, বর্তমান নগদ স্থিতি ও DSCR') }}</div>
    <table class="wf">
        <tr>
            <td style="width:50%; vertical-align:top;">
                <strong>{{ $t('Operating Cash Flow:', 'অপারেটিং ক্যাশ ফ্লো:') }}</strong> {{ $n($cb['operating_cash_flow'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}<br>
                <strong>{{ $t('Cash Free (before Owner Equity):', 'ক্যাশ অবশিষ্ট (মূলধন ছাড়া):') }}</strong> {{ $n($cb['cash_free_before_equity'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}<br>
                <strong>{{ $t('Cash Free (after Owner Equity):', 'ক্যাশ অবশিষ্ট (মূলধনসহ):') }}</strong> {{ $n($cb['cash_free_remaining'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}<br>
                <strong>{{ $t('Liquid Cushion:', 'মোট তরল ব্যালেন্স:') }}</strong>
                {{ $t('Cash', 'নগদ') }} {{ $n($lb['cash'] ?? 0, 0) }} |
                {{ $t('Bank', 'ব্যাংক') }} {{ $n($lb['bank'] ?? 0, 0) }} |
                {{ $t('MFS', 'মোবাইল') }} {{ $n($lb['mobile_bank'] ?? 0, 0) }}
                (<strong>{{ $n($lb['total_liquid'] ?? $lb['total'] ?? 0, 0) }}</strong>)
            </td>
            <td style="width:50%; vertical-align:top;">
                <strong>{{ $t('DSCR (Profit Basis):', 'DSCR (লাভ ভিত্তিক):') }}</strong> {{ ($dscr['dscr_profit'] ?? null) !== null ? $n($dscr['dscr_profit'], 2) . 'x' : $t('N/A', 'প্রযোজ্য নয়') }}<br>
                <strong>{{ $t('DSCR (Cash Basis):', 'DSCR (ক্যাশ ভিত্তিক):') }}</strong> {{ ($dscr['dscr_cash'] ?? null) !== null ? $n($dscr['dscr_cash'], 2) . 'x' : $t('N/A', 'প্রযোজ্য নয়') }}<br>
                <strong>{{ $t('Scheduled Obligation:', 'নির্ধারিত মোট কিস্তি:') }}</strong> {{ $n($ds['total_scheduled_debt_service'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}<br>
                <strong>{{ $t('Actual Paid in Period:', 'প্রকৃত পরিশোধিত:') }}</strong> {{ $n($ds['total_paid_debt_service'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}<br>
                <span style="font-size:7.3pt; color:#64748b;">{{ $t('Thresholds: >=1.25x Safe | 1.00–1.24x Tight | <1.00x Risky', 'মানদণ্ড: >=১.২৫x নিরাপদ | ১.০০–১.২৪x টানাটানি | <১.০০x ঝুঁকিপূর্ণ') }}</span>
            </td>
        </tr>
    </table>

    <div class="section-title">{{ $t('3. Per-Loan Obligation Breakdown', '৩. লোনভিত্তিক দায় বিভাজন') }}</div>
    @foreach($chunks as $cIdx => $chunk)
        @if($cIdx > 0)<div class="page-break-chunk" style="page-break-before: always;"></div>@endif
        <table class="wf">
            <thead>
                <tr>
                    <th class="text-left" style="width:16%;">{{ $t('Code', 'কোড') }}</th>
                    <th class="text-left" style="width:24%;">{{ $t('Lender', 'ঋণদাতা') }}</th>
                    <th class="text-center" style="width:10%;">{{ $t('Type', 'ধরন') }}</th>
                    <th class="text-center" style="width:10%;">{{ $t('Mode', 'মোড') }}</th>
                    <th class="text-right" style="width:10%;">{{ $t('Int. Due', 'সুদ') }}</th>
                    <th class="text-right" style="width:10%;">{{ $t('Prin. Due', 'আসল') }}</th>
                    <th class="text-right" style="width:10%;">{{ $t('Paid', 'পরিশোধ') }}</th>
                    <th class="text-center" style="width:10%;">{{ $t('Status', 'অবস্থা') }}</th>
                </tr>
            </thead>
            <tbody>
                @forelse($chunk as $l)
                    <tr>
                        <td>{{ $l['loan_code_display'] ?? '' }}</td>
                        <td>{{ $l['lender_name'] ?? '' }}</td>
                        <td class="text-center">{{ ($l['lender_type'] ?? '') === 'bank' ? $t('Bank', 'ব্যাংক') : $t('Private', 'প্রাইভেট') }}</td>
                        <td class="text-center">{{ ($l['accrual_mode'] ?? '') === 'principal_only' ? $t('New', 'নতুন') : $t('Old', 'পুরোনো') }}</td>
                        <td class="text-right">{{ $n($l['period_interest_due'] ?? 0, 0) }}</td>
                        <td class="text-right">{{ $n($l['period_principal_due'] ?? 0, 0) }}</td>
                        <td class="text-right" style="color:#0f766e;">{{ $n($l['period_paid'] ?? 0, 0) }}</td>
                        <td class="text-center">{{ ucfirst($l['status'] ?? 'active') }}</td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="text-center" style="padding:10px; color:#64748b;">{{ $t('No loans active in this period.', 'এই সময়ে কোনো চালু লোন নেই।') }}</td></tr>
                @endforelse
            </tbody>
        </table>
    @endforeach

    <p style="font-size:7.3pt; color:#64748b; margin-top:10px;">
        <strong>{{ $t('Accounting Note:', 'হিসাব নোট:') }}</strong>
        {{ $t('Loan principal, owner capital, owner drawings, and contra transfers are separated from OPEX and P&L to prevent double-counting. Loan interest and bank charges are counted once.', 'ডাবল-কাউন্টিং এড়াতে লোনের আসল, মালিকের মূলধন, উত্তোলন এবং কন্ট্রা ট্রান্সফার পরিচালনা খরচ ও লাভ-ক্ষতি থেকে আলাদা রাখা হয়েছে।') }}
    </p>
    <div style="font-size:7.3pt; color:#64748b; text-align:right; margin-top:6px;">
        {{ $t('Issued at:', 'ইস্যুর সময়:') }} {{ $d(now(), 'd-M-Y h:i A') }} | {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
    </div>
</body>
</html>
