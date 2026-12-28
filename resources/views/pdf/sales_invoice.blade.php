@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $sale->depot->id ?? (auth()->user()?->depot_id ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    // Soft 12% tint of $selectedColor on white (mPDF-safe low-opacity header bg)
    $hex = ltrim($selectedColor, '#');
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.12 + 255 * 0.88);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.12 + 255 * 0.88);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.12 + 255 * 0.88);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $isEmployeeSale = !empty($sale->employee_id) && !$sale->customer_id;

    if ($isEmployeeSale) {
        $previousBalance = \App\Models\EmployeeLedger::where('employee_id', $sale->employee_id)
            ->where('depot_id', $sale->depot_id)
            ->where('id', '<', function ($query) use ($sale) {
                $query->select('id')->from('employee_ledgers')->where('reference_no', $sale->invoice_no)->limit(1);
            })
            ->selectRaw('COALESCE(SUM(credit), 0) - COALESCE(SUM(debit), 0) as balance')
            ->first()->balance ?? 0;
    } else {
        $previousBalance = \App\Models\CustomerLedger::where('customer_id', $sale->customer_id)
            ->where('id', '<', function ($query) use ($sale) {
                $query->select('id')->from('customer_ledgers')->where('reference_no', $sale->invoice_no)->limit(1);
            })
            ->selectRaw('SUM(credit - debit) as balance')
            ->first()->balance ?? 0;
    }

    $netOutstanding = $previousBalance - $sale->due_amount;

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Sales Invoice', 'বিক্রয় চালান') }} - {{ $sale->invoice_no }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 30mm;
            margin-bottom: 29mm;
            margin-left: 14mm;
            margin-right: 14mm;
            margin-header: 9mm;
            margin-footer: 8mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 12px;
            line-height: 1.4;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .primary-color { color: {{ $selectedColor }}; }
        .muted { color: #64748b; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        /* Header */
        .hdr-table { width: 100%; }
        .company-name {
            font-size: 24px;
            font-weight: bold;
            color: {{ $selectedColor }};
            line-height: 1.15;
            margin: 0;
        }
        .company-address {
            font-size: 14px;
            color: #475569;
            margin-top: 3px;
        }
        .inv-badge-cell {
            border: none;
            background-color: transparent;
            padding: 2px 0;
            text-align: right;
            vertical-align: middle;
        }
        .inv-badge-title {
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
            color: {{ $selectedColor }};
            line-height: 1.1;
        }
        .inv-badge-no {
            font-size: 14px;
            font-weight: bold;
            color: #0f172a;
            margin-top: 2px;
        }
        .hdr-rule-main {
            border-bottom: 2px solid {{ $selectedColor }};
            height: 6px;
            font-size: 1pt;
            line-height: 1pt;
        }

        /* Party & Meta Cards */
        .meta-wrap { width: 100%; margin-bottom: 12px; }
        .meta-card {
            border: none;
            background-color: transparent;
            padding: 2px 0;
            vertical-align: top;
        }
        .meta-heading {
            font-size: 7.8pt;
            font-weight: bold;
            color: {{ $selectedColor }};
            letter-spacing: {{ $isBn ? '0.1px' : '0.8px' }};
            padding-bottom: 2px;
            margin-bottom: 4px;
            border-bottom: none;
        }
        .party-name {
            font-size: 10pt;
            font-weight: bold;
            color: #0f172a;
            margin-bottom: 2px;
        }
        .party-line {
            font-size: 8.6pt;
            color: #334155;
            line-height: 1.45;
        }
        .kv-table { width: 100%; }
        .kv-table td {
            border: none;
            padding: 1.5px 0;
            font-size: 8.6pt;
            vertical-align: top;
        }
        .kv-label { color: #64748b; width: 42%; }
        .kv-value { color: #0f172a; font-weight: bold; text-align: right; width: 58%; }

        /* Items Table */
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 8.8pt;
        }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 6px 5px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom:0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
            vertical-align: middle;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 5.5px 5px;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-subtotal td {
            background-color: #f1f5f9;
            font-weight: bold;
            border-top: 0.5px solid #94a3b8;
            border-bottom: 0.6px solid #cbd5e1;
            color: #0f172a;
        }
        .row-discount td {
            background-color: #ffffff;
            font-weight: bold;
            color: #475569;
            border-bottom: 0.6px solid #cbd5e1;
        }
        .row-net td {
            background-color: #f8fafc;
            font-weight: bold;
            font-size: 9.5pt;
            color: {{ $selectedColor }};
            padding: 6.5px 5px;
        }

        /* Bottom Summary */
        .bottom-wrap { width: 100%; margin-top: 13px; }
        .info-box {
            border: none;
            background-color: transparent;
            padding: 2px 0;
            font-size: 8.7pt;
            color: #1e293b;
        }
        .info-box-label {
            font-size: 7.8pt;
            font-weight: bold;
            color: {{ $selectedColor }};
            letter-spacing: {{ $isBn ? '0.1px' : '0.6px' }};
            margin-bottom: 2px;
        }
        .summary-table { width: 100%; border: 0.6px solid #cbd5e1; }
        .summary-table thead th {
            background-color: #f1f5f9;
            color: {{ $selectedColor }};
            font-size: 8pt;
            font-weight: bold;
            letter-spacing: {{ $isBn ? '0.1px' : '0.6px' }};
            padding: 5px 8px;
            border-bottom: 0.8px solid #cbd5e1;
            text-align: left;
        }
        .summary-table tbody td {
            padding: 5px 8px;
            font-size: 8.9pt;
            border-bottom: 0.5px solid #e2e8f0;
            color: #334155;
        }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            font-size: 9.4pt;
            color: {{ $selectedColor }};
            padding: 6px 8px;
        }

        /* Footer */
        .footer-rule { padding-top: 12px; }
        .sig-table { width: 100%; }
        .sig-cell { width: 29%; text-align: center; vertical-align: bottom; border: none; }
        .sig-gap { width: 6.5%; border: none; }
        .sig-line {
            border-top: 0.9px solid #475569;
            padding-top: 4px;
            font-size: 8.4pt;
            font-weight: bold;
            color: #1e293b;
        }
        .footer-meta { width: 100%; margin-top: 7px; }
        .footer-meta td {
            border: none;
            font-size: 7.5pt;
            color: #64748b;
            padding: 0;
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
                <td style="width:66%; vertical-align:middle; border:none; padding-right:10px;">
                    <div class="company-name">{{ $sale->depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                    @if(!empty($sale->depot->address))
                        <div class="company-address">{{ $sale->depot->address }}</div>
                    @endif
                </td>
                <td style="width:34%; vertical-align:middle; border:none;">
                    <table style="width:100%;">
                        <tr>
                            <td class="inv-badge-cell">
                                @if(!empty($logoDataUri))
                                    <img src="{{ $logoDataUri }}" alt="Torvexpos" style="width:65px; height:65px;" />
                                @endif
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
        <div class="hdr-rule-main">&nbsp;</div>
    </htmlpageheader>

    <htmlpagefooter name="pageFooter">
        <div class="footer-rule">
            <table class="sig-table">
                <tr>
                    <td class="sig-cell"><div class="sig-line">{{ $t('Authorized By', 'অনুমোদিত স্বাক্ষর') }}</div></td>
                    <td class="sig-gap">&nbsp;</td>
                    <td class="sig-cell"><div class="sig-line">{{ $t('Delivered By', 'সরবরাহকারীর স্বাক্ষর') }}</div></td>
                    <td class="sig-gap">&nbsp;</td>
                    <td class="sig-cell"><div class="sig-line">{{ $t('Received By', 'গ্রহীতার স্বাক্ষর') }}</div></td>
                </tr>
            </table>
            <table class="footer-meta">
                <tr>
                    <td class="text-right" style="vertical-align:middle;">{{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}</td>
                </tr>
            </table>
        </div>
    </htmlpagefooter>

    <!-- PARTY & INVOICE META CARDS -->
    <table class="meta-wrap">
        <tr>
            <td class="meta-card" style="width:58%;">
             
                @if($isEmployeeSale && $sale->employee)
                    <div class="party-name">
                        {{ $sale->employee->name }}
                        <span style="font-size:11px; color:#64748b; font-weight:normal;">({{ $t('Employee Advance', 'কর্মচারী অগ্রিম') }})</span>
                    </div>
                    @if(!empty($sale->employee->designation))
                        <div class="party-line"><strong>{{ $t('Designation:', 'পদবি:') }}</strong> {{ $sale->employee->designation }}</div>
                    @endif
                    @if(!empty($sale->employee->phone))
                        <div class="party-line"><strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($sale->employee->phone) }}</div>
                    @endif
                    @if(!empty($sale->employee->email))
                        <div class="party-line"><strong>{{ $t('Email:', 'ইমেইল:') }}</strong> {{ $sale->employee->email }}</div>
                    @endif
                @elseif($sale->customer)
                    <div class="party-name">{{ $sale->customer->organization_name }}</div>
                    @if(!empty($sale->customer->address))
                        <div class="party-line"><strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $sale->customer->address }}</div>
                    @endif
                    @if(!empty($sale->customer->phone))
                        <div class="party-line"><strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($sale->customer->phone) }}</div>
                    @endif
                    @if(!empty($sale->customer->email))
                        <div class="party-line"><strong>{{ $t('Email:', 'ইমেইল:') }}</strong> {{ $sale->customer->email }}</div>
                    @endif
                @endif
            </td>
            <td style="width:3%; border:none;">&nbsp;</td>
            <td class="meta-card" style="width:39%;">
                <div class="inv-badge-title" style="margin-bottom:5px; text-align:right;">{{ $t('Sales Invoice', 'বিক্রয় চালান') }}</div>
                <table class="kv-table">
                    <tr>
                        <td class="kv-label">{{ $t('Invoice No', 'চালান নং') }}</td>
                        <td class="kv-value primary-color">{{ $bnNum($sale->invoice_no) }}</td>
                    </tr>
                    <tr>
                        <td class="kv-label">{{ $t('Date', 'তারিখ') }}</td>
                        <td class="kv-value">{{ $d($sale->date, 'd-m-Y') }}</td>
                    </tr>
                    <tr>
                        <td class="kv-label">{{ $t('Sold By', 'বিক্রেতা') }}</td>
                        <td class="kv-value">{{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- LINE ITEMS TABLE -->
    <table class="data-table">
        <thead>
            <tr>
                <th style="width:6%;">{{ $t('SL', 'ক্রমিক') }}</th>
                <th style="width:38%;" class="text-left">{{ $t('Product Description', 'পণ্যের বিবরণ') }}</th>
                <th style="width:8%;">{{ $t('Ctn', 'কার্টন') }}</th>
                <th style="width:8%;">{{ $t('Pcs', 'পিস') }}</th>
                <th style="width:7%;">{{ $t('Bonus', 'বোনাস') }}</th>
                <th style="width:10%;" class="text-right">{{ $t('Ctn Rate', 'কার্টন দর') }}</th>
                <th style="width:10%;" class="text-right">{{ $t('Pcs Rate', 'পিস দর') }}</th>
                <th style="width:13%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
            </tr>
        </thead>
        <tbody>
            @php
                $tQty = 0;
                $tCtn = 0;
                $tBonus = 0;
            @endphp
            @foreach ($sale->items as $index => $item)
                @php
                    $pcsPerCtn = $item->product->pcs_per_carton ?: 1;
                    $itemCtn = $item->quantity / $pcsPerCtn;
                    $tQty += $item->quantity;
                    $tCtn += $itemCtn;
                    $tBonus += $item->free_quantity;
                @endphp
                <tr class="{{ $index % 2 === 1 ? 'row-alt' : '' }}">
                    <td class="text-center muted">{{ $bnNum($index + 1) }}</td>
                    <td class="text-left">{{ $item->product->name }}</td>
                    <td class="text-center">{{ $n($itemCtn, 2) }}</td>
                    <td class="text-center">{{ $n($item->quantity, 0) }}</td>
                    <td class="text-center">{{ $n($item->free_quantity, 0) }}</td>
                    <td class="text-right">{{ $n($item->net_unit_price, 2) }}</td>
                    <td class="text-right">{{ $n($item->net_unit_price / $pcsPerCtn, 2) }}</td>
                    <td class="text-right">{{ $n($item->total_price, 2) }}</td>
                </tr>
            @endforeach

            <tr class="row-subtotal">
                <td colspan="2" class="text-right">{{ $t('Subtotal:', 'সাবটোটাল:') }}</td>
                <td class="text-center">{{ $n($tCtn, 2) }}</td>
                <td class="text-center">{{ $n($tQty, 0) }}</td>
                <td class="text-center">{{ $n($tBonus, 0) }}</td>
                <td colspan="2"></td>
                <td class="text-right">{{ $n($sale->subtotal_amount, 2) }}</td>
            </tr>
            <tr class="row-discount">
                <td colspan="7" class="text-right">{{ $t('Discount', 'ছাড়') }} ({{ $n($sale->discount_percent, 2) }}%):</td>
                <td class="text-right">-{{ $n($sale->discount_amount, 2) }}</td>
            </tr>
            <tr class="row-net">
                <td colspan="7" class="text-right">{{ $t('Net Payable Amount:', 'নিট প্রদেয় টাকা:') }}</td>
                <td class="text-right">{{ $n($sale->total_amount, 2) }}</td>
            </tr>
        </tbody>
    </table>

    <!-- WORDS, NOTE & ACCOUNT SUMMARY -->
    <table class="bottom-wrap">
        <tr>
            <td style="width:56%; vertical-align:top; border:none;">
                <table style="width:100%;">
                    <tr>
                        <td class="info-box">
                            <div class="info-box-label">{{ $t('AMOUNT IN WORDS', 'কথায়') }}</div>
                            <div>{{ $words((float) $sale->total_amount) }}</div>
                        </td>
                    </tr>
                </table>

                @if ($sale->note)
                    <table style="width:100%; margin-top:8px;">
                        <tr>
                            <td class="info-box">
                                <div class="info-box-label" style="color:#475569;">{{ $t('NOTE / REMARKS', 'নোট / বিবরণ') }}</div>
                                <div>{{ $sale->note }}</div>
                            </td>
                        </tr>
                    </table>
                @endif
            </td>
            <td style="width:4%; border:none;">&nbsp;</td>
            <td style="width:40%; vertical-align:top; border:none;">
                <table class="summary-table">
                    <thead>
                        <tr>
                            <th colspan="2">{{ $t('ACCOUNT SUMMARY', 'হিসাবের সারসংক্ষেপ') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td class="text-left" style="width:60%;">{{ $t('Previous Balance', 'পূর্ববর্তী ব্যালেন্স') }}</td>
                            <td class="text-right" style="width:40%;">{{ $n($previousBalance, 2) }}</td>
                        </tr>
                        <tr>
                            <td class="text-left">{{ $t('Current Invoice Due', 'বর্তমান চালানের বাকি') }}</td>
                            <td class="text-right">{{ $n($sale->due_amount, 2) }}</td>
                        </tr>
                        <tr class="summary-closing">
                            <td class="text-left">{{ $t('Outstanding Balance', 'মোট বকেয়া ব্যালেন্স') }}</td>
                            <td class="text-right">{{ $n($netOutstanding, 2) }}</td>
                        </tr>
                    </tbody>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
