@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? (auth()->user()?->depot_id ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    $hex = ltrim($selectedColor, '#');
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.08 + 255 * 0.92);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.08 + 255 * 0.92);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.08 + 255 * 0.92);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;

    $scope = $reportScope ?? 'all';
    $showCash = in_array($scope, ['all', 'cash'], true);
    $showBank = in_array($scope, ['all', 'bank'], true);
    $showMobile = in_array($scope, ['all', 'mobile_bank'], true);

    $safeCashRows = $cashRows ?? [];
    $safeBankRows = $bankRows ?? [];
    $safeMobileRows = $mobileBankRows ?? [];

    $safeCashOpen = (float) ($cashOpeningBalance ?? 0);
    $safeCashIn = (float) ($cashInflow ?? 0);
    $safeCashOut = (float) ($cashOutflow ?? 0);
    $safeCashHand = (float) ($cashClosingBalance ?? $cashInHand ?? ($safeCashOpen + $safeCashIn - $safeCashOut));

    $safeBankOpen = (float) ($bankOpeningBalance ?? 0);
    $safeBankIn = (float) ($bankInflow ?? 0);
    $safeBankOut = (float) ($bankOutflow ?? 0);
    $safeBankClose = (float) ($bankClosingBalance ?? $bankBalance ?? ($safeBankOpen + $safeBankIn - $safeBankOut));

    $safeMobileOpen = (float) ($mobileBankOpeningBalance ?? 0);
    $safeMobileIn = (float) ($mobileBankInflow ?? 0);
    $safeMobileOut = (float) ($mobileBankOutflow ?? 0);
    $safeMobileClose = (float) ($mobileBankClosingBalance ?? ($safeMobileOpen + $safeMobileIn - $safeMobileOut));

    $safeTotalLiquid = (float) ($totalBankClosing ?? ($safeBankClose + $safeMobileClose));

    $categoryBn = [
        'Customer Collection' => 'কাস্টমার কালেকশন',
        'Bank Withdraw' => 'ব্যাংক থেকে উত্তোলন',
        'Loan Taking' => 'লোন গ্রহণ',
        'Others Collection' => 'অন্যান্য কালেকশন',
        'Supplier Payment' => 'সাপ্লায়ার পেমেন্ট',
        'Bank Deposit' => 'ব্যাংকে জমা',
        'Employee Salary' => 'কর্মচারীর বেতন',
        'Advance Pay to Employee' => 'কর্মচারীকে অগ্রিম প্রদান',
        'Transport Fee' => 'পরিবহন খরচ',
        'Contra Transfer to Hand Cash' => 'কন্ট্রা ট্রান্সফার (হ্যান্ড ক্যাশে)',
        'Contra Transfer to Corporate Bank' => 'কন্ট্রা ট্রান্সফার (কর্পোরেট ব্যাংকে)',
        'Contra Transfer to Mobile Banking' => 'কন্ট্রা ট্রান্সফার (মোবাইল ব্যাংকিংয়ে)',
        'Contra Transfer from Hand Cash' => 'কন্ট্রা ট্রান্সফার (হ্যান্ড ক্যাশ থেকে)',
        'Contra Transfer from Corporate Bank' => 'কন্ট্রা ট্রান্সফার (কর্পোরেট ব্যাংক থেকে)',
        'Contra Transfer from Mobile Banking' => 'কন্ট্রা ট্রান্সফার (মোবাইল ব্যাংকিং থেকে)',
        'Vehicle Service' => 'গাড়ি সার্ভিসিং',
        'Office Expense' => 'অফিস খরচ',
        'Hospitality Bill' => 'আপ্যায়ন বিল',
        'Food Expenses' => 'খাবার খরচ',
        'House Rent' => 'বাসা/দোকান ভাড়া',
        'Electricity Bill' => 'বিদ্যুৎ বিল',
        'Internet Bill' => 'ইন্টারনেট বিল',
        'Others Expense' => 'অন্যান্য খরচ',
    ];
    $catLabel = fn($cat) => $isBn ? ($categoryBn[$cat] ?? $tv($cat)) : $cat;

    $reportHeading = match ($scope) {
        'cash' => $t('Daily Cash Day-Book Report', 'দৈনিক ক্যাশ ডে-বুক রিপোর্ট'),
        'bank' => $t('Corporate Bank Statement', 'কর্পোরেট ব্যাংক স্টেটমেন্ট'),
        'mobile_bank' => $t('Mobile Banking Statement', 'মোবাইল ব্যাংকিং স্টেটমেন্ট'),
        default => $t('Daily Cash, Bank & Mobile Banking Report', 'দৈনিক ক্যাশ, ব্যাংক ও মোবাইল ব্যাংকিং রিপোর্ট'),
    };
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $reportHeading }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 28mm;
            margin-bottom: 22mm;
            margin-left: 9mm;
            margin-right: 9mm;
            margin-header: 6mm;
            margin-footer: 6mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 12px;
            line-height: 1.4;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .muted { color: #64748b; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        .hdr-table { width: 100%; }
        .company-name {
            font-size: 24px;
            font-weight: bold;
            color: {{ $selectedColor }};
            line-height: 1.15;
            text-align: center;
            margin: 0;
        }
        .report-title {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 16px;
                font-weight: bold;
                letter-spacing: 0.2px;
            @else
                font-style: italic;
                font-size: 16px;
                font-weight: bold;
                letter-spacing: 0.2px;
            @endif
            color: #334155;
            text-align: center;
            margin-top: 2px;
        }
        .hdr-rule-main {
            border-bottom: 1.8px solid {{ $selectedColor }};
            height: 5px;
            font-size: 1pt;
            line-height: 1pt;
        }

        .info-table { width: 100%; margin-bottom: 10px; font-size: 14px; }
        .info-table td { border: none; padding: 2px 0; vertical-align: top; color: #334155; }

        /* 3-card bottom summary strip (borderless) */
        .kpi-grid { width: 100%; margin-top: 12px; margin-bottom: 8px; }
        .kpi-cell { vertical-align: top; border: none; padding: 0; background-color: transparent; }
        .kpi-gap { width: 1.5%; border: none; }
        .kpi-head {
            background-color: transparent;
            color: {{ $selectedColor }};
            font-size: 7.8pt;
            font-weight: bold;
            padding: 3px 6px 4px 6px;
            border: none;
        }
        .kpi-sub { width: 100%; font-size: 7.7pt; }
        .kpi-sub td { border: none; padding: 2.5px 6px; color: #334155; }
        .kpi-closing td {
            background-color: transparent;
            border: none;
            font-weight: bold;
            font-size: 7.9pt;
            color: #1f2937;
            padding: 4px 6px 2px 6px;
        }

        .section-block { margin-bottom: 12px; }
        .section-title {
            font-size: 12px;
            font-weight: bold;
            padding: 5px 0 4px 0;
            background-color: transparent;
            color: {{ $selectedColor }};
            border: none;
        }
        table.data-table { width: 100%; border-collapse: collapse; font-size: 8pt; }
        table.data-table thead th.col-hdr {
            background-color: #f1f5f9;
            color: #1f2937;
            font-weight: bold;
            font-size: 7.9pt;
            padding: 4.5px 5px;
            border-top: 0.6px solid #cbd5e1;
            border-bottom: 0.7px solid #94a3b8;
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 4px 5px;
            color: #1f2937;
        }
        .row-alt td { background-color: transparent; }
        .row-opening td {
            background-color: transparent;
            font-weight: bold;
            color: #334155;
            border-bottom: 0.6px solid #94a3b8;
        }
        .row-subtotal td {
            background-color: transparent;
            font-weight: bold;
            border-top: 0.6px solid #94a3b8;
            color: #0f172a;
        }
        .row-closing td {
            background-color: transparent;
            font-weight: bold;
            border-top: 0.7px solid #94a3b8;
            border-bottom: 0.7px solid #94a3b8;
            color: {{ $selectedColor }};
        }
        .empty-cell { text-align: center; font-style: italic; color: #64748b; padding: 8px 6px; font-size: 7.9pt; }
        .note-text { font-size: 7.5pt; color: #64748b; }

        .total-liquid-bar {
            width: 100%;
            border: none;
            background-color: transparent;
            margin-top: 4px;
            margin-bottom: 6px;
            font-size: 8.5pt;
        }
        .total-liquid-bar td { padding: 4px 6px; color: {{ $selectedColor }}; font-weight: bold; border: none; }

        .sig-table { width: 100%; }
        .sig-line {
            border-top: 0.8px solid #475569;
            padding-top: 4px;
            font-weight: bold;
            font-size: 12px;
            color: #1e293b;
            text-align: center;
        }
        table.data-table thead th.text-left, table.data-table tbody td.text-left,
        table th.text-left, table td.text-left, .text-left { text-align: left; }
        table.data-table thead th.text-right, table.data-table tbody td.text-right,
        table th.text-right, table td.text-right, .text-right { text-align: right; }
        table.data-table thead th.text-center, table.data-table tbody td.text-center,
        table th.text-center, table td.text-center, .text-center { text-align: center; }
    </style>
</head>
<body>
    <htmlpageheader name="pageHeader">
        <table class="hdr-table">
            <tr>
                <td style="width:12%; border:none;">&nbsp;</td>
                <td style="width:76%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? 'ERP SYSTEM' }}</div>
                    <div class="report-title">{{ $reportHeading }}</div>
                </td>
                <td style="width:12%; vertical-align:middle; text-align:right; border:none;">
                    @if(!empty($logoDataUri))
                        <img src="{{ $logoDataUri }}" alt="Torvexpos" style="width:65px; height:65px;" />
                    @endif
                </td>
            </tr>
        </table>
        <div class="hdr-rule-main">&nbsp;</div>
    </htmlpageheader>

    <htmlpagefooter name="pageFooter">
        <table class="sig-table" width="100%" style="width:100%; border-collapse:collapse;">
            <tr>
                <td style="width:70%; border:none; padding:0; text-align:left; font-size:10px; color:#64748b; vertical-align:bottom;">
                    {{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}
                </td>
                <td style="width:5%; border:none; padding:0;">&nbsp;</td>
                <td style="width:25%; border:none; border-top:0.8px solid #475569; padding:4px 0 0 0; text-align:right; vertical-align:top; font-weight:bold; font-size:12px; color:#1e293b;">
                    {{ $t('Authorized Signature', 'অনুমোদিত স্বাক্ষর') }}
                </td>
            </tr>
        </table>
    </htmlpagefooter>

    <table class="info-table">
        <tr>
            <td style="width:55%; text-align:left;">
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $depot->name ?? $t('N/A', 'প্রযোজ্য নয়') }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $depot->address ?? $t('N/A', 'প্রযোজ্য নয়') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Report Date:', 'রিপোর্ট তারিখ:') }}</strong> {{ $bnNum($reportDate ?? $startDate) }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ $generatedBy ?? (auth()->user()?->name ?? $t('System', 'সিস্টেম')) }}
            </td>
        </tr>
    </table>

    {{-- 1. CORPORATE BANK STATEMENT --}}
    @if($showBank)
        <div class="section-block">
            <table class="data-table">
                <thead>
                    <tr>
                        <th colspan="6" class="section-title text-left">{{ $t('1. CORPORATE BANK STATEMENT (Cumulative)', '১. কর্পোরেট ব্যাংক স্টেটমেন্ট (ক্রমবর্ধমান)') }}</th>
                    </tr>
                    <tr>
                        <th class="col-hdr text-center" style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                        <th class="col-hdr text-left" style="width:14%;">{{ $t('Ref No', 'রেফ নং') }}</th>
                        <th class="col-hdr text-left" style="width:24%;">{{ $t('Category / Particulars', 'ক্যাটাগরি / বিবরণ') }}</th>
                        <th class="col-hdr text-left" style="width:29%;">{{ $t('Note / Bank', 'নোট / ব্যাংক') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Inflow (TK)', 'ইনফ্লো (৳)') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Outflow (TK)', 'আউটফ্লো (৳)') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="row-opening">
                        <td colspan="4" class="text-right">{{ $t('Opening Bank Balance (Brought Forward):', 'ওপেনিং ব্যাংক ব্যালেন্স (পূর্ববর্তী জের):') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeBankOpen, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    @forelse($safeBankRows as $idx => $row)
                        <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                            <td class="text-center muted">{{ $bnNum($row['sl']) }}</td>
                            <td class="text-left">{{ $bnNum($row['reference']) }}</td>
                            <td class="text-left">{{ $catLabel($row['category']) }}</td>
                            <td class="text-left note-text">{{ ($row['note'] ?? '') !== '' ? $row['note'] : '—' }}</td>
                            <td class="text-right">{{ $row['income'] > 0 ? $n($row['income'], 2) : '—' }}</td>
                            <td class="text-right">{{ $row['expense'] > 0 ? $n($row['expense'], 2) : '—' }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="empty-cell">{{ $t('No corporate bank transactions on this date.', 'এই তারিখে কোনো কর্পোরেট ব্যাংক লেনদেন নেই।') }}</td>
                        </tr>
                    @endforelse
                    <tr class="row-subtotal">
                        <td colspan="4" class="text-right">{{ $t("Today's Corporate Bank Total:", 'আজকের কর্পোরেট ব্যাংক মোট:') }}</td>
                        <td class="text-right">{{ $n($safeBankIn, 2) }}</td>
                        <td class="text-right">{{ $n($safeBankOut, 2) }}</td>
                    </tr>
                    <tr class="row-closing">
                        <td colspan="4" class="text-right">{{ $t('Closing Corporate Bank Balance:', 'সমাপনী কর্পোরেট ব্যাংক ব্যালেন্স:') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeBankClose, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    @endif

    {{-- 2. MOBILE BANKING STATEMENT --}}
    @if($showMobile)
        <div class="section-block">
            <table class="data-table">
                <thead>
                    <tr>
                        <th colspan="6" class="section-title text-left">{{ $t('2. MOBILE BANKING STATEMENT (Cumulative)', '২. মোবাইল ব্যাংকিং স্টেটমেন্ট (ক্রমবর্ধমান)') }}</th>
                    </tr>
                    <tr>
                        <th class="col-hdr text-center" style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                        <th class="col-hdr text-left" style="width:14%;">{{ $t('Ref No', 'রেফ নং') }}</th>
                        <th class="col-hdr text-left" style="width:24%;">{{ $t('Category / Particulars', 'ক্যাটাগরি / বিবরণ') }}</th>
                        <th class="col-hdr text-left" style="width:29%;">{{ $t('Note / Provider', 'নোট / মাধ্যম') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Inflow (TK)', 'ইনফ্লো (৳)') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Outflow (TK)', 'আউটফ্লো (৳)') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="row-opening">
                        <td colspan="4" class="text-right">{{ $t('Opening Mobile Banking Balance (Brought Forward):', 'ওপেনিং মোবাইল ব্যাংকিং ব্যালেন্স (পূর্ববর্তী জের):') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeMobileOpen, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    @forelse($safeMobileRows as $idx => $row)
                        <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                            <td class="text-center muted">{{ $bnNum($row['sl']) }}</td>
                            <td class="text-left">{{ $bnNum($row['reference']) }}</td>
                            <td class="text-left">{{ $catLabel($row['category']) }}</td>
                            <td class="text-left note-text">{{ ($row['note'] ?? '') !== '' ? $row['note'] : '—' }}</td>
                            <td class="text-right">{{ $row['income'] > 0 ? $n($row['income'], 2) : '—' }}</td>
                            <td class="text-right">{{ $row['expense'] > 0 ? $n($row['expense'], 2) : '—' }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="empty-cell">{{ $t('No mobile banking transactions on this date.', 'এই তারিখে কোনো মোবাইল ব্যাংকিং লেনদেন নেই।') }}</td>
                        </tr>
                    @endforelse
                    <tr class="row-subtotal">
                        <td colspan="4" class="text-right">{{ $t("Today's Mobile Banking Total:", 'আজকের মোবাইল ব্যাংকিং মোট:') }}</td>
                        <td class="text-right">{{ $n($safeMobileIn, 2) }}</td>
                        <td class="text-right">{{ $n($safeMobileOut, 2) }}</td>
                    </tr>
                    <tr class="row-closing">
                        <td colspan="4" class="text-right">{{ $t('Closing Mobile Banking Balance:', 'সমাপনী মোবাইল ব্যাংকিং ব্যালেন্স:') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeMobileClose, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    @endif

    {{-- 3. DAILY CASH DAY-BOOK --}}
    @if($showCash)
        <div class="section-block">
            <table class="data-table">
                <thead>
                    <tr>
                        <th colspan="6" class="section-title text-left">{{ $t('3. HAND CASH STATEMENT (Cumulative)', '৩. হ্যান্ড ক্যাশ স্টেটমেন্ট (ক্রমবর্ধমান)') }}</th>
                    </tr>
                    <tr>
                        <th class="col-hdr text-center" style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                        <th class="col-hdr text-left" style="width:14%;">{{ $t('Ref No', 'রেফ নং') }}</th>
                        <th class="col-hdr text-left" style="width:24%;">{{ $t('Category / Particulars', 'ক্যাটাগরি / বিবরণ') }}</th>
                        <th class="col-hdr text-left" style="width:29%;">{{ $t('Note', 'নোট') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Cash In (TK)', 'ক্যাশ জমা (৳)') }}</th>
                        <th class="col-hdr text-right" style="width:14%;">{{ $t('Cash Out (TK)', 'ক্যাশ খরচ (৳)') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="row-opening">
                        <td colspan="4" class="text-right">{{ $t('Opening Cash Balance:', 'ওপেনিং ক্যাশ ব্যালেন্স:') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeCashOpen, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    @forelse($safeCashRows as $idx => $row)
                        <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                            <td class="text-center muted">{{ $bnNum($row['sl']) }}</td>
                            <td class="text-left">{{ $bnNum($row['reference']) }}</td>
                            <td class="text-left">{{ $catLabel($row['category']) }}</td>
                            <td class="text-left note-text">{{ ($row['note'] ?? '') !== '' ? $row['note'] : '—' }}</td>
                            <td class="text-right">{{ $row['income'] > 0 ? $n($row['income'], 2) : '—' }}</td>
                            <td class="text-right">{{ $row['expense'] > 0 ? $n($row['expense'], 2) : '—' }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="empty-cell">{{ $t('No cash transactions on this date.', 'এই তারিখে কোনো ক্যাশ লেনদেন নেই।') }}</td>
                        </tr>
                    @endforelse
                    <tr class="row-subtotal">
                        <td colspan="4" class="text-right">{{ $t("Today's Total Cash:", 'আজকের মোট ক্যাশ:') }}</td>
                        <td class="text-right">{{ $n($safeCashIn, 2) }}</td>
                        <td class="text-right">{{ $n($safeCashOut, 2) }}</td>
                    </tr>
                    <tr class="row-closing">
                        <td colspan="4" class="text-right">{{ $t('Closing Cash Balance:', 'ক্লোজিং ক্যাশ ব্যালেন্স:') }}</td>
                        <td colspan="2" class="text-right">{{ $n($safeCashHand, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    @endif

    {{-- Bottom 3-Way Summary Strip (borderless) --}}
    @if($scope === 'all')
        <table class="kpi-grid">
            <tr>
                <td class="kpi-cell" style="width:32.3%;">
                    <div class="kpi-head">{{ $t('Hand Cash (Cumulative)', 'হ্যান্ড ক্যাশ (ক্রমবর্ধমান)') }}</div>
                    <table class="kpi-sub">
                        <tr>
                            <td class="text-left">{{ $t('Opening Balance', 'ওপেনিং ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($safeCashOpen, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Cash In', 'আজকের ক্যাশ জমা') }}</td>
                            <td class="text-right">{{ $n($safeCashIn, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Cash Out', 'আজকের ক্যাশ খরচ') }}</td>
                            <td class="text-right">{{ $n($safeCashOut, 2) }}</td>
                        </tr>
                        <tr class="kpi-closing">
                            <td class="text-left">{{ $t('Closing Cash', 'ক্লোজিং ক্যাশ') }}</td>
                            <td class="text-right">{{ $n($safeCashHand, 2) }} {{ $t('TK', 'টাকা') }}</td>
                        </tr>
                    </table>
                </td>
                <td class="kpi-gap">&nbsp;</td>
                <td class="kpi-cell" style="width:32.3%;">
                    <div class="kpi-head">{{ $t('Corporate Bank (Cumulative)', 'কর্পোরেট ব্যাংক (ক্রমবর্ধমান)') }}</div>
                    <table class="kpi-sub">
                        <tr>
                            <td class="text-left">{{ $t('Opening Balance', 'ওপেনিং ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($safeBankOpen, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Inflow', 'আজকের ইনফ্লো') }}</td>
                            <td class="text-right">{{ $n($safeBankIn, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Outflow', 'আজকের আউটফ্লো') }}</td>
                            <td class="text-right">{{ $n($safeBankOut, 2) }}</td>
                        </tr>
                        <tr class="kpi-closing">
                            <td class="text-left">{{ $t('Closing Balance', 'ক্লোজিং ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($safeBankClose, 2) }} {{ $t('TK', 'টাকা') }}</td>
                        </tr>
                    </table>
                </td>
                <td class="kpi-gap">&nbsp;</td>
                <td class="kpi-cell" style="width:32.4%;">
                    <div class="kpi-head">{{ $t('Mobile Banking (Cumulative)', 'মোবাইল ব্যাংকিং (ক্রমবর্ধমান)') }}</div>
                    <table class="kpi-sub">
                        <tr>
                            <td class="text-left">{{ $t('Opening Balance', 'ওপেনিং ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($safeMobileOpen, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Inflow', 'আজকের ইনফ্লো') }}</td>
                            <td class="text-right">{{ $n($safeMobileIn, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Today Outflow', 'আজকের আউটফ্লো') }}</td>
                            <td class="text-right">{{ $n($safeMobileOut, 2) }}</td>
                        </tr>
                        <tr class="kpi-closing">
                            <td class="text-left">{{ $t('Closing Balance', 'ক্লোজিং ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($safeMobileClose, 2) }} {{ $t('TK', 'টাকা') }}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <table class="total-liquid-bar">
            <tr>
                <td class="text-left">{{ $t('Combined Liquid Balance (Corporate Bank + Mobile Banking)', 'মোট ব্যাংক ও মোবাইল ব্যাংকিং স্থিতি (কর্পোরেট ব্যাংক + মোবাইল ব্যাংকিং)') }}</td>
                <td class="text-right">{{ $n($safeTotalLiquid, 2) }} {{ $t('TK', 'টাকা') }}</td>
            </tr>
        </table>
    @endif
</body>
</html>
