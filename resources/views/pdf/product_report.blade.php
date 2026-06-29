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
        $depotId = $depot->id ?? 1;
        $colorIndex = ($depotId - 1) % 10;
        $selectedColor = $colors[$colorIndex];
        $perPage = $reportType == 'stock-price-list' || $reportType == 'profit-margin' ? 18 : 30;
        $chunks = $products->chunk($perPage);
    @endphp
    <style>
        @page {
            size: A4;
            margin: 0;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }

        .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.08;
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
            top: 60px;
            left: 0;
            right: 0;
            bottom: 0;
            height: 180px;
            z-index: 1000;
        }

        .footer-fixed {
            position: fixed;
            bottom: -10px;
            left: 0;
            right: 40px;
            height: 80px;
            z-index: 1000;
            padding: 0 10px;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 190px;
        }

        .print-footer-space {
            height: 90px;
        }

        .content-area {
            padding: 0 40px;
            font-size: 13px !important;
        }

        .primary-color {
            color: {{ $selectedColor }};
        }

        .company-name {
            font-size: 22px;
            font-weight: bold;
            text-align: center;
            margin: 0;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            font-size: 11px;
        }

        table.data-table th {
            background-color: #f3f4f6;
            border: 1px solid #999;
            padding: 5px;
            font-weight: bold;
            text-align: center;
        }

        table.data-table td {
            border: 1px solid #999;
            padding: 4px;
            text-align: center;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right !important;
        }

        .signature-container {
            width: 100%;
            margin-top: 10px;
        }

        .signature-box {
            width: 30%;
            float: right;
            text-align: center;
            border-top: 1px solid #333;
            padding-top: 5px;
            font-weight: bold;
            font-size: 11px;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        .info-label {
            font-size: 13px;
            font-weight: bold;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company Name' }}</div>
    <div class="header-fixed">
        <div style="width:90%; margin:auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                <span>{{ ucfirst(strtolower(substr(preg_replace('/-/', ' ', $reportType), 0, 20))) }}</span>
            </p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;"><span class="info-label">Supplier:</span>
                {{ $supplier->company_name ?? 'All Suppliers' }}<br><span class="info-label">Contact:</span>
                {{ $supplier->phone ?? 'N/A' }}</div>
            <div style="float: right; width: 50%; text-align: right;"><span class="info-label">Date:</span>
                {{ date('d-M-Y h:i A') }}<br><span class="info-label">Generated By:</span>
                {{ auth()->user()->depot->owner_name ?? 'System' }}</div>
        </div>
    </div>
    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>
    <table class="main-wrapper">
        <thead>
            <tr>
                <td>
                    <div class="print-header-space"></div>
                </td>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>
                    <div class="content-area">
                        @if ($products->isEmpty())
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th width="30">SL</th>
                                        <th class="text-left">Product Name</th>
                                        @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                                            <th>Stock (Ctn)</th>
                                            <th>Stock (Pcs)</th>
                                        @endif
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colspan="10" style="padding: 20px; color: #666;">No products found
                                            matching the criteria.</td>
                                    </tr>
                                </tbody>
                            </table>
                        @else
                            @php $globalSerial = 1; @endphp
                            @foreach ($chunks as $index => $items)
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th width="30">SL</th>
                                            <th class="text-left">Product Name</th>
                                            @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                                                <th>Stock (Ctn)</th>
                                                <th>Stock (Pcs)</th>
                                            @elseif($reportType == 'stock-price-list')
                                                <th>Stock (Ctn)</th>
                                                <th>Stock (Pcs)</th>
                                                <th>Price/Ctn <br> (Buy)</th>
                                                <th>Price/Pcs<br> (Buy)</th>
                                                <th>Price/Ctn<br> (Sale)</th>
                                                <th>Price/Pcs<br> (Sale)</th>
                                                <th>Total <br>(Buy-B/Sale-S)</th>
                                            @elseif($reportType == 'buy-price')
                                                <th>Buy <br>Price/Ctn</th>
                                                <th><br>Pcs/Ctn</th>
                                                <th>Buy <br>Price/Pcs</th>
                                            @elseif($reportType == 'sale-price')
                                                <th>Sale <br>Price/Ctn</th>
                                                <th> <br>Pcs/Ctn</th>
                                                <th>Sale <br>Price/Pcs</th>
                                            @elseif($reportType == 'master-price-list')
                                                <th>Buy/Ctn</th>
                                                <th>Buy/Pcs</th>
                                                <th>Pcs/Ctn</th>
                                                <th>Sale/Ctn</th>
                                                <th>Sale/Pcs</th>
                                            @elseif($reportType == 'profit-margin')
                                                <th>Buy Price (Ctn)</th>
                                                <th>Buy Price (Pcs)</th>
                                                <th>Sale Price (Ctn)</th>
                                                <th>Sale Price (Pcs)</th>
                                                <th>Profit (Ctn)</th>
                                                <th>Profit (Pcs)</th>
                                                <th>Margin (%)</th>
                                            @endif
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach ($items as $product)
                                            <tr>
                                                <td>{{ $globalSerial++ }}</td>
                                                <td class="text-left">{{ $product->name }} -
                                                    {{ number_format($product->pcs_per_carton, 0) }}/Ctn</td>
                                                @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                                                    <td>{{ number_format($product->stock_in_pcs / ($product->pcs_per_carton ?: 1), 2) }}
                                                    </td>
                                                    <td>{{ number_format($product->stock_in_pcs, 0) }}
                                                        {{ $product->small_unit_name }}</td>
                                                @elseif($reportType == 'stock-price-list')
                                                    @php
                                                        $stockCtn =
                                                            $product->stock_in_pcs / ($product->pcs_per_carton ?: 1);
                                                        $rowTotalBuy = $stockCtn * $product->buy_price_big_unit;
                                                        $rowTotalSale = $stockCtn * $product->sale_price_big_unit;
                                                    @endphp
                                                    <td>{{ number_format($stockCtn, 2) }}</td>
                                                    <td>{{ number_format($product->stock_in_pcs, 0) }}</td>
                                                    <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                    <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->sale_price_small_unit, 2) }}</td>
                                                    <td style="font-size: 12px;">B:
                                                        {{ number_format($rowTotalBuy, 2) }} <br> S:
                                                        {{ number_format($rowTotalSale, 2) }}</td>
                                                @elseif($reportType == 'buy-price')
                                                    <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->pcs_per_carton, 2) }}</td>
                                                    <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                @elseif($reportType == 'sale-price')
                                                    <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->pcs_per_carton, 2) }}</td>
                                                    <td>{{ number_format($product->sale_price_small_unit, 2) }}</td>
                                                @elseif($reportType == 'master-price-list')
                                                    <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                    <td>{{ number_format($product->pcs_per_carton, 2) }}</td>
                                                    <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                    <td>{{ number_format($product->sale_price_small_unit, 2) }}</td>
                                                @elseif($reportType == 'profit-margin')
                                                    @php
                                                        $buyPriceCtn = $product->buy_price_big_unit;
                                                        $buyPricePcs = $product->buy_price_small_unit;
                                                        $salePriceCtn = $product->sale_price_big_unit;
                                                        $salePricePcs = $product->sale_price_small_unit;
                                                        $profitCtn = $salePriceCtn - $buyPriceCtn;
                                                        $profitPcs = $salePricePcs - $buyPricePcs;
                                                        $marginCtn =
                                                            $buyPriceCtn > 0 ? ($profitCtn / $buyPriceCtn) * 100 : 0;
                                                    @endphp
                                                    <td>{{ number_format($buyPriceCtn, 2) }}</td>
                                                    <td>{{ number_format($buyPricePcs, 2) }}</td>
                                                    <td>{{ number_format($salePriceCtn, 2) }}</td>
                                                    <td>{{ number_format($salePricePcs, 2) }}</td>
                                                    <td>{{ number_format($profitCtn, 2) }}</td>
                                                    <td>{{ number_format($profitPcs, 2) }}</td>
                                                    <td>{{ number_format($marginCtn, 2) }}%</td>
                                                @endif
                                            </tr>
                                        @endforeach
                                        @if ($loop->last)
                                            <tr style="background-color: #f3f4f6; font-weight: bold;">
                                                <td colspan="2" class="text-right">Total:</td>
                                                @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                                                    <td>{{ number_format($products->sum(fn($p) => $p->stock_in_pcs / ($p->pcs_per_carton ?: 1)), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('stock_in_pcs'), 0) }}</td>
                                                @elseif($reportType == 'stock-price-list')
                                                    @php
                                                        $grandTotalBuy = $products->sum(
                                                            fn($p) => ($p->stock_in_pcs / ($p->pcs_per_carton ?: 1)) *
                                                                $p->buy_price_big_unit,
                                                        );
                                                        $grandTotalSale = $products->sum(
                                                            fn($p) => ($p->stock_in_pcs / ($p->pcs_per_carton ?: 1)) *
                                                                $p->sale_price_big_unit,
                                                        );
                                                    @endphp
                                                    <td>{{ number_format($products->sum(fn($p) => $p->stock_in_pcs / ($p->pcs_per_carton ?: 1)), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('stock_in_pcs'), 0) }}</td>
                                                    <td>.</td>
                                                    <td>.</td>
                                                    <td>.</td>
                                                    <td>.</td>
                                                    <td style="background: #e5e7eb; font-size: 12px;">B:
                                                        {{ number_format($grandTotalBuy, 2) }} <br> S:
                                                        {{ number_format($grandTotalSale, 2) }}</td>
                                                @elseif($reportType == 'buy-price')
                                                    <td>{{ number_format($products->sum('buy_price_big_unit'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('pcs_per_carton'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('buy_price_small_unit'), 2) }}
                                                    </td>
                                                @elseif($reportType == 'sale-price')
                                                    <td>{{ number_format($products->sum('sale_price_big_unit'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('pcs_per_carton'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('sale_price_small_unit'), 2) }}
                                                    </td>
                                                @elseif($reportType == 'master-price-list')
                                                    <td>{{ number_format($products->sum('buy_price_big_unit'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('buy_price_small_unit'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('pcs_per_carton'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('sale_price_big_unit'), 2) }}
                                                    </td>
                                                    <td>{{ number_format($products->sum('sale_price_small_unit'), 2) }}
                                                    </td>
                                                @elseif($reportType == 'profit-margin')
                                                    @php
                                                        $totalBuyCtn = $products->sum('buy_price_big_unit');
                                                        $totalBuyPcs = $products->sum('buy_price_small_unit');
                                                        $totalSaleCtn = $products->sum('sale_price_big_unit');
                                                        $totalSalePcs = $products->sum('sale_price_small_unit');
                                                        $totalProfitCtn = $totalSaleCtn - $totalBuyCtn;
                                                        $totalProfitPcs = $totalSalePcs - $totalBuyPcs;
                                                        $avgMarginCtn =
                                                            $totalBuyCtn > 0
                                                                ? ($totalProfitCtn / $totalBuyCtn) * 100
                                                                : 0;
                                                    @endphp
                                                    <td>{{ number_format($totalBuyCtn, 2) }}</td>
                                                    <td>{{ number_format($totalBuyPcs, 2) }}</td>
                                                    <td>{{ number_format($totalSaleCtn, 2) }}</td>
                                                    <td>{{ number_format($totalSalePcs, 2) }}</td>
                                                    <td>{{ number_format($totalProfitCtn, 2) }}</td>
                                                    <td>{{ number_format($totalProfitPcs, 2) }}</td>
                                                    <td>{{ number_format($avgMarginCtn, 2) }}%</td>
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
                </td>
            </tr>
        </tbody>
        <tfoot>
            <tr>
                <td>
                    <div class="print-footer-space"></div>
                </td>
            </tr>
        </tfoot>
    </table>
</body>

</html>
