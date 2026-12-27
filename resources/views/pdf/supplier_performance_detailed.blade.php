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

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Supplier Performance (Detailed)', 'সাপ্লায়ার পারফরম্যান্স রিপোর্ট (বিস্তারিত)') }}</title>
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

        .product-block { margin-bottom: 20px; }
        .product-title-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; border-bottom: 1px solid {{ $selectedColor }}; }
        .product-title-table td { padding: 4px 0; font-weight: bold; font-size: 9.8pt; border: none; color: #0f172a; }
        .badge { background-color: {{ $headerBgTint }}; color: {{ $selectedColor }}; border: 0.5px solid {{ $selectedColor }}; padding: 2px 8px; font-size: 8.5pt; font-weight: bold; }

        .sub-heading { font-size: 8.9pt; font-weight: bold; color: {{ $selectedColor }}; margin: 7px 0 3px 0; }
        .sub-heading-return { font-size: 8.9pt; font-weight: bold; color: {{ $returnColor }}; margin: 7px 0 3px 0; }

        table.detail-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 8.4pt; }
        table.detail-table thead th {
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
        table.detail-table.return-table thead th {
            background-color: {{ $returnHeaderBgTint }};
            color: {{ $returnColor }};
            border-bottom: 0.5px solid {{ $returnColor }};
        }
        table.detail-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 4.5px 4px;
            text-align: center;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-subtotal td { background-color: #f1f5f9; font-weight: bold; color: #0f172a; }

        .summary-box {
            margin-top: 10px;
            background-color: #ffffff;
            border: 0.6px solid #cbd5e1;
            padding: 8px 10px;
            font-size: 8.7pt;
            color: #334155;
            page-break-inside: avoid;
        }
        .summary-box-title {
            font-weight: bold;
            color: {{ $selectedColor }};
            background-color: #f1f5f9;
            padding: 4.5px 8px;
            margin: -8px -10px 6px -10px;
            border-bottom: 0.6px solid #cbd5e1;
        }
        .summary-line { margin-bottom: 3px; }
        .dashed { border-bottom: 0.8px dashed #cbd5e1; padding-bottom: 4px; margin-bottom: 4px; }
        .footer-note { margin-top: 14px; text-align: center; font-size: 8.5pt; color: #64748b; font-style: italic; }

        .sig-table { width: 100%; }
        .sig-line {
            border-top: 0.9px solid #475569;
            padding-top: 4px;
            font-weight: bold;
            font-size: 12px;
            color: #1e293b;
            text-align: center;
        }
        table.detail-table thead th.text-left, table.detail-table tbody td.text-left,
        table th.text-left, table td.text-left, .text-left { text-align: left; }
        table.detail-table thead th.text-right, table.detail-table tbody td.text-right,
        table th.text-right, table td.text-right, .text-right { text-align: right; }
        table.detail-table thead th.text-center, table.detail-table tbody td.text-center,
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
                    <div class="report-title">{{ $t('Supplier Performance (Detailed)', 'সাপ্লায়ার পারফরম্যান্স রিপোর্ট (বিস্তারিত)') }}</div>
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
            <td style="width:50%; text-align:left;">
                <strong>{{ $t('Supplier:', 'সাপ্লায়ার:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $supplier->company_name }}</span><br>
                <strong>{{ $t('Agent:', 'প্রতিনিধি:') }}</strong> {{ $supplier->agent_name }}<br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $supplier->address }}
            </td>
            <td style="width:50%; text-align:right;">
                <strong>{{ $t('Period:', 'সময়কাল:') }}</strong>
                {{ $startDate ? $d($startDate, 'd-m-Y') : $t('All', 'সব') }} {{ $t('to', 'থেকে') }}
                {{ $endDate ? $d($endDate, 'd-m-Y') : $t('All', 'সব') }}<br>
                <strong>{{ $t('Generated:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}<br>
                <strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($supplier->phone) }}
            </td>
        </tr>
    </table>

    @if (empty($reportData))
        <div style="text-align:center; margin-top:40px; border:1px dashed #cbd5e1; padding:18px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No data found for this supplier.', 'এই সাপ্লায়ারের জন্য কোনো তথ্য পাওয়া যায়নি।') }}
            </span>
        </div>
    @else
        @foreach ($reportData as $index => $pd)
            @php $ppc = max($pd['product']->pcs_per_carton, 1); @endphp
            <div class="product-block">
                <table class="product-title-table">
                    <tr>
                        <td class="text-left">{{ $bnNum($index + 1) }}. {{ $pd['product']->name }} ({{ $bnNum($pd['product']->code) }})</td>
                        <td class="text-right" style="width:32%;">
                            <span class="badge">{{ $t('Profit:', 'লাভ:') }} {{ $n($pd['totals']['profit'], 2) }} {{ $t('TK', 'টাকা') }}</span>
                        </td>
                    </tr>
                </table>

                <div class="sub-heading">{{ $t('Purchase Transactions', 'ক্রয় লেনদেন') }}</div>
                <table class="detail-table">
                    <thead>
                        <tr>
                            <th style="width:15%;">{{ $t('Date', 'তারিখ') }}</th>
                            <th style="width:20%;" class="text-left">{{ $t('Invoice No', 'চালান নং') }}</th>
                            <th style="width:15%;">{{ $t('CTN', 'কার্টন') }}</th>
                            <th style="width:15%;">{{ $t('Pcs', 'পিস') }}</th>
                            <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                            <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['purchase_items'] as $idx => $pi)
                            <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                <td>{{ $d($pi->purchase->date, 'd-m-Y') }}</td>
                                <td class="text-left">{{ $bnNum($pi->purchase->invoice_no) }}</td>
                                <td>{{ $n($pi->quantity / $ppc, 2) }}</td>
                                <td>{{ $n($pi->quantity, 2) }}</td>
                                <td class="text-right">{{ $n($pi->net_unit_price / $ppc, 2) }}</td>
                                <td class="text-right">{{ $n($pi->total_price, 2) }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="6" class="muted" style="font-style:italic;">{{ $t('No purchases', 'কোনো ক্রয় নেই') }}</td></tr>
                        @endforelse
                    </tbody>
                </table>

                <div class="sub-heading-return">{{ $t('Purchase Returns', 'ক্রয় ফেরত') }}</div>
                <table class="detail-table return-table">
                    <thead>
                        <tr>
                            <th style="width:15%;">{{ $t('Date', 'তারিখ') }}</th>
                            <th style="width:20%;" class="text-left">{{ $t('Return Invoice', 'ফেরত চালান') }}</th>
                            <th style="width:15%;">{{ $t('CTN', 'কার্টন') }}</th>
                            <th style="width:15%;">{{ $t('Pcs', 'পিস') }}</th>
                            <th style="width:15%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                            <th style="width:20%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['purchase_return_items'] as $idx => $pri)
                            <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                <td>{{ $d($pri->purchaseReturn->date, 'd-m-Y') }}</td>
                                <td class="text-left">{{ $bnNum($pri->purchaseReturn->invoice_no) }}</td>
                                <td>{{ $n($pri->quantity / $ppc, 2) }}</td>
                                <td>{{ $n($pri->quantity, 2) }}</td>
                                <td class="text-right">{{ $n($pri->unit_price, 2) }}</td>
                                <td class="text-right">{{ $n($pri->total_price, 2) }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="6" class="muted" style="font-style:italic;">{{ $t('No purchase returns', 'কোনো ক্রয় ফেরত নেই') }}</td></tr>
                        @endforelse
                    </tbody>
                </table>

                <div class="sub-heading">{{ $t('Sales to Customers', 'কাস্টমারদের কাছে বিক্রয়') }}</div>
                <table class="detail-table">
                    <thead>
                        <tr>
                            <th style="width:25%;" class="text-left">{{ $t('Customer', 'কাস্টমার') }}</th>
                            <th style="width:12%;">{{ $t('Date', 'তারিখ') }}</th>
                            <th style="width:15%;" class="text-left">{{ $t('Invoice', 'চালান') }}</th>
                            <th style="width:11%;">{{ $t('CTN', 'কার্টন') }}</th>
                            <th style="width:11%;">{{ $t('Pcs', 'পিস') }}</th>
                            <th style="width:12%;" class="text-right">{{ $t('Unit Price', 'একক দর') }}</th>
                            <th style="width:14%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['sales_by_customer'] as $custData)
                            @foreach ($custData['invoices'] as $idx => $inv)
                                <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                    <td class="text-left">{{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}</td>
                                    <td>{{ $d($inv->date, 'd-m-Y') }}</td>
                                    <td class="text-left">{{ $bnNum($inv->invoice_no) }}</td>
                                    <td>{{ $n($inv->quantity / $ppc, 2) }}</td>
                                    <td>{{ $n($inv->quantity, 2) }}</td>
                                    <td class="text-right">{{ $n($inv->unit_price / $ppc, 2) }}</td>
                                    <td class="text-right">{{ $n($inv->total_price, 2) }}</td>
                                </tr>
                            @endforeach
                            <tr class="row-subtotal">
                                <td colspan="4" class="text-right">{{ $t('Subtotal', 'সাবটোটাল') }} ({{ $custData['customer']->organization_name }}):</td>
                                <td>{{ $n($custData['total_qty'], 2) }}</td>
                                <td></td>
                                <td class="text-right">{{ $n($custData['total_amount'], 2) }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="7" class="muted" style="font-style:italic;">{{ $t('No sales', 'কোনো বিক্রয় নেই') }}</td></tr>
                        @endforelse
                    </tbody>
                </table>

                <div class="sub-heading-return">{{ $t('Sales Returns from Customers', 'কাস্টমারদের থেকে বিক্রয় ফেরত') }}</div>
                <table class="detail-table return-table">
                    <thead>
                        <tr>
                            <th style="width:25%;" class="text-left">{{ $t('Customer', 'কাস্টমার') }}</th>
                            <th style="width:12%;">{{ $t('Date', 'তারিখ') }}</th>
                            <th style="width:15%;" class="text-left">{{ $t('Return Invoice', 'ফেরত চালান') }}</th>
                            <th style="width:11%;">{{ $t('CTN', 'কার্টন') }}</th>
                            <th style="width:11%;">{{ $t('Pcs', 'পিস') }}</th>
                            <th style="width:12%;" class="text-right">{{ $t('Price/Pcs', 'দর/পিস') }}</th>
                            <th style="width:14%;" class="text-right">{{ $t('Total', 'মোট') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['sales_returns_by_customer'] as $retData)
                            @foreach ($retData['returns'] as $idx => $ret)
                                <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                    <td class="text-left">{{ $retData['customer']->organization_name ?? $retData['customer']->owner_name }}</td>
                                    <td>{{ $d($ret->date, 'd-m-Y') }}</td>
                                    <td class="text-left">{{ $bnNum($ret->return_invoice_no) }}</td>
                                    <td>{{ $n($ret->quantity / $ppc, 2) }}</td>
                                    <td>{{ $n($ret->quantity, 2) }}</td>
                                    <td class="text-right">{{ $n($ret->unit_price, 2) }}</td>
                                    <td class="text-right">{{ $n($ret->total_price, 2) }}</td>
                                </tr>
                            @endforeach
                            <tr class="row-subtotal">
                                <td colspan="4" class="text-right">{{ $t('Subtotal', 'সাবটোটাল') }} ({{ $retData['customer']->organization_name }}):</td>
                                <td>{{ $n($retData['total_qty'], 2) }}</td>
                                <td></td>
                                <td class="text-right">{{ $n($retData['total_amount'], 2) }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="7" class="muted" style="font-style:italic;">{{ $t('No sales returns', 'কোনো বিক্রয় ফেরত নেই') }}</td></tr>
                        @endforelse
                    </tbody>
                </table>

                <div class="summary-box">
                    <div class="summary-box-title">{{ $t('Summary for', 'সারসংক্ষেপ:') }} {{ $pd['product']->name }}</div>
                    <div class="summary-line"><strong>{{ $t('Total Purchase:', 'মোট ক্রয়:') }}</strong> {{ $n($pd['totals']['totalPurchaseQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['totalPurchaseAmount'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line"><strong>{{ $t('Total Purchase Return:', 'মোট ক্রয় ফেরত:') }}</strong> {{ $n($pd['totals']['totalPurchaseReturnQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['totalPurchaseReturnAmount'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line dashed"><strong>{{ $t('Net Purchase (after returns):', 'নিট ক্রয় (ফেরতের পর):') }}</strong> {{ $n($pd['totals']['netPurchasedQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['netPurchasedAmount'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line"><strong>{{ $t('Total Sale:', 'মোট বিক্রয়:') }}</strong> {{ $n($pd['totals']['totalSaleQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['totalSaleAmount'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line"><strong>{{ $t('Total Sale Return:', 'মোট বিক্রয় ফেরত:') }}</strong> {{ $n($pd['totals']['totalSaleReturnQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['totalSaleReturnAmount'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line dashed"><strong>{{ $t('Net Sale (after returns):', 'নিট বিক্রয় (ফেরতের পর):') }}</strong> {{ $n($pd['totals']['netSoldQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Revenue:', 'আয়:') }} {{ $n($pd['totals']['netRevenue'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line"><strong>{{ $t('Average Purchase Cost / Unit:', 'গড় ক্রয় খরচ / ইউনিট:') }}</strong> {{ $n($pd['totals']['avgCost'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line"><strong>{{ $t('COGS (Cost of Goods Sold):', 'বিক্রিত পণ্যের খরচ (COGS):') }}</strong> {{ $n($pd['totals']['cogs'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div class="summary-line dashed"><strong style="color:{{ $selectedColor }};">{{ $t('Gross Profit / Loss:', 'মোট লাভ / ক্ষতি:') }}</strong> <strong style="color:{{ $pd['totals']['profit'] >= 0 ? '#15803d' : '#991B1B' }};">{{ $n($pd['totals']['profit'], 2) }} {{ $t('TK', 'টাকা') }}</strong></div>
                    <div class="summary-line"><strong>{{ $t('Pending Return to Supplier:', 'সাপ্লায়ারকে ফেরত বাকি:') }}</strong> {{ $n($pd['totals']['pendingReturnQty'], 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($pd['totals']['pendingReturnValue'], 2) }} {{ $t('TK', 'টাকা') }}</div>
                    <div style="color:#64748b; margin-top:4px; font-size:8pt;">
                        {{ $t('*Pending Return = Sale Return not yet returned to supplier. Positive value means you owe stock to supplier.', '*ফেরত বাকি = যে বিক্রয় ফেরত এখনো সাপ্লায়ারকে ফেরত দেওয়া হয়নি। ধনাত্মক মান মানে সাপ্লায়ারের স্টক বাকি আছে।') }}
                    </div>
                </div>
            </div>
        @endforeach
        <div class="footer-note">
            {{ $t('Score = (Purchase + Sale) – (Purchase Returns + Sales Returns). Higher is better.', 'স্কোর = (ক্রয় + বিক্রয়) – (ক্রয় ফেরত + বিক্রয় ফেরত)। বেশি মান ভালো পারফরম্যান্স বোঝায়।') }}
        </div>
    @endif
</body>
</html>
