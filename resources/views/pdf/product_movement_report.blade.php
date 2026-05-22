<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Product Movement Report</title>
    @php
        // Color logic based on depot ID (same as existing)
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
        $colorIndex = ($depotId - 1) % count($colors);
        $selectedColor = $colors[$colorIndex];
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
            top: 60px;
            left: 0;
            right: 0;
            height: 180px;
            z-index: 1000;
        }

        .footer-fixed {
            position: fixed;
            bottom: -10px;
            left: 0;
            right: 40px;
            height: 40px;
            z-index: 1000;
            padding: 0 10px;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 180px;
        }

        .print-footer-space {
            height: 50px;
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
            text-align: center;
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

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        .info-label {
            font-weight: bold;
        }
    </style>
</head>

<body>
    <!-- Fixed Header -->
    <div class="header-fixed">
        <div style="width:90%; margin:auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                Report: <span class="primary-color">PRODUCT MOVEMENT LEDGER</span>
            </p>
        </div>

        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Product:</span> {{ $product->name }} ({{ $product->code }})<br>
                <span class="info-label">Supplier:</span>
                {{ $supplier->company_name ?? ($product->supplier->company_name ?? 'All') }}
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Date Range:</span>
                {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'All' }}
                to
                {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'All' }}<br>
                <span class="info-label">Generated On:</span> {{ date('d-m-Y h:i A') }}
            </div>
        </div>
    </div>

    <!-- Fixed Footer (empty) -->
    <div class="footer-fixed"></div>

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
                        @php
                            $hasData =
                                $purchases->isNotEmpty() ||
                                $purchaseReturns->isNotEmpty() ||
                                $sales->isNotEmpty() ||
                                $salesReturns->isNotEmpty();
                        @endphp

                        @if (!$hasData)
                            <div style="text-align:center; padding:30px; color:#888;">
                                No movement found for the selected product and date range.
                            </div>
                        @else
                            <!-- Purchase Table -->
                            @if ($purchases->isNotEmpty())
                                <div class="section-title">📥 Purchase History</div>
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>SL</th>
                                            <th class="text-left">Product Name</th>
                                            <th>Invoice No.</th>
                                            <th>Pcs</th>
                                            <th>Ctn</th>
                                            <th>Price/Pcs</th>
                                            <th>Price/Ctn</th>
                                            <th>Total Price</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach ($purchases as $item)
                                            <tr>
                                                <td>{{ $item->sl }}</td>
                                                <td class="text-left">{{ $item->product_name }}</td>
                                                <td>{{ $item->invoice_no }}</td>
                                                <td class="text-right">{{ number_format($item->pcs, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->ctn, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->price_per_pcs, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->price_per_ctn, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                    <tfoot>
                                        <tr style="background-color: #f3f4f6; font-weight: bold;">
                                            <td colspan="7" class="text-right">Total</td>
                                            <td class="text-right">
                                                {{ number_format($purchases->sum('total_price'), 2) }}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            @endif

                            <!-- Purchase Return Table -->
                            @if ($purchaseReturns->isNotEmpty())
                                <div class="section-title">↩️ Purchase Return History</div>
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>SL</th>
                                            <th class="text-left">Product Name</th>
                                            <th>Return Invoice No.</th>
                                            <th>Pcs</th>
                                            <th>Ctn</th>
                                            <th>Price/Pcs</th>
                                            <th>Price/Ctn</th>
                                            <th>Total Price</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach ($purchaseReturns as $item)
                                            <tr>
                                                <td>{{ $item->sl }}</td>
                                                <td class="text-left">{{ $item->product_name }}</td>
                                                <td>{{ $item->invoice_no }}</td>
                                                <td class="text-right">{{ number_format($item->pcs, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->ctn, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->price_per_pcs, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->price_per_ctn, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                    <tfoot>
                                        <tr style="background-color: #f3f4f6; font-weight: bold;">
                                            <td colspan="7" class="text-right">Total</td>
                                            <td class="text-right">
                                                {{ number_format($purchaseReturns->sum('total_price'), 2) }}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            @endif

                            <!-- Sale Table -->
                            @if ($sales->isNotEmpty())
                                <div class="section-title">📤 Sale History</div>
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>SL</th>
                                            <th class="text-left">Product Name</th>
                                            <th>Invoice No.</th>
                                            <th>Pcs</th>
                                            <th>Ctn</th>
                                            <th>Price/Pcs</th>
                                            <th>Price/Ctn</th>
                                            <th>Total Price</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach ($sales as $item)
                                            <tr>
                                                <td>{{ $item->sl }}</td>
                                                <td class="text-left">{{ $item->product_name }}</td>
                                                <td>{{ $item->invoice_no }}</td>
                                                <td class="text-right">{{ number_format($item->pcs, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->ctn, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->price_per_pcs, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->price_per_ctn, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                    <tfoot>
                                        <tr style="background-color: #f3f4f6; font-weight: bold;">
                                            <td colspan="7" class="text-right">Total</td>
                                            <td class="text-right">{{ number_format($sales->sum('total_price'), 2) }}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            @endif

                            <!-- Sales Return Table -->
                            @if ($salesReturns->isNotEmpty())
                                <div class="section-title">🔄 Sales Return History</div>
                                <table class="data-table">
                                    <thead>
                                        <tr>
                                            <th>SL</th>
                                            <th class="text-left">Product Name</th>
                                            <th>Return Invoice No.</th>
                                            <th>Pcs</th>
                                            <th>Ctn</th>
                                            <th>Price/Pcs</th>
                                            <th>Price/Ctn</th>
                                            <th>Total Price</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach ($salesReturns as $item)
                                            <tr>
                                                <td>{{ $item->sl }}</td>
                                                <td class="text-left">{{ $item->product_name }}</td>
                                                <td>{{ $item->invoice_no }}</td>
                                                <td class="text-right">{{ number_format($item->pcs, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->ctn, 2) }}</td>
                                                <td class="text-right">{{ number_format($item->price_per_pcs, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->price_per_ctn, 2) }}
                                                </td>
                                                <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                    <tfoot>
                                        <tr style="background-color: #f3f4f6; font-weight: bold;">
                                            <td colspan="7" class="text-right">Total</td>
                                            <td class="text-right">
                                                {{ number_format($salesReturns->sum('total_price'), 2) }}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            @endif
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
