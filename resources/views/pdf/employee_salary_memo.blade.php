@php
    use App\Support\PdfGenerator;

    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? ($summary['employee']['depot_id'] ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];

    $fmtMoney = fn($v) => PdfGenerator::formatNumber($v, 2, $isBn);
    $fmtNum = function ($v) use ($isBn) {
        $f = rtrim(rtrim(number_format((float) $v, 2, '.', ''), '0'), '.');
        if ($f === '') {
            $f = '0';
        }
        return $isBn ? PdfGenerator::toBnDigits($f) : $f;
    };
    $fmtDate = fn($d) => $d ? PdfGenerator::formatDate($d, 'd-m-Y', $isBn) : $t('N/A', 'প্রযোজ্য নয়');
    $displayMonth = PdfGenerator::formatMonthYear($summary['month'], $isBn);
    $generatedAt = PdfGenerator::formatDate(now(), 'd-M-Y h:i A', $isBn);

    $calc = $summary['calculation'];
    $emp = $summary['employee'];
    $payments = $summary['payments'] ?? collect();
    $isCommission = ($salaryType ?? 'fixed') === 'commission';
    $isPreviewMemo = !empty($isPreview);
    $isPaidLocked = !empty($snapshot?->is_paid_locked);
    $comm = $commissionData ?? [];
    $colBreak = $comm['collection'] ?? ['total' => 0, 'cash' => 0, 'cash_pct' => 0, 'mobile_bank' => 0, 'mobile_bank_pct' => 0, 'corporate_bank' => 0, 'corporate_bank_pct' => 0, 'unspecified' => 0, 'unspecified_pct' => 0];
    $srHistory = $saleReturnHistory ?? collect();
    $colHistory = $collectionHistory ?? collect();
    $commAdjs = $commissionAdjustments ?? collect();

    $paymentTypeLabel = function (string $type) use ($t) {
        return match (strtolower(trim($type))) {
            'salary pay'            => $t('Salary Payment', 'বেতন পরিশোধ'),
            'advance'               => $t('Advance Payment', 'অগ্রিম প্রদান'),
            'bonus'                 => $t('Bonus Payment', 'বোনাস প্রদান'),
            'ta da'                 => $t('TA/DA Payment', 'টিএ/ডিএ পরিশোধ'),
            'commission generated'  => $t('Commission Generated', 'কমিশন জেনারেট'),
            'commission adjustment' => $t('Commission Adjustment', 'কমিশন অ্যাডজাস্টমেন্ট'),
            default                 => $t(ucwords($type), $type),
        };
    };

    $methodLabel = function (string $m) use ($t) {
        return match (strtolower(trim($m))) {
            'cash'           => $t('Cash', 'ক্যাশ'),
            'mobile_bank'    => $t('Mobile Bank', 'মোবাইল ব্যাংক'),
            'corporate_bank' => $t('Corporate Bank', 'কর্পোরেট ব্যাংক'),
            default          => $t('Legacy / Unspecified', 'অনির্ধারিত'),
        };
    };

    $effStatus = $comm['efficiency_status'] ?? 'na';
    $effLabel = match ($effStatus) {
        'good'   => $t('Good', 'ভালো'),
        'normal' => $t('Normal', 'স্বাভাবিক'),
        'risky'  => $t('Risky', 'ঝুঁকিপূর্ণ'),
        default  => $t('N/A', 'প্রযোজ্য নয়'),
    };
    $effColor = match ($effStatus) {
        'good'   => '#15803d',
        'normal' => '#b45309',
        'risky'  => '#b91c1c',
        default  => '#64748b',
    };

    $openingBal = (float) $summary['opening_balance'];
    $closingBal = (float) $summary['closing_balance'];
    $monthDiff  = (float) $summary['month_net_difference'];

    $closingText = $closingBal > 0
        ? $t('Net Payable to Employee', 'কর্মচারীর প্রাপ্য বকেয়া (বেতন পাবেন)')
        : ($closingBal < 0
            ? $t('Advance Remaining (Adjustable)', 'অগ্রিম অবশিষ্ট (সমন্বয়যোগ্য)')
            : $t('Fully Settled', 'সম্পূর্ণ পরিশোধিত ও সমন্বিত'));

    $closingColor = $closingBal > 0 ? '#b91c1c' : ($closingBal < 0 ? '#15803d' : '#1e293b');
    $closingBdr   = $closingBal > 0 ? '#fca5a5' : ($closingBal < 0 ? '#86efac' : '#cbd5e1');

    $openingLabel = $openingBal > 0
        ? $t('Previous Payable Due', 'পূর্বের প্রাপ্য বকেয়া')
        : ($openingBal < 0
            ? $t('Previous Advance', 'পূর্বের অগ্রিম')
            : $t('Zero Balance', 'কোনো বকেয়া নেই'));

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Employee Salary Summary Memo', 'কর্মচারী মাসিক বেতন বিবরণী') }} - {{ $emp['name'] }} ({{ $displayMonth }})</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 28mm;
            margin-bottom: 24mm;
            margin-left: 11mm;
            margin-right: 11mm;
            margin-header: 6mm;
            margin-footer: 6mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 12px;
            line-height: 1.35;
            color: #1f2937;
            background: transparent;
        }
        table { border-collapse: collapse; width: 100%; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .bold { font-weight: bold; }
        .muted { color: #64748b; }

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
            border-bottom: 2px solid {{ $selectedColor }};
            height: 5px;
            font-size: 1pt;
            line-height: 1pt;
        }

        .info-table {
            width: 100%;
            margin-top: 4px;
            margin-bottom: 10px;
            font-size: 14px;
            border: none;
        }
        .info-table td {
            padding: 3px 2px;
            vertical-align: top;
            color: #1e293b;
            border: none;
        }

        .status-handwritten {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 13px;
                font-weight: bold;
            @else
                font-style: italic;
                font-size: 13px;
                font-weight: bold;
            @endif
            color: {{ $selectedColor }};
        }

        .section-title {
            font-size: 12px;
            font-weight: bold;
            color: {{ $selectedColor }};
            border: none;
            padding: 5px 2px 3px 2px;
            margin-top: 8px;
            margin-bottom: 2px;
        }

        table.summary-table,
        table.calc-table,
        table.pay-table,
        table.close-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
            margin-bottom: 8px;
        }
        table.summary-table td,
        table.calc-table td {
            padding: 3.5px 4px;
            border: none;
            color: #1f2937;
            vertical-align: middle;
        }
        table.pay-table thead th {
            color: #1e293b;
            font-weight: bold;
            padding: 4px 5px;
            border: 0.5px solid #cbd5e1;
        }
        table.pay-table tbody td {
            padding: 3.5px 5px;
            border: 0.5px solid #cbd5e1;
            color: #1f2937;
            vertical-align: middle;
        }
        table.close-table td {
            padding: 4px 4px;
            border: none;
            color: #1f2937;
            vertical-align: middle;
        }
        .row-subtotal td {
            font-weight: bold;
        }
        .row-total td {
            color: {{ $selectedColor }};
            font-weight: bold;
        }
        .pos { color: #15803d; font-weight: bold; }
        .neg { color: #b91c1c; font-weight: bold; }

        .status-banner {
            width: 100%;
            margin-top: 6px;
            border: none;
        }
        .status-banner td {
            padding: 8px 10px;
            vertical-align: middle;
            border: none;
        }

        .note-box {
            margin-top: 8px;
            padding: 4px 2px;
            border: none;
            font-size: 11px;
            color: #475569;
        }
        .sig-table { width: 100%; }
    </style>
</head>
<body>
    <htmlpageheader name="pageHeader">
        <table width="100%">
            <tr>
                <td style="width:12%; border:none;">&nbsp;</td>
                <td style="width:76%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? $t('Depot', 'ডিপো') }}</div>
                    <div class="report-title">{{ $t('Employee Salary Summary Memo', 'কর্মচারী মাসিক বেতন বিবরণী') }} — {{ $displayMonth }}</div>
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

    {{-- EMPLOYEE & PERIOD INFO --}}
    <table class="info-table">
        <tr>
            <td style="width:56%; text-align:left;">
                <strong>{{ $t('Employee Name:', 'কর্মচারীর নাম:') }}</strong> {{ $emp['name'] }}<br>
                <strong>{{ $t('Designation:', 'পদবি:') }}</strong> {{ $emp['designation'] ?? $t('N/A', 'প্রযোজ্য নয়') }}<br>
                <strong>{{ $t('Phone:', 'মোবাইল:') }}</strong> {{ $isBn && !empty($emp['phone']) ? PdfGenerator::toBnDigits($emp['phone']) : ($emp['phone'] ?: $t('N/A', 'প্রযোজ্য নয়')) }}<br>
                <strong>{{ $t('Joining Date:', 'যোগদানের তারিখ:') }}</strong> {{ $fmtDate($emp['joining_date'] ?? null) }}
            </td>
            <td style="width:44%; text-align:right;">
                <strong>{{ $t('Salary Month:', 'বেতনের মাস:') }}</strong> {{ $displayMonth }}<br>
                <strong>{{ $t('Salary Type:', 'বেতনের ধরন:') }}</strong>
                <span class="bold" style="color:{{ $selectedColor }};">
                    @if($isCommission)
                        {{ $t('Commission', 'কমিশন') }} ({{ $fmtNum($comm['commission_rate'] ?? 0) }}%)
                    @else
                        {{ $t('Fixed Salary', 'ফিক্সড বেতন') }}
                    @endif
                </span><br>
                <strong>{{ $t('Generated On:', 'প্রস্তুতির তারিখ:') }}</strong> {{ $generatedAt }}<br>
                <strong>{{ $t('Status:', 'অবস্থা:') }}</strong>
                <span class="status-handwritten">
                    @if($isPaidLocked)
                        {{ $t('Paid & Locked', 'পরিশোধিত ও লকড') }}
                    @elseif(!$isPreviewMemo || $summary['is_salary_generated'])
                        {{ $t('Generated (Snapshot)', 'জেনারেট হয়েছে (স্ন্যাপশট)') }}
                    @else
                        {{ $t('Preview (Not Generated)', 'প্রিভিউ (এখনো জেনারেট হয়নি)') }}
                    @endif
                </span><br>
                @if(!empty($depot->address))
                    <span class="muted" style="font-size:11px;">{{ $depot->address }}</span>
                @endif
            </td>
        </tr>
    </table>

    @if($isCommission)
        {{-- 1. COMMISSION SALES & COLLECTION SUMMARY --}}
        <div class="section-title">{{ $t('1. Commission Sales & Collection Summary', '১. কমিশন সেলস ও কালেকশন সারসংক্ষেপ') }}</div>
        <table class="summary-table">
            <tbody>
                <tr>
                    <td class="text-left" style="width:68%;">{{ $t('Gross Sales (Assigned to Employee)', 'মোট বিক্রি (Gross Sale)') }}</td>
                    <td class="text-right bold" style="width:32%;">{{ $fmtMoney($comm['gross_sale'] ?? 0) }}</td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('Less: Sales Returns', 'বিয়োগ: সেলস রিটার্ন') }}</td>
                    <td class="text-right neg">-{{ $fmtMoney($comm['sales_return'] ?? 0) }}</td>
                </tr>
                <tr class="row-subtotal">
                    <td class="text-left">
                        {{ $t('Net Sales', 'নিট বিক্রি (Net Sale)') }}
                        @if(!empty($comm['negative_net_sale_warning']))
                            <span class="neg">({{ $t('Negative Net Sale — Review Required', 'নেগেটিভ নিট সেল — পর্যালোচনা প্রয়োজন') }})</span>
                        @endif
                    </td>
                    <td class="text-right {{ ($comm['net_sale'] ?? 0) < 0 ? 'neg' : 'bold' }}">{{ $fmtMoney($comm['net_sale'] ?? 0) }}</td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('Commission Rate', 'কমিশন হার') }}</td>
                    <td class="text-right bold">{{ $fmtNum($comm['commission_rate'] ?? 0) }}%</td>
                </tr>
                <tr class="row-subtotal">
                    <td class="text-left">{{ $t('Earned Commission', 'অর্জিত কমিশন') }}</td>
                    <td class="text-right pos">{{ $fmtMoney($comm['calculated_salary'] ?? 0) }}</td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('Commission Adjustments (Closed Month Overrides)', 'কমিশন অ্যাডজাস্টমেন্ট (পূর্ববর্তী মাসের সমন্বয়)') }}</td>
                    <td class="text-right {{ ($comm['commission_adjustment'] ?? 0) > 0 ? 'pos' : (($comm['commission_adjustment'] ?? 0) < 0 ? 'neg' : 'muted') }}">
                        {{ ($comm['commission_adjustment'] ?? 0) > 0 ? '+' : '' }}{{ $fmtMoney($comm['commission_adjustment'] ?? 0) }}
                    </td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('TA/DA Allowance Added', 'যোগকৃত টিএ/ডিএ ভাতা') }}</td>
                    <td class="text-right {{ ($comm['ta_da_amount'] ?? 0) > 0 ? 'pos' : 'muted' }}">{{ $fmtMoney($comm['ta_da_amount'] ?? 0) }}</td>
                </tr>
                <tr class="row-total">
                    <td class="text-left">{{ $t('Total Payable (Commission + Adj + TA/DA)', 'এ মাসের মোট প্রাপ্য') }}</td>
                    <td class="text-right">{{ $fmtMoney(($comm['calculated_salary'] ?? 0) + ($comm['commission_adjustment'] ?? 0) + ($comm['ta_da_amount'] ?? 0)) }}</td>
                </tr>
            </tbody>
        </table>

        @if($commAdjs->isNotEmpty())
            <table class="pay-table" style="margin-bottom:8px;">
                <thead>
                    <tr>
                        <th class="text-left" style="width:20%;">{{ $t('Source Month', 'মূল মাস') }}</th>
                        <th class="text-left" style="width:22%;">{{ $t('Invoice Ref', 'ইনভয়েস নং') }}</th>
                        <th class="text-left" style="width:38%;">{{ $t('Reason', 'কারণ') }}</th>
                        <th class="text-right" style="width:20%;">{{ $t('Adjustment', 'সমন্বয়') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($commAdjs as $adj)
                        <tr>
                            <td class="text-left">{{ $adj->source_month }}</td>
                            <td class="text-left bold">{{ $adj->invoice_no }}</td>
                            <td class="text-left">{{ $adj->reason }}</td>
                            <td class="text-right {{ $adj->adjustment_amount >= 0 ? 'pos' : 'neg' }}">
                                {{ $adj->adjustment_amount >= 0 ? '+' : '' }}{{ $fmtMoney($adj->adjustment_amount) }}
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        @endif

        {{-- 2. COLLECTION MIX & EFFICIENCY --}}
        <div class="section-title">{{ $t('2. Collection Payment Mix & Efficiency', '২. কালেকশন মাধ্যম ও এফিসিয়েন্সি') }}</div>
        <table class="pay-table">
            <thead>
                <tr>
                    <th class="text-left" style="width:45%;">{{ $t('Collection Method', 'কালেকশন মাধ্যম') }}</th>
                    <th class="text-right" style="width:30%;">{{ $t('Amount (BDT)', 'পরিমাণ (৳)') }}</th>
                    <th class="text-right" style="width:25%;">{{ $t('Share (%)', 'অংশ (%)') }}</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="text-left">{{ $t('Cash', 'ক্যাশ') }}</td>
                    <td class="text-right">{{ $fmtMoney($colBreak['cash'] ?? 0) }}</td>
                    <td class="text-right">{{ $fmtNum($colBreak['cash_pct'] ?? 0) }}%</td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('Mobile Bank', 'মোবাইল ব্যাংক') }}</td>
                    <td class="text-right">{{ $fmtMoney($colBreak['mobile_bank'] ?? 0) }}</td>
                    <td class="text-right">{{ $fmtNum($colBreak['mobile_bank_pct'] ?? 0) }}%</td>
                </tr>
                <tr>
                    <td class="text-left">{{ $t('Corporate Bank', 'কর্পোরেট ব্যাংক') }}</td>
                    <td class="text-right">{{ $fmtMoney($colBreak['corporate_bank'] ?? 0) }}</td>
                    <td class="text-right">{{ $fmtNum($colBreak['corporate_bank_pct'] ?? 0) }}%</td>
                </tr>
                @if(($colBreak['unspecified'] ?? 0) > 0)
                    <tr>
                        <td class="text-left muted">{{ $t('Legacy / Unspecified', 'অনির্ধারিত (পুরোনো)') }}</td>
                        <td class="text-right muted">{{ $fmtMoney($colBreak['unspecified'] ?? 0) }}</td>
                        <td class="text-right muted">{{ $fmtNum($colBreak['unspecified_pct'] ?? 0) }}%</td>
                    </tr>
                @endif
                <tr class="row-total">
                    <td class="text-left">{{ $t('Total Collection', 'মোট কালেকশন') }}</td>
                    <td class="text-right">{{ $fmtMoney($colBreak['total'] ?? 0) }}</td>
                    <td class="text-right">
                        <span style="color:{{ $effColor }};">
                            {{ $comm['collection_efficiency_pct'] !== null ? $fmtNum($comm['collection_efficiency_pct']) . '%' : $t('N/A', 'N/A') }}
                            ({{ $effLabel }}@if(!empty($comm['is_excess_recovery'])) — {{ $t('Excess Recovery', 'অতিরিক্ত আদায়') }}@endif)
                        </span>
                    </td>
                </tr>
            </tbody>
        </table>
    @else
    {{-- 1. SALARY & ATTENDANCE OVERVIEW --}}
    <div class="section-title">{{ $t('1. Basic Salary & Attendance Summary', '১. মূল বেতন ও হাজিরার সারসংক্ষেপ') }}</div>
    <table class="summary-table">
        <tbody>
            <tr>
                <td class="text-left" style="width:68%;">{{ $t('Basic Monthly Salary', 'মূল মাসিক বেতন') }}</td>
                <td class="text-right bold" style="width:32%;">{{ $fmtMoney($calc['base_salary']) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Daily Rate (Basic ÷ 30)', 'দৈনিক হার (মূল বেতন ÷ ৩০)') }}</td>
                <td class="text-right bold">{{ $fmtMoney($calc['daily_rate']) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Regular Days Present (Sat–Thu)', 'সাধারণ উপস্থিত দিন (শনি–বৃহঃ)') }}</td>
                <td class="text-right">{{ $fmtNum($calc['regular_present_days'] ?? 0) }} {{ $t('Day(s)', 'দিন') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Half Days (Sat–Thu)', 'অর্ধদিবস উপস্থিত (শনি–বৃহঃ)') }}</td>
                <td class="text-right">{{ $fmtNum($calc['regular_half_days'] ?? 0) }} {{ $t('Day(s)', 'দিন') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Regular Days Absent (Sat–Thu)', 'সাধারণ অনুপস্থিত দিন (শনি–বৃহঃ)') }}</td>
                <td class="text-right">{{ $fmtNum($calc['regular_absent_count'] ?? 0) }} {{ $t('Day(s)', 'দিন') }}</td>
            </tr>
            <tr>
                <td class="text-left">
                    {{ $t('Friday Duty Present', 'শুক্রবার উপস্থিত দিন') }}
                    <span class="muted">
                        ({{ $t('Worked', 'সম্পন্ন') }}: {{ $fmtNum($calc['worked_fridays']) }} / {{ $t('Mandatory', 'বাধ্যতামূলক') }}: {{ $fmtNum($calc['mandatory_fridays']) }})
                    </span>
                </td>
                <td class="text-right">
                    {{ $fmtNum($calc['friday_present_days'] ?? 0) }} {{ $t('Day(s)', 'দিন') }}
                    @if(($calc['friday_half_days'] ?? 0) > 0)
                        <span class="muted">(+{{ $fmtNum($calc['friday_half_days']) }} {{ $t('Half', 'অর্ধ') }})</span>
                    @endif
                </td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Friday Absent Days', 'শুক্রবার অনুপস্থিত দিন') }}</td>
                <td class="text-right">{{ $fmtNum($calc['friday_absent_days'] ?? 0) }} {{ $t('Day(s)', 'দিন') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('TA/DA Allowance Added', 'যোগকৃত টিএ/ডিএ ভাতা') }}</td>
                <td class="text-right {{ $summary['ta_da_generated'] > 0 ? 'pos' : 'bold' }}">
                    {{ $fmtMoney($summary['ta_da_generated']) }}
                </td>
            </tr>
        </tbody>
    </table>

    {{-- 2. SALARY CALCULATION --}}
    <div class="section-title">{{ $t('2. Salary Calculation', '২. বেতন হিসাব') }}</div>
    <table class="calc-table">
        <tbody>
            <tr>
                <td class="text-left" style="width:68%;">{{ $t('Basic Monthly Salary', 'মূল মাসিক বেতন') }}</td>
                <td class="text-right bold" style="width:32%;">{{ $fmtMoney($calc['base_salary']) }}</td>
            </tr>
            <tr>
                <td class="text-left">
                    {{ $t('Add: Extra Friday Duty Bonus', 'যোগ: অতিরিক্ত শুক্রবার ডিউটি বোনাস') }}
                    @if($calc['friday_diff'] > 0)
                        <span class="muted">(+{{ $fmtNum($calc['friday_diff']) }} {{ $t('day', 'দিন') }})</span>
                    @endif
                </td>
                <td class="text-right {{ $calc['friday_bonus'] > 0 ? 'pos' : 'muted' }}">
                    {{ $calc['friday_bonus'] > 0 ? '+' : '' }}{{ $fmtMoney($calc['friday_bonus']) }}
                </td>
            </tr>
            <tr>
                <td class="text-left">
                    {{ $t('Less: Missed Mandatory Friday Deduction', 'বিয়োগ: বাধ্যতামূলক শুক্রবার ঘাটতি কর্তন') }}
                    @if($calc['friday_diff'] < 0)
                        <span class="muted">({{ $fmtNum(abs($calc['friday_diff'])) }} {{ $t('day', 'দিন') }})</span>
                    @endif
                </td>
                <td class="text-right {{ $calc['friday_deduction'] > 0 ? 'neg' : 'muted' }}">
                    {{ $calc['friday_deduction'] > 0 ? '-' : '' }}{{ $fmtMoney($calc['friday_deduction']) }}
                </td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Less: Regular Absence / Half-Day Deduction', 'বিয়োগ: সাধারণ অনুপস্থিতি / অর্ধদিবস কর্তন') }}</td>
                <td class="text-right {{ $calc['regular_deduction'] > 0 ? 'neg' : 'muted' }}">
                    {{ $calc['regular_deduction'] > 0 ? '-' : '' }}{{ $fmtMoney($calc['regular_deduction']) }}
                </td>
            </tr>
            <tr class="row-subtotal">
                <td class="text-left">{{ $t('Net Earned Salary', 'নিট অর্জিত বেতন') }}</td>
                <td class="text-right">{{ $fmtMoney($summary['effective_earned_salary']) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Add: TA/DA Allowance Generated', 'যোগ: টিএ/ডিএ ভাতা জেনারেট') }}</td>
                <td class="text-right {{ $summary['ta_da_generated'] > 0 ? 'pos' : 'muted' }}">
                    {{ $summary['ta_da_generated'] > 0 ? '+' : '' }}{{ $fmtMoney($summary['ta_da_generated']) }}
                </td>
            </tr>
            <tr class="row-total">
                <td class="text-left">{{ $t('Total Payable for This Month (Salary + TA/DA)', 'এ মাসের মোট প্রাপ্য (বেতন + টিএ/ডিএ)') }}</td>
                <td class="text-right">{{ $fmtMoney($summary['total_payable_month']) }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 3. PAYMENT & ADVANCE HISTORY --}}
    <div class="section-title">{{ $t('3. Payment & Advance History', '৩. পেমেন্ট ও অগ্রিম প্রদানের বিবরণ') }}</div>
    <table class="pay-table">
        <thead>
            <tr>
                <th class="text-center" style="width:7%;">{{ $t('SL', 'ক্রমিক') }}</th>
                <th class="text-center" style="width:16%;">{{ $t('Date', 'তারিখ') }}</th>
                <th class="text-left" style="width:24%;">{{ $t('Payment Type', 'পেমেন্টের ধরন') }}</th>
                <th class="text-left" style="width:33%;">{{ $t('Remarks / Note', 'মন্তব্য / বিবরণ') }}</th>
                <th class="text-right" style="width:20%;">{{ $t('Amount (BDT)', 'পরিমাণ (৳)') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse($payments as $idx => $pay)
                <tr>
                    <td class="text-center">{{ $isBn ? PdfGenerator::toBnDigits($idx + 1) : ($idx + 1) }}</td>
                    <td class="text-center">{{ $fmtDate($pay->payment_date) }}</td>
                    <td class="text-left bold">{{ $paymentTypeLabel($pay->payment_type) }}</td>
                    <td class="text-left">{{ $pay->note ?: '-' }}</td>
                    <td class="text-right bold">{{ $fmtMoney($pay->net_salary) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" class="text-center muted" style="padding:8px;">
                        {{ $t('No payments or advances recorded for this month.', 'এ মাসে কোনো পেমেন্ট বা অগ্রিম এন্ট্রি পাওয়া যায়নি।') }}
                    </td>
                </tr>
            @endforelse
            <tr class="row-total">
                <td colspan="4" class="text-right">{{ $t('Total Paid / Advance in This Month', 'এ মাসে মোট পরিশোধ ও অগ্রিম প্রদান') }}</td>
                <td class="text-right">{{ $fmtMoney($summary['total_paid_month']) }}</td>
            </tr>
        </tbody>
    </table>

    {{-- 4. FINAL BALANCE (ONLY BORDERED TABLE) --}}
    <div class="section-title">{{ $t('4. Final Balance Reconciliation', '৪. চূড়ান্ত হিসাব সমন্বয় ও স্থিতি') }}</div>
    <table class="close-table">
        <tbody>
            <tr>
                <td class="text-right" style="width:68%;">
                    {{ $isBn ? "মাসের শুরুর ব্যালেন্স ({$displayMonth}-এর আগে)" : "Opening Balance (Before {$displayMonth})" }}
                    <span class="muted">— {{ $openingLabel }}</span>
                </td>
                <td class="text-right bold" style="width:32%; color:{{ $openingBal > 0 ? '#b91c1c' : ($openingBal < 0 ? '#15803d' : '#1f2937') }};">
                    {{ $openingBal > 0 ? '+' : ($openingBal < 0 ? '-' : '') }}{{ $fmtMoney(abs($openingBal)) }}
                </td>
            </tr>
            <tr>
                <td class="text-right">{{ $t('Add: Total Earned Salary & TA/DA (This Month)', 'যোগ: এ মাসের মোট অর্জিত বেতন ও টিএ/ডিএ') }}</td>
                <td class="text-right {{ $summary['total_payable_month'] > 0 ? 'pos' : 'muted' }}">
                    {{ $summary['total_payable_month'] > 0 ? '+' : '' }}{{ $fmtMoney($summary['total_payable_month']) }}
                </td>
            </tr>
            <tr>
                <td class="text-right">{{ $t('Less: Total Paid / Advance (This Month)', 'বিয়োগ: এ মাসে মোট পরিশোধ ও অগ্রিম প্রদান') }}</td>
                <td class="text-right {{ $summary['total_paid_month'] > 0 ? 'neg' : 'muted' }}">
                    {{ $summary['total_paid_month'] > 0 ? '-' : '' }}{{ $fmtMoney($summary['total_paid_month']) }}
                </td>
            </tr>
            <tr class="row-subtotal">
                <td class="text-right">
                    {{ $t('This Month Net Difference', 'এ মাসের নিট পার্থক্য') }}
                    <span class="muted">
                        ({{ $monthDiff > 0 ? $t('Payable', 'প্রদেয়') : ($monthDiff < 0 ? $t('Advance', 'অগ্রিম') : $t('Settled', 'সমন্বিত')) }})
                    </span>
                </td>
                <td class="text-right" style="color:{{ $monthDiff > 0 ? '#b91c1c' : ($monthDiff < 0 ? '#15803d' : '#1e293b') }};">
                    {{ $monthDiff > 0 ? '+' : ($monthDiff < 0 ? '-' : '') }}{{ $fmtMoney(abs($monthDiff)) }}
                </td>
            </tr>
        </tbody>
    </table>

    <table class="status-banner">
        <tr>
            <td class="text-left" style="width:65%;">
                <div style="font-size:11px; color:#475569; font-weight:bold;">
                    {{ $isBn ? "চূড়ান্ত স্থিতি ({$displayMonth} শেষে)" : "Overall Closing Balance Status (End of {$displayMonth})" }}
                </div>
                <div style="font-size:14px; font-weight:bold; color:{{ $closingColor }}; margin-top:2px;">
                    {{ $closingText }}
                </div>
            </td>
            <td class="text-right" style="width:35%; font-size:18px; font-weight:bold; color:{{ $closingColor }};">
                ৳{{ $fmtMoney(abs($closingBal)) }}
            </td>
        </tr>
    </table>

    <div class="note-box">
        <strong>{{ $t('Accounting Note (Employee Payable View):', 'হিসাব নোট (বেতন প্রাপ্য দৃষ্টিকোণ):') }}</strong>
        @if(!$isBn)
            This memo shows the final settlement amount owed <strong>to</strong> the employee (<strong>Net Payable</strong> = salary owed by depot; <strong>Advance Remaining</strong> = excess advance received by employee, adjustable against future salary). Note: on the unified depot-perspective Ledger &amp; Due Report, Payable to employee is shown as <strong>(-)</strong> and Advance given by depot is shown as <strong>(+)</strong>.
        @else
            এই মেমোতে কর্মচারীর চূড়ান্ত প্রাপ্য দেখানো হয়েছে (<strong>কর্মচারীর প্রাপ্য বকেয়া</strong> = ডিপো বেতন দেবে; <strong>অগ্রিম অবশিষ্ট</strong> = কর্মচারী বেশি অগ্রিম নিয়েছেন, পরবর্তী বেতনে সমন্বয়যোগ্য)। নোট: ইউনিফাইড ডিপো-ভিউ লেজার ও বাকি রিপোর্টে ডিপোকে যা দিতে হবে তা <strong>(-)</strong> এবং অগ্রিম দেওয়া (ডিপোর পাওনা) <strong>(+)</strong> হিসেবে দেখানো হয়।
        @endif
    </div>

    @if($isCommission)
        {{-- SALE & RETURN HISTORY (CHUNKED) --}}
        <div class="section-title" style="margin-top:12px;">{{ $t('5. Sale & Return History', '৫. সেল ও রিটার্ন হিস্টোরি') }}</div>
        @if($srHistory->isEmpty())
            <div class="muted" style="padding:6px 2px; font-size:11px;">{{ $t('No sales or returns recorded for this month.', 'এ মাসে কোনো সেল বা রিটার্ন নেই।') }}</div>
        @else
            @foreach($srHistory->chunk(30) as $chunkIdx => $chunk)
                <div class="page-break-chunk">
                    <table class="pay-table">
                        <thead>
                            <tr>
                                <th class="text-center" style="width:14%;">{{ $t('Date', 'তারিখ') }}</th>
                                <th class="text-left" style="width:20%;">{{ $t('Invoice / Return No', 'ইনভয়েস / রিটার্ন নং') }}</th>
                                <th class="text-left" style="width:34%;">{{ $t('Customer', 'কাস্টমার') }}</th>
                                <th class="text-center" style="width:14%;">{{ $t('Type', 'ধরন') }}</th>
                                <th class="text-right" style="width:18%;">{{ $t('Amount (BDT)', 'পরিমাণ (৳)') }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($chunk as $item)
                                <tr>
                                    <td class="text-center">{{ $fmtDate($item['date']) }}</td>
                                    <td class="text-left bold">{{ $item['reference_no'] }}</td>
                                    <td class="text-left">{{ $item['customer_name'] }}</td>
                                    <td class="text-center" style="color:{{ $item['entry_type'] === 'return' ? '#b91c1c' : '#15803d' }};">
                                        {{ $item['entry_type'] === 'return' ? $t('Return', 'রিটার্ন') : $t('Sale', 'সেল') }}
                                    </td>
                                    <td class="text-right bold" style="color:{{ $item['amount'] < 0 ? '#b91c1c' : '#1f2937' }};">
                                        {{ $item['amount'] < 0 ? '-' : '' }}{{ $fmtMoney(abs($item['amount'])) }}
                                    </td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
            @endforeach
        @endif

        {{-- COLLECTION HISTORY (CHUNKED) --}}
        <div class="section-title" style="margin-top:12px;">{{ $t('6. Collection History', '৬. কালেকশন হিস্টোরি') }}</div>
        @if($colHistory->isEmpty())
            <div class="muted" style="padding:6px 2px; font-size:11px;">{{ $t('No collections recorded for this month.', 'এ মাসে কোনো কালেকশন নেই।') }}</div>
        @else
            @foreach($colHistory->chunk(30) as $chunk)
                <div class="page-break-chunk">
                    <table class="pay-table">
                        <thead>
                            <tr>
                                <th class="text-center" style="width:14%;">{{ $t('Date', 'তারিখ') }}</th>
                                <th class="text-left" style="width:20%;">{{ $t('Reference No', 'রেফারেন্স নং') }}</th>
                                <th class="text-left" style="width:32%;">{{ $t('Customer', 'কাস্টমার') }}</th>
                                <th class="text-center" style="width:16%;">{{ $t('Method', 'মাধ্যম') }}</th>
                                <th class="text-right" style="width:18%;">{{ $t('Amount (BDT)', 'পরিমাণ (৳)') }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($chunk as $col)
                                <tr>
                                    <td class="text-center">{{ $fmtDate($col['date']) }}</td>
                                    <td class="text-left bold">{{ $col['reference_no'] }}</td>
                                    <td class="text-left">{{ $col['customer_name'] }}</td>
                                    <td class="text-center">{{ $methodLabel($col['method']) }}</td>
                                    <td class="text-right bold pos">{{ $fmtMoney($col['amount']) }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
            @endforeach
        @endif
    @endif
</body>
</html>
