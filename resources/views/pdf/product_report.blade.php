<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>{{ ucwords(str_replace('-', ' ', $reportType)) }}</title>
    @php
        $colors = [
            '#019185',
            '#92400E',
            '#9D174D',
            '#C2410C',
            '#6D28D9',
            '#1D4ED8',
            '#166534',
            '#52525B',
            '#5B21B6',
            '#4D7C0F',
            '#991B1B',
            '#155E75',
            '#4338CA',
            '#A16207',
            '#0F766E',
            '#7E22CE',
            '#4F46E5',
            '#4B5563',
            '#15803D',
            '#B45309',
            '#0369A1',
            '#6B21A8',
            '#B91C1C',
            '#581C87',
            '#0891B2',
            '#65A30D',
            '#92400E',
            '#2563EB',
            '#166534',
        ];
        $depotId = auth()->user()->depot_id ?? 1;
        $colorIndex = ($depotId - 1) % count($colors);
        $selectedColor = $colors[$colorIndex];
    @endphp
    <style>
        @page {
            size: A4;
            margin: 130px 40px 140px 40px;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
            font-size: 11px;
        }

        .watermark {
            position: fixed;
            top: 40%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.04;
            font-size: 50px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
            pointer-events: none;
        }

        .header-fixed {
            position: fixed;
            top: -100px;
            left: 0;
            right: 0;
            height: 90px;
            text-align: center;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 24px;
            font-weight: bold;
            margin: 0;
        }

        .report-title {
            font-size: 14px;
            font-weight: bold;
            margin-top: 3px;
            letter-spacing: 0.5px;
        }

        .footer-fixed {
            position: fixed;
            bottom: -110px;
            left: 0;
            right: 0;
            height: 100px;
        }

        .signature-container {
            width: 100%;
            margin-top: 45px;
        }

        .signature-box {
            width: 200px;
            float: right;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            font-size: 11px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 15px;
        }

        .category-header {
            font-size: 13px;
            font-weight: bold;
            margin-top: 15px;
            margin-bottom: 5px;
            color: {{ $selectedColor }};
            padding-bottom: 2px;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
            margin-bottom: 15px;
            font-size: 10px;
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid #6b7280;
            padding: 5px 3px;
            text-align: center;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        table.data-table thead {
            display: table-header-group !important;
        }

        table.data-table tr {
            page-break-inside: avoid !important;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right !important;
        }

        .text-center {
            text-align: center !important;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ auth()->user()->depot->name ?? 'Company Name' }}</div>

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ auth()->user()->depot->name ?? 'Company Name' }}</h1>
            <div class="report-title">{{ ucwords(str_replace('-', ' ', $reportType)) }}</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <div class="content-area">
        <table class="info-section" style="width:100%; border:none;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top; line-height: 1.6;">
                    <strong>Depot:</strong> {{ auth()->user()->depot->name ?? 'N/A' }}<br>
                    <strong>Address:</strong> {{ auth()->user()->depot->address ?? 'N/A' }}
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.6;">
                    <strong>Report Type:</strong> {{ ucwords(str_replace('-', ' ', $reportType)) }} Report<br>
                    <strong>Printed At:</strong> {{ now()->format('d-M-Y h:i A') }}<br>
                    <strong>Generated By:</strong> {{ auth()->user()->name ?? 'System' }}
                </td>
            </tr>
        </table>

        @if (empty($groupedProducts) || count($groupedProducts) == 0)
            <div
                style="text-align:center; margin-top:50px; border: 1px dashed #cbd5e1; padding: 20px; border-radius: 4px;">
                <p style="margin:0; font-style: italic; color: #64748b; font-size: 13px;">No product records found
                    matching the report criteria.</p>
            </div>
        @else
            @foreach ($groupedProducts as $categoryName => $products)
                <div class="category-header">{{ $categoryName }}</div>

                <table class="data-table">
                    <thead>
                        <tr>
                            <th rowspan="2" style="width: 4%;">SL</th>
                            <th rowspan="2" style="width: 25%;">Product Details</th>
                            <th rowspan="2" style="width: 10%;">Code</th>

                            @if ($reportType === 'stock-summary')
                                <th colspan="2">Current Stock</th>
                                <th rowspan="2" style="width: 12%;">Status</th>
                            @elseif($reportType === 'low-stock')
                                <th rowspan="2" style="width: 12%;">Low Stock Limit</th>
                                <th colspan="2">Current Stock</th>
                            @elseif($reportType === 'non-moving')
                                <th colspan="2">Current Stock</th>
                            @elseif($reportType === 'out-of-stock')
                                <th colspan="2">Current Stock</th>
                                <th rowspan="2" style="width: 12%;">Low Stock Level</th>
                            @elseif($reportType === 'stock-price-list')
                                <th colspan="2">Current Stock</th>
                                <th colspan="2">Purchase Price</th>
                                <th colspan="2">Selling Price</th>
                            @elseif($reportType === 'buy-price')
                                <th colspan="2">Purchase Price</th>
                            @elseif($reportType === 'sale-price')
                                <th colspan="2">Selling Price</th>
                            @elseif($reportType === 'master-price-list')
                                <th colspan="2">Purchase Price</th>
                                <th colspan="2">Selling Price</th>
                            @elseif($reportType === 'profit-margin')
                                <th colspan="2">Purchase Price</th>
                                <th colspan="2">Selling Price</th>
                                <th rowspan="2" style="width: 10%;">Profit / Pcs</th>
                                <th rowspan="2" style="width: 10%;">Margin %</th>
                            @else
                                <th rowspan="2">Remarks</th>
                            @endif
                        </tr>
                        <tr>
                            @if ($reportType === 'stock-summary' || $reportType === 'non-moving' || $reportType === 'out-of-stock')
                                <th style="width: 12%;">In Ctn</th>
                                <th style="width: 12%;">In Pcs</th>
                            @elseif($reportType === 'low-stock')
                                <th style="width: 12%;">In Ctn</th>
                                <th style="width: 12%;">In Pcs</th>
                            @elseif($reportType === 'stock-price-list')
                                <th style="width: 10%;">In Ctn</th>
                                <th style="width: 10%;">In Pcs</th>
                                <th style="width: 10%;">Ctn</th>
                                <th style="width: 10%;">Pcs</th>
                                <th style="width: 10%;">Ctn</th>
                                <th style="width: 10%;">Pcs</th>
                            @elseif($reportType === 'buy-price' || $reportType === 'sale-price')
                                <th style="width: 15%;">Per Ctn</th>
                                <th style="width: 15%;">Per Pcs</th>
                            @elseif($reportType === 'master-price-list' || $reportType === 'profit-margin')
                                <th style="width: 10%;">Per Ctn</th>
                                <th style="width: 10%;">Per Pcs</th>
                                <th style="width: 10%;">Per Ctn</th>
                                <th style="width: 10%;">Per Pcs</th>
                            @endif
                        </tr>
                    </thead>
                    <tbody>
                        @php
                            $totalStockCtn = 0;
                            $totalStockPcs = 0;
                            $totalBuyCtn = 0;
                            $totalBuyPcs = 0;
                            $totalSaleCtn = 0;
                            $totalSalePcs = 0;
                            $totalProfitPcs = 0;
                            $totalLowStockLimit = 0;
                        @endphp

                        @foreach ($products as $index => $product)
                            @php
                                $pcsPerCarton = max($product->pcs_per_carton, 1);

                                // Prices
                                $buyPcs = $product->unit_price ?? 0;
                                $buyCtn = $buyPcs * $pcsPerCarton;
                                $salePcs = $product->selling_price ?? 0;
                                $saleCtn = $salePcs * $pcsPerCarton;

                                // Profit & Margin
                                $profitPcs = $salePcs - $buyPcs;
                                $marginPct = $buyPcs > 0 ? ($profitPcs / $buyPcs) * 100 : 0;

                                // Stocks
                                $stockPcs = $product->stock->quantity ?? 0;
                                $stockCtn = $stockPcs / $pcsPerCarton;
                                $minStockPcs = $product->min_stock_level ?? 0;

                                // Sums for Total Row
                                $totalStockCtn += $stockCtn;
                                $totalStockPcs += $stockPcs;
                                $totalBuyCtn += $buyCtn;
                                $totalBuyPcs += $buyPcs;
                                $totalSaleCtn += $saleCtn;
                                $totalSalePcs += $salePcs;
                                $totalProfitPcs += $profitPcs;
                                $totalLowStockLimit += $minStockPcs;
                            @endphp
                            <tr>
                                <td class="text-center">{{ $index + 1 }}</td>
                                <td class="text-left"><strong>{{ $product->name }}</strong></td>
                                <td class="text-center">{{ $product->code }}</td>

                                @if ($reportType === 'stock-summary')
                                    <td class="text-right">{{ number_format($stockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($stockPcs, 0) }}</td>
                                    <td class="text-center">
                                        @if ($stockPcs <= 0)
                                            <span
                                                style="color: #991b1b; font-weight: bold; background: #fef2f2; padding: 2px 4px;">Out
                                                of Stock</span>
                                        @elseif($stockPcs <= $minStockPcs)
                                            <span
                                                style="color: #b45309; font-weight: bold; background: #fffbeb; padding: 2px 4px;">Low
                                                Stock</span>
                                        @else
                                            <span style="color: #166534;">Good Stocked</span>
                                        @endif
                                    </td>
                                @elseif($reportType === 'low-stock')
                                    <td class="text-right">{{ number_format($minStockPcs, 0) }}</td>
                                    <td class="text-right">{{ number_format($stockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($stockPcs, 0) }}</td>
                                @elseif($reportType === 'non-moving')
                                    <td class="text-right">{{ number_format($stockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($stockPcs, 0) }}</td>
                                @elseif($reportType === 'out-of-stock')
                                    <td class="text-right">{{ number_format($stockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($stockPcs, 0) }}</td>
                                    <td class="text-right">{{ number_format($minStockPcs, 0) }}</td>
                                @elseif($reportType === 'stock-price-list')
                                    <td class="text-right">{{ number_format($stockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($stockPcs, 0) }}</td>
                                    <td class="text-right">{{ number_format($buyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($buyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($saleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($salePcs, 2) }}</td>
                                @elseif($reportType === 'buy-price')
                                    <td class="text-right">{{ number_format($buyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($buyPcs, 2) }}</td>
                                @elseif($reportType === 'sale-price')
                                    <td class="text-right">{{ number_format($saleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($salePcs, 2) }}</td>
                                @elseif($reportType === 'master-price-list')
                                    <td class="text-right">{{ number_format($buyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($buyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($saleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($salePcs, 2) }}</td>
                                @elseif($reportType === 'profit-margin')
                                    <td class="text-right">{{ number_format($buyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($buyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($saleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($salePcs, 2) }}</td>
                                    <td class="text-right" style="font-weight: bold;">
                                        {{ number_format($profitPcs, 2) }}</td>
                                    <td class="text-center"
                                        style="color: {{ $marginPct >= 0 ? '#166534' : '#991b1b' }}; font-weight: bold;">
                                        {{ number_format($marginPct, 1) }}%
                                    </td>
                                @else
                                    <td>-</td>
                                @endif
                            </tr>
                        @endforeach

                        @if (count($products) > 0)
                            <tr style="background-color: #f9fafb; font-weight: bold;">
                                <td colspan="3" class="text-right">Summary Total:</td>

                                @if ($reportType === 'stock-summary')
                                    <td class="text-right">{{ number_format($totalStockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalStockPcs, 0) }}</td>
                                    <td></td>
                                @elseif($reportType === 'low-stock')
                                    <td class="text-right">{{ number_format($totalLowStockLimit, 0) }}</td>
                                    <td class="text-right">{{ number_format($totalStockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalStockPcs, 0) }}</td>
                                @elseif($reportType === 'non-moving')
                                    <td class="text-right">{{ number_format($totalStockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalStockPcs, 0) }}</td>
                                @elseif($reportType === 'out-of-stock')
                                    <td class="text-right">{{ number_format($totalStockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalStockPcs, 0) }}</td>
                                    <td class="text-right">{{ number_format($totalLowStockLimit, 0) }}</td>
                                @elseif($reportType === 'stock-price-list')
                                    <td class="text-right">{{ number_format($totalStockCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalStockPcs, 0) }}</td>
                                    <td class="text-right">{{ number_format($totalBuyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalBuyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSaleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSalePcs, 2) }}</td>
                                @elseif($reportType === 'buy-price')
                                    <td class="text-right">{{ number_format($totalBuyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalBuyPcs, 2) }}</td>
                                @elseif($reportType === 'sale-price')
                                    <td class="text-right">{{ number_format($totalSaleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSalePcs, 2) }}</td>
                                @elseif($reportType === 'master-price-list')
                                    <td class="text-right">{{ number_format($totalBuyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalBuyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSaleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSalePcs, 2) }}</td>
                                @elseif($reportType === 'profit-margin')
                                    <td class="text-right">{{ number_format($totalBuyCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalBuyPcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSaleCtn, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSalePcs, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalProfitPcs, 2) }}</td>
                                    <td class="text-center">
                                        {{ number_format($totalBuyPcs > 0 ? ($totalProfitPcs / $totalBuyPcs) * 100 : 0, 1) }}%
                                    </td>
                                @else
                                    <td></td>
                                @endif
                            </tr>
                        @endif
                    </tbody>
                </table>

                @if (!$loop->last)
                    <div style="page-break-after: always;"></div>
                @endif
            @endforeach
        @endif
    </div>
</body>

</html>
