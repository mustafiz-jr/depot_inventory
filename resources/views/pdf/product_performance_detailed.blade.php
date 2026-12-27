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
    $ppc = max($product->pcs_per_carton ?? 1, 1);

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Product Performance (Detailed)', 'প্রোডাক্ট পারফরম্যান্স রিপোর্ট (বিস্তারিত)') }}</title>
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
            line-height: 1.38;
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

        .sub-heading { font-size: 9pt; font-weight: bold; margin: 10px 0 3px 0; color: {{ $selectedColor }}; }
        .sub-heading-return { font-size: 9pt; font-weight: bold; margin: 10px 0 3px 0; color: {{ $returnColor }}; }
        .customer-title {
            font-size: 9pt;
            font-weight: bold;
            margin-top: 10px;
            padding: 3px 0;
            color: {{ $selectedColor }};
            border-bottom: 0.6px solid {{ $selectedColor }};
        }

        table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 8.5pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 5px 4px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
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
            padding: 4.5px 4px;
            text-align: center;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-subtotal td { background-color: #f1f5f9; font-weight: bold; color: #0f172a; }

        .summary-table { width: 58%; margin-left: auto; border: 0.6px solid #cbd5e1; font-size: 8.8pt; margin-top: 14px; }
        .summary-table td { border-bottom: 0.5px solid #e2e8f0; padding: 5px 8px; color: #334155; }
        .summary-subtotal td { background-color: #f1f5f9; font-weight: bold; color: #0f172a; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            font-size: 9.2pt;
            padding: 6px 8px;
        }
        .profit { color: #15803d; font-weight: bold; }
        .loss { color: #991B1B; font-weight: bold; }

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
                    <div class="report-title">{{ $t('Product Performance (Detailed)', 'প্রোডাক্ট পারফরম্যান্স রিপোর্ট (বিস্তারিত)') }}</div>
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
                <strong>{{ $t('Product:', 'প্রোডাক্ট:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $product->name }}</span> ({{ $bnNum($product->code) }})<br>
                <strong>{{ $t('Supplier:', 'সাপ্লায়ার:') }}</strong> {{ $product->supplier->company_name ?? $t('N/A', 'প্রযোজ্য নয়') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Period:', 'সময়কাল:') }}</strong>
                {{ $startDate ? $d($startDate, 'd-m-Y') : $t('All', 'সব') }} {{ $t('to', 'থেকে') }}
                {{ $endDate ? $d($endDate, 'd-m-Y') : $t('All', 'সব') }}<br>
                <strong>{{ $t('Generated:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}
            </td>
        </tr>
    </table>

    <div class="sub-heading">{{ $t('Purchase Transactions', 'ক্রয় লেনদেন') }}</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width:15%;">{{ $t('Date', 'তারিখ') }}</th>
                <th style="width:20%;" class="text-left">{{ $t('Invoice No', 'চালান নং') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse($purchaseItems as $idx => $pi)
                <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                    <td>{{ $d($pi->purchase->date, 'd-m-Y') }}</td>
                    <td class="text-left">{{ $bnNum($pi->purchase->invoice_no) }}</td>
                    <td class="text-right">{{ $n($pi->quantity / $ppc, 2) }}</td>
                    <td class="text-right">{{ $n($pi->quantity, 2) }}</td>
                    <td class="text-right">{{ $n($pi->net_unit_price / $ppc, 2) }}</td>
                    <td class="text-right">{{ $n($pi->total_price, 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="6" class="muted" style="font-style:italic;">{{ $t('No purchases found.', 'কোনো ক্রয় পাওয়া যায়নি।') }}</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="sub-heading-return">{{ $t('Purchase Returns', 'ক্রয় ফেরত') }}</div>
    <table class="data-table return-table">
        <thead>
            <tr>
                <th style="width:15%;">{{ $t('Date', 'তারিখ') }}</th>
                <th style="width:20%;" class="text-left">{{ $t('Return Invoice', 'ফেরত চালান') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse($purchaseReturnItems as $idx => $pri)
                <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                    <td>{{ $d($pri->purchaseReturn->date, 'd-m-Y') }}</td>
                    <td class="text-left">{{ $bnNum($pri->purchaseReturn->invoice_no) }}</td>
                    <td class="text-right">{{ $n($pri->quantity / $ppc, 2) }}</td>
                    <td class="text-right">{{ $n($pri->quantity, 2) }}</td>
                    <td class="text-right">{{ $n($pri->unit_price, 2) }}</td>
                    <td class="text-right">{{ $n($pri->total_price, 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="6" class="muted" style="font-style:italic;">{{ $t('No purchase returns found.', 'কোনো ক্রয় ফেরত পাওয়া যায়নি।') }}</td></tr>
            @endforelse
        </tbody>
    </table>

    @foreach ($salesByCustomer as $custId => $custData)
        <div class="customer-title">
            {{ $t('Customer:', 'কাস্টমার:') }} {{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}
        </div>
        <table class="data-table" style="margin-top:4px;">
            <thead>
                <tr>
                    <th style="width:15%;">{{ $t('Date', 'তারিখ') }}</th>
                    <th style="width:20%;" class="text-left">{{ $t('Invoice No', 'চালান নং') }}</th>
                    <th style="width:15%;" class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                    <th style="width:15%;" class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                    <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                    <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($custData['invoices'] as $idx => $inv)
                    <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                        <td>{{ $d($inv->date, 'd-m-Y') }}</td>
                        <td class="text-left">{{ $bnNum($inv->invoice_no) }}</td>
                        <td class="text-right">{{ $n($inv->quantity / $ppc, 2) }}</td>
                        <td class="text-right">{{ $n($inv->quantity, 2) }}</td>
                        <td class="text-right">{{ $n($inv->unit_price / $ppc, 2) }}</td>
                        <td class="text-right">{{ $n($inv->total_price, 2) }}</td>
                    </tr>
                @endforeach
                <tr class="row-subtotal">
                    <td colspan="3" class="text-right">{{ $t('Total Sales to this Customer:', 'এই কাস্টমারের কাছে মোট বিক্রয়:') }}</td>
                    <td class="text-right">{{ $n($custData['total_qty'], 2) }} {{ $t('Pcs', 'পিস') }}</td>
                    <td></td>
                    <td class="text-right">{{ $n($custData['total_amount'], 2) }}</td>
                </tr>
            </tbody>
        </table>

        @if (isset($salesReturnsByCustomer[$custId]))
            <table class="data-table return-table" style="margin-top:3px;">
                <thead>
                    <tr>
                        <th style="width:15%;">{{ $t('Return Date', 'ফেরতের তারিখ') }}</th>
                        <th style="width:20%;" class="text-left">{{ $t('Return Invoice', 'ফেরত চালান') }}</th>
                        <th style="width:15%;" class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                        <th style="width:15%;" class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                        <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                        <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($salesReturnsByCustomer[$custId]['returns'] as $idx => $ret)
                        <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                            <td>{{ $d($ret->date, 'd-m-Y') }}</td>
                            <td class="text-left">{{ $bnNum($ret->return_invoice_no) }}</td>
                            <td class="text-right">{{ $n($ret->quantity / $ppc, 2) }}</td>
                            <td class="text-right">{{ $n($ret->quantity, 2) }}</td>
                            <td class="text-right">{{ $n($ret->unit_price, 2) }}</td>
                            <td class="text-right">{{ $n($ret->total_price, 2) }}</td>
                        </tr>
                    @endforeach
                    <tr class="row-subtotal">
                        <td colspan="3" class="text-right">{{ $t('Total Returns from this Customer:', 'এই কাস্টমারের থেকে মোট ফেরত:') }}</td>
                        <td class="text-right">{{ $n($salesReturnsByCustomer[$custId]['total_qty'], 2) }} {{ $t('Pcs', 'পিস') }}</td>
                        <td></td>
                        <td class="text-right">{{ $n($salesReturnsByCustomer[$custId]['total_amount'], 2) }}</td>
                    </tr>
                </tbody>
            </table>
        @endif
    @endforeach

    @if (empty($salesByCustomer))
        <div style="text-align:center; margin-top:18px; border:1px dashed #cbd5e1; padding:14px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No sales records found for this product.', 'এই প্রোডাক্টের কোনো বিক্রয় তথ্য পাওয়া যায়নি।') }}
            </span>
        </div>
    @endif

    <table class="summary-table">
        <tr>
            <td class="text-left" style="width:55%;">{{ $t('Total Purchase (Gross)', 'মোট ক্রয়') }}</td>
            <td class="text-right" style="width:45%;">{{ $n($totals['totalPurchaseQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['totalPurchaseAmount'] ?? 0, 2) }}</td>
        </tr>
        <tr>
            <td class="text-left">{{ $t('Total Purchase Return', 'মোট ক্রয় ফেরত') }}</td>
            <td class="text-right">- {{ $n($totals['totalPurchaseReturnQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['totalPurchaseReturnAmount'] ?? 0, 2) }}</td>
        </tr>
        <tr class="summary-subtotal">
            <td class="text-left">{{ $t('Net Purchase (After Returns)', 'নিট ক্রয় (ফেরতের পর)') }}</td>
            <td class="text-right">{{ $n($totals['netPurchasedQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['netPurchasedAmount'] ?? 0, 2) }}</td>
        </tr>
        <tr>
            <td class="text-left">{{ $t('Total Sale (Gross)', 'মোট বিক্রয়') }}</td>
            <td class="text-right">{{ $n($totals['totalSaleQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['totalSaleAmount'] ?? 0, 2) }}</td>
        </tr>
        <tr>
            <td class="text-left">{{ $t('Total Sale Return', 'মোট বিক্রয় ফেরত') }}</td>
            <td class="text-right">- {{ $n($totals['totalSaleReturnQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['totalSaleReturnAmount'] ?? 0, 2) }}</td>
        </tr>
        <tr class="summary-subtotal">
            <td class="text-left">{{ $t('Net Sale (Revenue)', 'নিট বিক্রয় (আয়)') }}</td>
            <td class="text-right">{{ $n($totals['netSoldQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $n($totals['netRevenue'] ?? 0, 2) }}</td>
        </tr>
        <tr>
            <td class="text-left">{{ $t('Average Purchase Cost / Unit', 'গড় ক্রয় খরচ / ইউনিট') }}</td>
            <td class="text-right">{{ $n($totals['avgCost'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}</td>
        </tr>
        <tr>
            <td class="text-left">{{ $t('COGS (Cost of Goods Sold)', 'বিক্রিত পণ্যের খরচ (COGS)') }}</td>
            <td class="text-right">{{ $n($totals['cogs'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}</td>
        </tr>
        <tr class="summary-closing">
            <td class="text-left" style="color:{{ $selectedColor }};">{{ $t('Gross Profit / Loss', 'মোট লাভ / ক্ষতি') }}</td>
            <td class="text-right {{ ($totals['profit'] ?? 0) >= 0 ? 'profit' : 'loss' }}">
                {{ $n($totals['profit'] ?? 0, 2) }} {{ $t('TK', 'টাকা') }}
            </td>
        </tr>
        <tr>
            <td class="text-left" style="font-size:8.2pt; color:#991b1b;">{{ $t('Pending Return to Supplier', 'সাপ্লায়ারকে ফেরত বাকি') }}</td>
            <td class="text-right" style="font-size:8.2pt; color:#991b1b;">
                {{ $n($totals['pendingReturnQty'] ?? 0, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($totals['pendingReturnValue'] ?? 0, 2) }}
            </td>
        </tr>
    </table>
</body>
</html>
