<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>{{ ucwords(str_replace('-', ' ', $reportType)) }}</title>
    @php
        $colors = [
            '#0d9488',
            '#1e40af',
            '#b91c1c',
            '#15803d',
            '#7e22ce',
            '#a21caf',
            '#c2410c',
            '#0369a1',
            '#4d7c0f',
            '#be123c',
            '#0f172a',
            '#334155',
            '#475569',
            '#64748b',
            '#1e293b',
            '#334155',
            '#020617',
            '#1c1917',
            '#44403c',
            '#451a03',
            '#78350f',
            '#713f12',
            '#3f6212',
            '#166534',
            '#065f46',
            '#0f766e',
            '#0e7490',
            '#1d4ed8',
            '#1e40af',
            '#3730a3',
            '#5b21b6',
            '#6d28d9',
            '#7e22ce',
            '#86198f',
            '#9d174d',
            '#9f1239',
            '#be123c',
            '#dc2626',
            '#b91c1c',
            '#991b1b',
            '#7f1d1d',
            '#7c2d12',
            '#c2410c',
            '#9a3412',
            '#ea580c',
            '#f97316',
            '#c2410c',
            '#854d0e',
            '#a16207',
            '#ca8a04',
            '#422006',
            '#713f12',
            '#365314',
            '#166534',
            '#064e3b',
            '#134e4a',
            '#164e63',
            '#1e3a8a',
            '#312e81',
            '#4c1d95',
            '#581c87',
            '#701a75',
            '#831843',
            '#881337',
            '#000000',
            '#171717',
            '#262626',
            '#404040',
            '#525252',
            '#022c22',
            '#064e3b',
            '#042f2e',
            '#083344',
            '#172554',
            '#1e1b4b',
            '#2e1065',
            '#4a044e',
            '#500724',
            '#450a07',
            '#431407',
            '#27272a',
            '#3f3f46',
            '#52525b',
            '#18181b',
            '#09090b',
            '#422006',
            '#541919',
            '#2d0630',
            '#062d30',
            '#192f54',
            '#2c5419',
            '#544c19',
            '#541919',
            '#195454',
            '#3e1954',
            '#54193a',
            '#19542a',
            '#333333',
            '#222222',
            '#111111',
        ];
        $depotId = $depot->id ?? 1;
        $colorIndex = ($depotId - 1) % 10;
        $selectedColor = $colors[$colorIndex];

        $chunks = $products->chunk(25);
    @endphp

    <style>
        @page {
            size: A4;
            margin: 0;
        }

        body {
            font-family: 'Arial', sans-serif;
            font-size: 11px;
            color: #333;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }

        .header-fixed {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 150px;
            z-index: 1000;
            padding-top: 20px;
        }

        .footer-fixed {
            position: fixed;
            bottom: 20px;
            left: 0;
            right: 0;
            height: 100px;
            z-index: 1000;
            padding: 0 40px;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 160px;
        }

        .print-footer-space {
            height: 110px;
        }

        .content-area {
            padding: 0 40px;
        }


        .primary-color {
            color: {{ $selectedColor }};
        }

        .company-name {
            font-size: 22px;
            font-weight: bold;
            text-align: center;
            margin: 0;
            text-transform: uppercase;
        }

        /* Table Styles */
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
        }

        table.data-table th {
            background-color: #f3f4f6;
            border: 1px solid #999;
            padding: 5px;
            font-size: 10px;
        }

        table.data-table td {
            border: 1px solid #ccc;
            padding: 4px;
            text-align: center;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right !important;
        }

        /* Signatures */
        .signature-container {
            width: 100%;
            margin-top: 10px;
        }

        .signature-box {
            width: 30%;
            float: left;
            text-align: center;
            border-top: 1px solid #333;
            padding-top: 5px;
            margin: 0 1.6%;
            font-size: 10px;
            font-weight: bold;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        .info-label {
            font-weight: bold;
            font-size: 12px;
        }
    </style>
</head>

<body>
    <div class="header-fixed">
        <div class="corner-design"></div>
        <div style="width:90%; margin:auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
            {{-- <p style="text-align:center; margin: 3px 0;">{{ $depot->address ?? 'N/A' }}</p> --}}
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                Report: <span class="">{{ strtoupper(str_replace('-', ' ', $reportType)) }}</span>
            </p>
        </div>

        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Supplier:</span> {{ $supplier->company_name ?? 'All Suppliers' }}<br>
                <span class="info-label">Contact:</span> {{ $supplier->phone ?? 'N/A' }}
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Date:</span> {{ date('d-M-Y h:i A') }}<br>
                <span class="info-label">Generated By:</span> {{ auth()->user()->name ?? 'System' }}
            </div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">

            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <!DOCTYPE html>
    <html lang="en">

    <head>
        <meta charset="UTF-8">
        <title>{{ ucwords(str_replace('-', ' ', $reportType)) }}</title>
        @php
            $colors = [
                '#0d9488',
                '#1e40af',
                '#b91c1c',
                '#15803d',
                '#7e22ce',
                '#a21caf',
                '#c2410c',
                '#0369a1',
                '#4d7c0f',
                '#be123c',
                '#0f172a',
                '#334155',
                '#475569',
                '#64748b',
                '#1e293b',
                '#334155',
                '#020617',
                '#1c1917',
                '#44403c',
                '#451a03',
                '#78350f',
                '#713f12',
                '#3f6212',
                '#166534',
                '#065f46',
                '#0f766e',
                '#0e7490',
                '#1d4ed8',
                '#1e40af',
                '#3730a3',
                '#5b21b6',
                '#6d28d9',
            ];
            $depotId = $depot->id ?? 1;
            $colorIndex = ($depotId - 1) % count($colors);
            $selectedColor = $colors[$colorIndex];

            // Products chunk logic
            $chunks = $products->chunk(25);
        @endphp

        <style>
            @page {
                size: A4;
                margin: 0;
            }

            body {
                font-family: 'Arial', sans-serif;
                font-size: 11px;
                color: #333;
                margin: 0;
                padding: 0;
                line-height: 1.4;
            }

            .header-fixed {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                height: 150px;
                z-index: 1000;
                padding-top: 20px;
            }

            .footer-fixed {
                position: fixed;
                bottom: 20px;
                left: 0;
                right: 0;
                height: 100px;
                z-index: 1000;
                padding: 0 40px;
            }

            .main-wrapper {
                width: 100%;
                border-collapse: collapse;
            }

            .print-header-space {
                height: 160px;
            }

            .print-footer-space {
                height: 110px;
            }

            .content-area {
                padding: 0 40px;
            }

            .primary-color {
                color: {{ $selectedColor }};
            }

            .company-name {
                font-size: 22px;
                font-weight: bold;
                text-align: center;
                margin: 0;
                text-transform: uppercase;
            }

            table.data-table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 5px;
            }

            table.data-table th {
                background-color: #f3f4f6;
                border: 1px solid #999;
                padding: 5px;
                font-size: 10px;
            }

            table.data-table td {
                border: 1px solid #ccc;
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
            }

            .clearfix::after {
                content: "";
                clear: both;
                display: table;
            }

            .info-label {
                font-weight: bold;
                font-size: 11px;
            }
        </style>
    </head>

    <body>
        <div class="header-fixed">
            <div style="width:90%; margin:auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
                <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
                <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                    Report: {{ strtoupper(str_replace('-', ' ', $reportType)) }}
                </p>
            </div>

            <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
                <div style="float: left; width: 50%;">
                    <span class="info-label">Supplier:</span> {{ $supplier->company_name ?? 'All Suppliers' }}<br>
                    <span class="info-label">Contact:</span> {{ $supplier->phone ?? 'N/A' }}
                </div>
                <div style="float: right; width: 50%; text-align: right;">
                    <span class="info-label">Date:</span> {{ date('d-M-Y h:i A') }}<br>
                    <span class="info-label">Generated By:</span> {{ auth()->user()->name ?? 'System' }}
                </div>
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
                                @foreach ($chunks as $index => $items)
                                    <table class="data-table">
                                        <thead>
                                            <tr>
                                                <th width="30">SL</th>
                                                <th class="text-left">Product Name</th>

                                                {{-- Dynamic Headers --}}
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
                                                    <th>Total</th>
                                                @elseif($reportType == 'buy-price')
                                                    <th>Buy <br>Price/Ctn</th>
                                                    <th>Buy <br>Price/Pcs</th>
                                                @elseif($reportType == 'sale-price')
                                                    <th>Sale <br>Price/Ctn</th>
                                                    <th>Sale <br>Price/Pcs</th>
                                                @elseif($reportType == 'master-price-list')
                                                    <th>Buy/Ctn</th>
                                                    <th>Buy/Pcs</th>
                                                    <th>Sale/Ctn</th>
                                                    <th>Sale/Pcs</th>
                                                @endif
                                            </tr>
                                        </thead>
                                        <tbody>
                                            @foreach ($items as $key => $product)
                                                <tr>
                                                    <td>{{ $index * 25 + ($key + 1) }}</td>
                                                    <td class="text-left">{{ $product->name }} ({{ $product->code }})
                                                    </td>

                                                    @if (in_array($reportType, ['stock-summary', 'low-stock', 'non-moving', 'out-of-stock']))
                                                        <td>{{ number_format($product->stock_in_pcs / ($product->pcs_per_carton ?: 1), 2) }}
                                                        </td>
                                                        <td>{{ number_format($product->stock_in_pcs, 0) }}
                                                            {{ $product->small_unit_name }}</td>
                                                    @elseif($reportType == 'stock-price-list')
                                                        @php
                                                            $stockCtn =
                                                                $product->stock_in_pcs /
                                                                ($product->pcs_per_carton ?: 1);
                                                            $rowTotalBuy = $stockCtn * $product->buy_price_big_unit;
                                                            $rowTotalSale = $stockCtn * $product->sale_price_big_unit;
                                                        @endphp
                                                        <td>{{ number_format($stockCtn, 2) }}</td>
                                                        <td>{{ number_format($product->stock_in_pcs, 0) }}</td>
                                                        <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                        <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->sale_price_small_unit, 2) }}
                                                        </td>
                                                        <td style="font-weight: bold; font-size: 9px;">
                                                            B: {{ number_format($rowTotalBuy, 2) }} <br>
                                                            S: {{ number_format($rowTotalSale, 2) }}
                                                        </td>
                                                    @elseif($reportType == 'buy-price')
                                                        <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                    @elseif($reportType == 'sale-price')
                                                        <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->sale_price_small_unit, 2) }}
                                                        </td>
                                                    @elseif($reportType == 'master-price-list')
                                                        <td>{{ number_format($product->buy_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->buy_price_small_unit, 2) }}</td>
                                                        <td>{{ number_format($product->sale_price_big_unit, 2) }}</td>
                                                        <td>{{ number_format($product->sale_price_small_unit, 2) }}
                                                        </td>
                                                    @endif
                                                </tr>
                                            @endforeach

                                            {{-- Total Row: Only shows on the last page/chunk --}}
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
                                                                fn($p) => ($p->stock_in_pcs /
                                                                    ($p->pcs_per_carton ?: 1)) *
                                                                    $p->buy_price_big_unit,
                                                            );
                                                            $grandTotalSale = $products->sum(
                                                                fn($p) => ($p->stock_in_pcs /
                                                                    ($p->pcs_per_carton ?: 1)) *
                                                                    $p->sale_price_big_unit,
                                                            );
                                                        @endphp
                                                        <td>{{ number_format($products->sum(fn($p) => $p->stock_in_pcs / ($p->pcs_per_carton ?: 1)), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('stock_in_pcs'), 0) }}</td>
                                                        <td>.
                                                        </td>
                                                        <td>.
                                                        </td>
                                                        <td>.
                                                        </td>
                                                        <td>.
                                                        </td>
                                                        <td style="background: #e5e7eb;">
                                                            B: {{ number_format($grandTotalBuy, 2) }} <br>
                                                            S: {{ number_format($grandTotalSale, 2) }}
                                                        </td>
                                                    @elseif($reportType == 'buy-price')
                                                        <td>{{ number_format($products->sum('buy_price_big_unit'), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('buy_price_small_unit'), 2) }}
                                                        </td>
                                                    @elseif($reportType == 'sale-price')
                                                        <td>{{ number_format($products->sum('sale_price_big_unit'), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('sale_price_small_unit'), 2) }}
                                                        </td>
                                                    @elseif($reportType == 'master-price-list')
                                                        <td>{{ number_format($products->sum('buy_price_big_unit'), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('buy_price_small_unit'), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('sale_price_big_unit'), 2) }}
                                                        </td>
                                                        <td>{{ number_format($products->sum('sale_price_small_unit'), 2) }}
                                                        </td>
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
</body>

</html>
