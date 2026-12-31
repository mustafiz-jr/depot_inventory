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

    $displayPeriod = $bnNum($period_label ?? 'N/A');

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Monthly / Yearly Profit Report', 'মাসিক / বার্ষিক লাভ-ক্ষতি রিপোর্ট') }}</title>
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

        table.data-table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 8.7pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 6px 4px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
            vertical-align: middle;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 5.5px 4px;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-net td {
            background-color: #f8fafc;
            font-weight: bold;
            font-size: 9.4pt;
            color: {{ $selectedColor }};
            padding: 6.5px 4px;
        }

        .profit-positive { color: #15803d; font-weight: bold; }
        .profit-negative { color: #991B1B; font-weight: bold; }

        .summary-table { width: 48%; margin-left: auto; border: 0.6px solid #cbd5e1; font-size: 9.2pt; margin-top: 14px; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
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
                    <div class="report-title">{{ $t('Monthly / Yearly Profit Report', 'মাসিক / বার্ষিক লাভ-ক্ষতি রিপোর্ট') }}</div>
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
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $depot->name ?? $t('N/A', 'প্রযোজ্য নয়') }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $depot->address ?? $t('N/A', 'প্রযোজ্য নয়') }}<br>
                <strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($depot->phone ?? 'N/A') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Report Period:', 'রিপোর্ট সময়কাল:') }}</strong> {{ $displayPeriod }}<br>
                <strong>{{ $t('Printed At:', 'প্রিন্টের সময়:') }}</strong> {{ $d(now(), 'd-M-Y h:i A') }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    @if (isset($reportData) && count($reportData) > 0)
        @php
            $mode = ($viewMode ?? 'invoice') === 'product' ? 'product' : 'invoice';
            $chunks = array_chunk($reportData, 200);
            $globalIndex = 0;
            $lastChunkIdx = count($chunks) - 1;
        @endphp
        @foreach ($chunks as $chunkIdx => $chunkRows)
            <div class="page-break-chunk" style="{{ $chunkIdx > 0 ? 'page-break-before:auto; margin-top:4px;' : '' }}">
                @if ($mode === 'product')
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                                <th style="width:31%;" class="text-left">{{ $t('Product Details', 'পণ্যের বিবরণ') }}</th>
                                <th style="width:12%;" class="text-right">{{ $t('Sold Qty', 'বিক্রিত পরিমাণ') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Sales Amount', 'মোট বিক্রি') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Product Cost', 'কেনা দাম') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Profit', 'লাভ') }}</th>
                                <th style="width:10%;" class="text-right">{{ $t('Profit %', 'হার %') }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach ($chunkRows as $row)
                                @php $globalIndex++; @endphp
                                <tr class="{{ ($globalIndex - 1) % 2 === 1 ? 'row-alt' : '' }}">
                                    <td class="text-center muted">{{ $bnNum($globalIndex) }}</td>
                                    <td class="text-left">
                                        <strong>{{ $row->product_name }}</strong><br>
                                        <span style="font-size:7.8pt; color:#64748b;">{{ $t('Code:', 'কোড:') }} {{ $bnNum($row->product_code) }}</span>
                                    </td>
                                    <td class="text-right">
                                        {{ $n($row->total_qty, 2) }} {{ $tv($row->unit_name) }}
                                        @if(!empty($row->free_qty) && $row->free_qty > 0)
                                            <br><span style="font-size:7.6pt; color:#64748b;">+{{ $n($row->free_qty, 2) }} {{ $t('Free', 'ফ্রি') }}</span>
                                        @endif
                                    </td>
                                    <td class="text-right">{{ $n($row->sale_amount, 2) }}</td>
                                    <td class="text-right">{{ $n($row->cost_amount, 2) }}</td>
                                    <td class="text-right {{ $row->profit >= 0 ? 'profit-positive' : 'profit-negative' }}">
                                        {{ $n($row->profit, 2) }}
                                    </td>
                                    <td class="text-right">{{ $n($row->margin, 1) }}%</td>
                                </tr>
                            @endforeach

                            @if ($chunkIdx === $lastChunkIdx)
                                <tr class="row-net">
                                    <td colspan="3" class="text-right">{{ $t('Total (All Products):', 'মোট (সব পণ্য):') }}</td>
                                    <td class="text-right">{{ $n($rowSaleSum ?? 0, 2) }}</td>
                                    <td class="text-right">{{ $n($rowCostSum ?? 0, 2) }}</td>
                                    <td class="text-right {{ ($itemProfitSum ?? 0) >= 0 ? 'profit-positive' : 'profit-negative' }}">
                                        {{ $n($itemProfitSum ?? $totalProfit, 2) }}
                                    </td>
                                    <td class="text-right">
                                        {{ ($rowSaleSum ?? 0) > 0 ? $n((($itemProfitSum ?? 0) / $rowSaleSum) * 100, 1) : $n(0, 1) }}%
                                    </td>
                                </tr>
                            @endif
                        </tbody>
                    </table>
                @else
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:5%;">{{ $t('SL', 'ক্রমিক') }}</th>
                                <th style="width:12%;">{{ $t('Date', 'তারিখ') }}</th>
                                <th style="width:15%;">{{ $t('Invoice No', 'চালান নং') }}</th>
                                <th style="width:26%;" class="text-left">{{ $t('Customer / Buyer', 'কাস্টমার / ক্রেতা') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Sales Amount', 'মোট বিক্রি') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Product Cost', 'কেনা দাম') }}</th>
                                <th style="width:14%;" class="text-right">{{ $t('Profit', 'লাভ') }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach ($chunkRows as $row)
                                @php $globalIndex++; @endphp
                                <tr class="{{ ($globalIndex - 1) % 2 === 1 ? 'row-alt' : '' }}">
                                    <td class="text-center muted">{{ $bnNum($globalIndex) }}</td>
                                    <td class="text-center">{{ $d($row->invoice_date, 'd-m-Y') }}</td>
                                    <td class="text-center">{{ $bnNum($row->invoice_no) }}</td>
                                    <td class="text-left">
                                        {{ $row->customer }}
                                        @if(!empty($row->discount) && $row->discount > 0)
                                            <br><span style="font-size:7.6pt; color:#64748b;">{{ $t('Disc:', 'ছাড়:') }} {{ $n($row->discount, 2) }}</span>
                                        @endif
                                    </td>
                                    <td class="text-right">{{ $n($row->sale_amount, 2) }}</td>
                                    <td class="text-right">{{ $n($row->cost_amount, 2) }}</td>
                                    <td class="text-right {{ $row->profit >= 0 ? 'profit-positive' : 'profit-negative' }}">
                                        {{ $n($row->profit, 2) }}
                                    </td>
                                </tr>
                            @endforeach

                            @if ($chunkIdx === $lastChunkIdx)
                                <tr class="row-net">
                                    <td colspan="4" class="text-right">{{ $t('Total (All Invoices):', 'মোট (সব চালান):') }}</td>
                                    <td class="text-right">{{ $n($rowSaleSum ?? 0, 2) }}</td>
                                    <td class="text-right">{{ $n($rowCostSum ?? 0, 2) }}</td>
                                    <td class="text-right {{ ($itemProfitSum ?? 0) >= 0 ? 'profit-positive' : 'profit-negative' }}">
                                        {{ $n($itemProfitSum ?? $totalProfit, 2) }}
                                    </td>
                                </tr>
                            @endif
                        </tbody>
                    </table>
                @endif
            </div>
        @endforeach

        @if(!empty($summary))
        <table class="summary-table" style="width:56%;">
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; width:60%;">{{ $t('Total Sales (after discounts)', 'মোট বিক্রি (ডিসকাউন্ট বাদে)') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; width:40%;">{{ $n($summary['gross_sales'], 2) }}</td>
            </tr>
            @if(($summary['sales_returns'] ?? 0) > 0)
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">{{ $t('Less: Sales Returns', 'বাদ: সেলস রিটার্ন') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; color:#991B1B;">- {{ $n($summary['sales_returns'], 2) }}</td>
            </tr>
            @endif
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; font-weight:bold;">{{ $t('Net Sales', 'নিট বিক্রি') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; font-weight:bold;">{{ $n($summary['net_sales'], 2) }}</td>
            </tr>
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">{{ $t('Less: Product Cost (net of returns)', 'বাদ: পণ্যের কেনা দাম (রিটার্ন বাদে)') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">- {{ $n($summary['net_cogs'], 2) }}</td>
            </tr>
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; font-weight:bold;">{{ $t('Total Profit (before expenses)', 'মোট লাভ (খরচ বাদ দেওয়ার আগে)') }}</td>
                <td class="text-right {{ $summary['gross_profit'] >= 0 ? 'profit-positive' : 'profit-negative' }}" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">{{ $n($summary['gross_profit'], 2) }}</td>
            </tr>
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">{{ $t('Less: Running Costs (rent, salary, bills)', 'বাদ: দৈনন্দিন খরচ (ভাড়া, বেতন, বিল)') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; color:#991B1B;">- {{ $n($summary['operating_expenses'], 2) }}</td>
            </tr>
            @if(($summary['loan_interest_cost'] ?? 0) > 0)
            <tr>
                <td class="text-left" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0;">{{ $t('Less: Loan Interest Paid', 'বাদ: লোনের সুদ পরিশোধ') }}</td>
                <td class="text-right" style="padding:4px 8px; border-bottom:0.5px solid #e2e8f0; color:#991B1B;">- {{ $n($summary['loan_interest_cost'], 2) }}</td>
            </tr>
            @endif
            <tr class="summary-closing">
                <td class="text-left" style="color:{{ $selectedColor }};">{{ $t('Final Net Profit', 'নিট লাভ') }} ({{ $displayPeriod }})</td>
                <td class="text-right {{ $totalProfit >= 0 ? 'profit-positive' : 'profit-negative' }}">
                    {{ $n($totalProfit, 2) }} {{ $t('TK', 'টাকা') }}
                </td>
            </tr>
        </table>
        <div style="margin-top:8px; padding:5px 8px; border:0.5px solid #cbd5e1; background-color:#f8fafc; font-size:7.6pt; color:#475569;">
            <strong>{{ $t('Accounting Note:', 'হিসাব নোট:') }}</strong>
            @if(!$isBn)
                Owner Capital, Owner Drawings, Loan Principal, Customer Collections, Supplier Payments, Employee Advances, and Contra Transfers are excluded from Profit &amp; Loss. Employee payroll is counted in the Generated month (never double-counted on cash payout).
            @else
                মালিকের মূলধন, উত্তোলন, লোনের আসল, কাস্টমার কালেকশন, সাপ্লায়ার পেমেন্ট, কর্মচারীর অগ্রিম ও কন্ট্রা ট্রান্সফার লাভ-ক্ষতিতে অন্তর্ভুক্ত নয়। কর্মচারীর বেতন জেনারেট হওয়া মাসে ধরা হয় (ক্যাশ পরিশোধের সময় পুনরায় হিসাব হয় না)।
            @endif
        </div>
        @else
        <table class="summary-table">
            <tr class="summary-closing">
                <td class="text-left" style="width:55%; color:{{ $selectedColor }};">{{ $t('Final Net Profit', 'নিট লাভ') }} ({{ $displayPeriod }})</td>
                <td class="text-right {{ $totalProfit >= 0 ? 'profit-positive' : 'profit-negative' }}" style="width:45%;">
                    {{ $n($totalProfit, 2) }} {{ $t('TK', 'টাকা') }}
                </td>
            </tr>
        </table>
        @endif
    @else
        <div style="text-align:center; margin-top:40px; border:1px dashed #cbd5e1; padding:18px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No profit/loss data found for the selected period.', 'নির্বাচিত সময়ে কোনো লাভ-ক্ষতির তথ্য পাওয়া যায়নি।') }}
            </span>
        </div>
    @endif
</body>
</html>
