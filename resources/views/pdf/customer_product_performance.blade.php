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
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.12 + 255 * 0.88);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.12 + 255 * 0.88);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.12 + 255 * 0.88);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $returnColor = '#991B1B';
    $returnHeaderBgTint = '#f3e3e3';

    $bigUnitLabel = $tv($bigUnit);
    $smallUnitLabel = $tv($smallUnit);
    $ppc = max((float) ($pcsPerCarton ?? ($product->pcs_per_carton ?? 1)), 1);

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Product Wise Customer Performance Report', 'প্রোডাক্ট ভিত্তিক কাস্টমার পারফরম্যান্স রিপোর্ট') }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 30mm;
            margin-bottom: 27mm;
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
            border-bottom: 2px solid {{ $selectedColor }};
            height: 6px;
            font-size: 1pt;
            line-height: 1pt;
        }

        .info-table { width: 100%; margin-bottom: 12px; font-size: 14px; }
        .info-table td { border: none; padding: 2px 0; vertical-align: top; line-height: 1.5; color: #334155; }

        .section-heading {
            font-size: 12px;
            font-weight: bold;
            color: {{ $selectedColor }};
            margin-top: 12px;
            margin-bottom: 5px;
        }
        table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 8.8pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 6px 5px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
            vertical-align: middle;
        }
        table.data-table.return-table thead th {
            background-color: {{ $returnHeaderBgTint }};
            color: {{ $returnColor }};
            border-bottom: 0.5px solid {{ $returnColor }};
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 5.5px 5px;
            text-align: center;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }

        .summary-table { width: 64%; margin-left: auto; border: 0.6px solid #cbd5e1; font-size: 8.9pt; margin-top: 12px; }
        .summary-table thead th {
            background-color: #f1f5f9;
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 5px 8px;
            border-bottom: 0.6px solid #cbd5e1;
        }
        .summary-table td { border-bottom: 0.5px solid #e2e8f0; padding: 5px 8px; color: #334155; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            font-size: 9.4pt;
            color: {{ $selectedColor }};
            padding: 6px 8px;
        }

        .sig-table { width: 100%; }
        .sig-line {
            border-top: 0.9px solid #475569;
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
                <td style="width:15%; border:none;">&nbsp;</td>
                <td style="width:70%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                    <div class="report-title">{{ $t('Product Wise Customer Performance Report', 'প্রোডাক্ট ভিত্তিক কাস্টমার পারফরম্যান্স রিপোর্ট') }}</div>
                </td>
                <td style="width:15%; vertical-align:middle; text-align:right; border:none;">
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
                <strong>{{ $t('Customer:', 'কাস্টমার:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $customer->organization_name }}</span> ({{ $bnNum($customer->phone) }})<br>
                <strong>{{ $t('Product:', 'প্রোডাক্ট:') }}</strong> {{ $product->name }} ({{ $bnNum($product->code) }})<br>
                <strong>{{ $t('Unit:', 'ইউনিট:') }}</strong> {{ $bnNum(1) }} {{ $bigUnitLabel }} = {{ $n($pcsPerCarton, 2) }} {{ $smallUnitLabel }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Period:', 'সময়কাল:') }}</strong> {{ $d($startDate, 'd-m-Y') }} &rarr; {{ $d($endDate, 'd-m-Y') }}<br>
                <strong>{{ $t('Generated:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}<br>
                <strong>{{ $t('By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    @php
        $salesRows = $rows->where('is_return', false)->values();
        $returnRows = $rows->where('is_return', true)->values();
    @endphp

    <div class="section-heading">{{ $t('Sales Transactions', 'বিক্রয় লেনদেন') }}</div>
    @if (count($salesRows) > 0)
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                    <th style="width:12%;">{{ $t('Date', 'তারিখ') }}</th>
                    <th style="width:21%;" class="text-left">{{ $t('Invoice No.', 'চালান নং') }}</th>
                    <th style="width:10%;" class="text-right">{{ $t('Qty', 'পরিমাণ') }} ({{ $bigUnitLabel }})</th>
                    <th style="width:10%;" class="text-right">{{ $t('Qty', 'পরিমাণ') }} ({{ $smallUnitLabel }})</th>
                    <th style="width:14%;" class="text-right">{{ $t('Price', 'দর') }} ({{ $bigUnitLabel }})</th>
                    <th style="width:13%;" class="text-right">{{ $t('Price', 'দর') }} ({{ $smallUnitLabel }})</th>
                    <th style="width:15%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($salesRows as $i => $row)
                    <tr class="{{ $i % 2 === 1 ? 'row-alt' : '' }}">
                        <td class="text-center muted">{{ $bnNum($i + 1) }}</td>
                        <td class="text-center">{{ $d($row->date, 'd-m-Y') }}</td>
                        <td class="text-left">{{ $bnNum($row->invoice_no) }}</td>
                        <td class="text-right">{{ $n(abs($row->quantity) / $ppc, 2) }}</td>
                        <td class="text-right">{{ $n(abs($row->quantity), 2) }}</td>
                        <td class="text-right">{{ $n($row->unit_price, 2) }}</td>
                        <td class="text-right">{{ $n($row->unit_price / $ppc, 2) }}</td>
                        <td class="text-right">{{ $n($row->total, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p class="muted" style="margin:4px 0 12px 0; font-style:italic; font-size:8.6pt;">
            {{ $t('No sales found for this period.', 'নির্বাচিত সময়ে কোনো বিক্রয় পাওয়া যায়নি।') }}
        </p>
    @endif

    <div class="section-heading" style="color:{{ $returnColor }};">{{ $t('Sales Return Transactions', 'বিক্রয় ফেরত লেনদেন') }}</div>
    @if (count($returnRows) > 0)
        <table class="data-table return-table">
            <thead>
                <tr>
                    <th style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                    <th style="width:12%;">{{ $t('Date', 'তারিখ') }}</th>
                    <th style="width:21%;" class="text-left">{{ $t('Return Invoice No.', 'ফেরত চালান নং') }}</th>
                    <th style="width:10%;" class="text-right">{{ $t('Qty', 'পরিমাণ') }} ({{ $bigUnitLabel }})</th>
                    <th style="width:10%;" class="text-right">{{ $t('Qty', 'পরিমাণ') }} ({{ $smallUnitLabel }})</th>
                    <th style="width:14%;" class="text-right">{{ $t('Price', 'দর') }} ({{ $bigUnitLabel }})</th>
                    <th style="width:13%;" class="text-right">{{ $t('Price', 'দর') }} ({{ $smallUnitLabel }})</th>
                    <th style="width:15%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($returnRows as $i => $row)
                    <tr class="{{ $i % 2 === 1 ? 'row-alt' : '' }}">
                        <td class="text-center muted">{{ $bnNum($i + 1) }}</td>
                        <td class="text-center">{{ $d($row->date, 'd-m-Y') }}</td>
                        <td class="text-left">{{ $bnNum($row->invoice_no) }}</td>
                        <td class="text-right">{{ $n(abs($row->quantity) / $ppc, 2) }}</td>
                        <td class="text-right">{{ $n(abs($row->quantity), 2) }}</td>
                        <td class="text-right">{{ $n($row->unit_price * $ppc, 2) }}</td>
                        <td class="text-right">{{ $n($row->unit_price, 2) }}</td>
                        <td class="text-right">{{ $n($row->total, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p class="muted" style="margin:4px 0 12px 0; font-style:italic; font-size:8.6pt;">
            {{ $t('No returns found for this period.', 'নির্বাচিত সময়ে কোনো ফেরত পাওয়া যায়নি।') }}
        </p>
    @endif

    <table class="summary-table">
        <thead>
            <tr>
                <th class="text-left" style="width:34%;">{{ $t('Description', 'বিবরণ') }}</th>
                <th class="text-right" style="width:20%;">{{ $t('Qty', 'পরিমাণ') }} ({{ $bigUnitLabel }})</th>
                <th class="text-right" style="width:20%;">{{ $t('Qty', 'পরিমাণ') }} ({{ $smallUnitLabel }})</th>
                <th class="text-right" style="width:26%;">{{ $t('Value', 'মূল্য') }}</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="text-left">{{ $t('Total Sale', 'মোট বিক্রয়') }}</td>
                <td class="text-right">{{ $n($totalSaleQty / $ppc, 2) }}</td>
                <td class="text-right">{{ $n($totalSaleQty, 2) }}</td>
                <td class="text-right">{{ $n($totalSaleValue, 2) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Total Return', 'মোট ফেরত') }}</td>
                <td class="text-right">{{ $n($totalReturnQty / $ppc, 2) }}</td>
                <td class="text-right">{{ $n($totalReturnQty, 2) }}</td>
                <td class="text-right">{{ $n($totalReturnValue, 2) }}</td>
            </tr>
            <tr class="summary-closing">
                <td class="text-left">{{ $t('Net Sale', 'নিট বিক্রয়') }}</td>
                <td class="text-right">{{ $n($netQty / $ppc, 2) }}</td>
                <td class="text-right">{{ $n($netQty, 2) }}</td>
                <td class="text-right">{{ $n($netValue, 2) }}</td>
            </tr>
        </tbody>
    </table>
</body>
</html>
