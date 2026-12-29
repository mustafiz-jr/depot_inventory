@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = auth()->user()?->depot_id ?? ($depot->id ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    $hex = ltrim($selectedColor, '#');
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.12 + 255 * 0.88);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.12 + 255 * 0.88);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.12 + 255 * 0.88);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $reportTitle = $isBn ? $tv($reportType) : ucwords(str_replace('-', ' ', $reportType));

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $reportTitle }}</title>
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
        .text-left { text-align: left; padding-left: 4px; }
        .text-right { text-align: right; padding-right: 4px; }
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

        .category-header {
            font-size: 10pt;
            font-weight: bold;
            margin-top: 10px;
            margin-bottom: 5px;
            color: {{ $selectedColor }};
        }

        table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 8.5pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 4.5px 3px;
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
            padding: 4px 3px;
            text-align: center;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-net td {
            background-color: #f8fafc;
            font-weight: bold;
            color: {{ $selectedColor }};
            padding: 5.5px 3px;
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
        table th.text-left, table td.text-left, .text-left { text-align: left; padding-left: 4px; }
        table.data-table thead th.text-right, table.data-table tbody td.text-right,
        table th.text-right, table td.text-right, .text-right { text-align: right; padding-right: 4px; }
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
                    <div class="company-name">{{ auth()->user()?->depot?->name ?? ($depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম')) }}</div>
                    <div class="report-title">{{ $reportTitle }}</div>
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
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ auth()->user()?->depot?->name ?? ($depot->name ?? $t('N/A', 'প্রযোজ্য নয়')) }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ auth()->user()?->depot?->address ?? ($depot->address ?? $t('N/A', 'প্রযোজ্য নয়')) }}<br>
                <strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum(auth()->user()?->depot?->phone ?? ($depot->phone ?? 'N/A')) }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Report Type:', 'রিপোর্টের ধরন:') }}</strong> {{ $reportTitle }}<br>
                <strong>{{ $t('Printed At:', 'প্রিন্টের সময়:') }}</strong> {{ $d(now(), 'd-M-Y h:i A') }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    @if (empty($groupedProducts) || count($groupedProducts) == 0)
        <div style="text-align:center; margin-top:40px; border:1px dashed #cbd5e1; padding:18px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No product records found matching the report criteria.', 'রিপোর্টের শর্ত অনুযায়ী কোনো প্রোডাক্ট পাওয়া যায়নি।') }}
            </span>
        </div>
    @else
        @php $supplierSerial = 0; @endphp
        @foreach ($groupedProducts as $categoryName => $products)
            @php $supplierSerial++; @endphp
            <div class="page-break-chunk">
            <div class="category-header">
                @if(!empty($isAllSuppliers))
                    {{ $bnNum($supplierSerial) }}. {{ $categoryName }}
                @else
                    {{ $categoryName }}
                @endif
            </div>

            <table class="data-table">
                <thead>
                    <tr>
                        <th rowspan="2" style="width:4%;">{{ $t('SL', 'ক্রমিক') }}</th>

                        @if ($reportType === 'stock-price-list')
                            <th rowspan="2" style="width:24%;" class="text-left">{{ $t('Product Details', 'প্রোডাক্টের বিবরণ') }}</th>
                        @elseif ($reportType === 'profit-margin')
                            <th rowspan="2" style="width:28%;" class="text-left">{{ $t('Product Details', 'প্রোডাক্টের বিবরণ') }}</th>
                        @elseif ($reportType === 'master-price-list')
                            <th rowspan="2" style="width:36%;" class="text-left">{{ $t('Product Details', 'প্রোডাক্টের বিবরণ') }}</th>
                        @elseif ($reportType === 'buy-price' || $reportType === 'sale-price' || $reportType === 'non-moving')
                            <th rowspan="2" style="width:56%;" class="text-left">{{ $t('Product Details', 'প্রোডাক্টের বিবরণ') }}</th>
                        @else
                            <th rowspan="2" style="width:42%;" class="text-left">{{ $t('Product Details', 'প্রোডাক্টের বিবরণ') }}</th>
                        @endif

                        @if ($reportType === 'stock-summary' || $reportType === 'low-stock' || $reportType === 'out-of-stock')
                            <th colspan="2" style="width:36%;">{{ $t('Current Stock', 'বর্তমান স্টক') }}</th>
                            <th rowspan="2" style="width:18%;" class="text-right">{{ $t('Low Stock Level', 'ন্যূনতম স্টক') }}</th>
                        @elseif($reportType === 'non-moving')
                            <th colspan="2" style="width:40%;">{{ $t('Current Stock', 'বর্তমান স্টক') }}</th>
                        @elseif($reportType === 'stock-price-list')
                            <th colspan="2" style="width:14%;">{{ $t('Stock Qty', 'স্টক পরিমাণ') }}</th>
                            <th colspan="3" style="width:29%;">{{ $t('Purchase Price', 'ক্রয় মূল্য') }}</th>
                            <th colspan="3" style="width:29%;">{{ $t('Selling Price', 'বিক্রয় মূল্য') }}</th>
                        @elseif($reportType === 'buy-price')
                            <th colspan="2" style="width:40%;">{{ $t('Purchase Price', 'ক্রয় মূল্য') }}</th>
                        @elseif($reportType === 'sale-price')
                            <th colspan="2" style="width:40%;">{{ $t('Selling Price', 'বিক্রয় মূল্য') }}</th>
                        @elseif($reportType === 'master-price-list')
                            <th colspan="2" style="width:30%;">{{ $t('Purchase Price', 'ক্রয় মূল্য') }}</th>
                            <th colspan="2" style="width:30%;">{{ $t('Selling Price', 'বিক্রয় মূল্য') }}</th>
                        @elseif($reportType === 'profit-margin')
                            <th colspan="2" style="width:24%;">{{ $t('Purchase Price', 'ক্রয় মূল্য') }}</th>
                            <th colspan="2" style="width:24%;">{{ $t('Selling Price', 'বিক্রয় মূল্য') }}</th>
                            <th rowspan="2" style="width:10%;" class="text-right">{{ $t('Profit / Pcs', 'লাভ / পিস') }}</th>
                            <th rowspan="2" style="width:10%;" class="text-right">{{ $t('Profit %', 'লাভ %') }}</th>
                        @endif
                    </tr>
                    <tr>
                        @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                            <th class="text-right">{{ $t('In Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('In Pcs', 'পিস') }}</th>
                        @elseif($reportType === 'stock-price-list')
                            <th class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                            <th class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                            <th class="text-right">{{ $t('Total Buy', 'মোট ক্রয়') }}</th>
                            <th class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                            <th class="text-right">{{ $t('Total Sale', 'মোট বিক্রয়') }}</th>
                        @elseif($reportType === 'buy-price' || $reportType === 'sale-price')
                            <th class="text-right">{{ $t('Price In Ctn', 'কার্টন দর') }}</th>
                            <th class="text-right">{{ $t('Price In Pcs', 'পিস দর') }}</th>
                        @elseif($reportType === 'master-price-list' || $reportType === 'profit-margin')
                            <th class="text-right">{{ $t('In Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('In Pcs', 'পিস') }}</th>
                            <th class="text-right">{{ $t('In Ctn', 'কার্টন') }}</th>
                            <th class="text-right">{{ $t('In Pcs', 'পিস') }}</th>
                        @endif
                    </tr>
                </thead>
                <tbody>
                    @php
                        $totalStockCtn = 0; $totalStockPcs = 0; $totalBuyCtn = 0; $totalBuyPcs = 0;
                        $totalSaleCtn = 0; $totalSalePcs = 0; $totalBuyPrice = 0; $totalSalePrice = 0;
                        $totalProfitPcs = 0; $totalLowStockLevel = 0;
                    @endphp
                    @foreach ($products as $index => $product)
                        @php
                            $pcsPerCarton = max((float) $product->pcs_per_carton, 1);
                            $stockPcs = (float) $product->stock_in_pcs;
                            $stockCtn = $stockPcs / $pcsPerCarton;
                            $minStockPcs = (float) $product->low_stock_level;
                            $buyPcs = (float) $product->buy_price_small_unit;
                            $salePcs = (float) $product->sale_price_small_unit;
                            $buyCtn = (float) $product->buy_price_big_unit > 0 ? (float) $product->buy_price_big_unit : $buyPcs * $pcsPerCarton;
                            $saleCtn = (float) $product->sale_price_big_unit > 0 ? (float) $product->sale_price_big_unit : $salePcs * $pcsPerCarton;
                            $buyTotal = $stockPcs * $buyPcs;
                            $saleTotal = $stockPcs * $salePcs;
                            $profitPcs = $salePcs - $buyPcs;
                            $marginPct = $buyPcs > 0 ? ($profitPcs / $buyPcs) * 100 : 0;

                            $totalStockCtn += $stockCtn; $totalStockPcs += $stockPcs;
                            $totalBuyCtn += $buyCtn; $totalBuyPcs += $buyPcs;
                            $totalSaleCtn += $saleCtn; $totalSalePcs += $salePcs;
                            $totalBuyPrice += $buyTotal; $totalSalePrice += $saleTotal;
                            $totalProfitPcs += $profitPcs; $totalLowStockLevel += $minStockPcs;
                        @endphp
                        <tr class="{{ $index % 2 === 1 ? 'row-alt' : '' }}">
                            <td class="text-center muted">{{ $bnNum($index + 1) }}</td>
                            <td class="text-left"><strong>{{ $product->name }}</strong></td>

                            @if ($reportType === 'stock-summary' || $reportType === 'low-stock' || $reportType === 'out-of-stock')
                                <td class="text-right">{{ $n($stockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($stockPcs, 0) }}</td>
                                <td class="text-right">{{ $n($minStockPcs, 0) }}</td>
                            @elseif($reportType === 'non-moving')
                                <td class="text-right">{{ $n($stockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($stockPcs, 0) }}</td>
                            @elseif($reportType === 'stock-price-list')
                                <td class="text-right">{{ $n($stockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($stockPcs, 0) }}</td>
                                <td class="text-right">{{ $n($buyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($buyPcs, 2) }}</td>
                                <td class="text-right">{{ $n($buyTotal, 2) }}</td>
                                <td class="text-right">{{ $n($saleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($salePcs, 2) }}</td>
                                <td class="text-right">{{ $n($saleTotal, 2) }}</td>
                            @elseif($reportType === 'buy-price')
                                <td class="text-right">{{ $n($buyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($buyPcs, 2) }}</td>
                            @elseif($reportType === 'sale-price')
                                <td class="text-right">{{ $n($saleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($salePcs, 2) }}</td>
                            @elseif($reportType === 'master-price-list')
                                <td class="text-right">{{ $n($buyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($buyPcs, 2) }}</td>
                                <td class="text-right">{{ $n($saleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($salePcs, 2) }}</td>
                            @elseif($reportType === 'profit-margin')
                                <td class="text-right">{{ $n($buyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($buyPcs, 2) }}</td>
                                <td class="text-right">{{ $n($saleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($salePcs, 2) }}</td>
                                <td class="text-right" style="font-weight:bold;">{{ $n($profitPcs, 2) }}</td>
                                <td class="text-right" style="color:{{ $marginPct >= 0 ? '#15803d' : '#991b1b' }}; font-weight:bold;">
                                    {{ $n($marginPct, 2) }}%
                                </td>
                            @endif
                        </tr>
                    @endforeach

                    @if (count($products) > 0)
                        <tr class="row-net">
                            <td colspan="2" class="text-right">{{ $t('Summary Total:', 'মোট:') }}</td>
                            @if ($reportType === 'stock-summary' || $reportType === 'low-stock' || $reportType === 'out-of-stock')
                                <td class="text-right">{{ $n($totalStockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalStockPcs, 0) }}</td>
                                <td class="text-right">{{ $n($totalLowStockLevel, 0) }}</td>
                            @elseif($reportType === 'non-moving')
                                <td class="text-right">{{ $n($totalStockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalStockPcs, 0) }}</td>
                            @elseif($reportType === 'stock-price-list')
                                <td class="text-right">{{ $n($totalStockCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalStockPcs, 0) }}</td>
                                <td></td><td></td>
                                <td class="text-right">{{ $n($totalBuyPrice, 2) }}</td>
                                <td></td><td></td>
                                <td class="text-right">{{ $n($totalSalePrice, 2) }}</td>
                            @elseif($reportType === 'buy-price')
                                <td class="text-right">{{ $n($totalBuyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalBuyPcs, 2) }}</td>
                            @elseif($reportType === 'sale-price')
                                <td class="text-right">{{ $n($totalSaleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalSalePcs, 2) }}</td>
                            @elseif($reportType === 'master-price-list')
                                <td class="text-right">{{ $n($totalBuyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalBuyPcs, 2) }}</td>
                                <td class="text-right">{{ $n($totalSaleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalSalePcs, 2) }}</td>
                            @elseif($reportType === 'profit-margin')
                                <td class="text-right">{{ $n($totalBuyCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalBuyPcs, 2) }}</td>
                                <td class="text-right">{{ $n($totalSaleCtn, 2) }}</td>
                                <td class="text-right">{{ $n($totalSalePcs, 2) }}</td>
                                <td class="text-right">{{ $n($totalProfitPcs, 2) }}</td>
                                <td class="text-right">{{ $n($totalBuyPcs > 0 ? ($totalProfitPcs / $totalBuyPcs) * 100 : 0, 2) }}%</td>
                            @endif
                        </tr>
                    @endif
                </tbody>
            </table>
            </div>
        @endforeach
    @endif
</body>
</html>
