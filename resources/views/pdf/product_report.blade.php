<!DOCTYPE html>
<html>

<head>

    <meta charset="utf-8">

    <style>
        body {
            font-family: Arial, sans-serif;
            font-size: 11px;
            color: #1e293b;
        }

        .wrapper {
            width: 100%;
        }

        .header {
            text-align: center;
            margin-bottom: 15px;
        }

        .header h1 {
            font-size: 22px;
            margin: 0;
            text-transform: uppercase;
        }

        .header h2 {
            font-size: 16px;
            margin: 4px 0;
            border-bottom: 2px solid #567C8D;
            display: inline-block;
            padding-bottom: 2px;
        }

        .header p {
            font-size: 10px;
            letter-spacing: 2px;
            color: #64748b;
        }

        .meta {
            width: 100%;
            border: 1px solid #e2e8f0;
            border-collapse: collapse;
            margin-bottom: 15px;
        }

        .meta td {
            padding: 8px;
            vertical-align: top;
        }

        .meta .right {
            text-align: right;
        }

        table.report {
            width: 100%;
            border-collapse: collapse;
        }

        table.report th,
        table.report td {
            border: 1px solid #cbd5e1;
            padding: 6px;
        }

        table.report th {
            background: #f1f5f9;
            font-weight: bold;
        }

        .small {
            font-size: 9px;
            color: #64748b;
        }

        .bold {
            font-weight: bold;
        }

        .right {
            text-align: right;
        }

        .center {
            text-align: center;
        }

        .footer {
            margin-top: 40px;
        }

        .signature {
            width: 150px;
            text-align: center;
            float: right;
        }

        .signature-line {
            border-top: 1px solid #000;
            margin-bottom: 3px;
        }
    </style>

</head>

<body>

    <div class="wrapper">

        <div class="header">

            <h1>{{ auth()->user()->depot->name }}</h1>

            <h2>{{ $depot->name ?? 'DEPOT REPORT' }}</h2>

            <p>{{ strtoupper($reportType) }}</p>

        </div>
        @php
            $totalPcs = 0;
            $totalCtn = 0;
            $totalBuyValue = 0;
            $totalSaleValue = 0;
        @endphp

        <table class="meta">

            <tr style="display: flex; gap:10%">

                <td style="padding: 10px; display: flex; flex-direction: column; gap: 5px;">

                    <div class="small">Supplier</div>

                    <div class="bold">
                        {{ $supplier->company_name ?? 'All Suppliers' }}
                    </div>

                    <div class="small">
                        {{ $supplier->phone ?? 'N/A' }}
                    </div>

                </td>

                <td style="padding: 10px; display: flex; flex-direction: column; gap: 5px;">

                    <div class="small">Report Info</div>

                    <div>
                        Type: {{ str_replace('-', ' ', $reportType) }}
                    </div>

                    <div>
                        Date: {{ date('d/m/Y') }}
                    </div>

                </td>

            </tr>

        </table>



        <table class="report">

            <thead>

                <tr>

                    <th width="40">SL</th>
                    <th>Product</th>

                    @if ($reportType == 'buy-price' || $reportType == 'combined-price')
                        <th width="100">Buy</th>
                    @endif

                    @if ($reportType == 'sale-price' || $reportType == 'combined-price')
                        <th width="100">Sale</th>
                    @endif

                    @if (str_contains($reportType, 'stock'))
                        <th width="100">Stock</th>
                    @endif

                    @if ($reportType == 'stock-price-list')
                        <th width="120">Value (Buy)</th>
                        <th width="120">Value (Sale)</th>
                    @endif

                </tr>

            </thead>

            <tbody>

                @foreach ($products as $i => $row)
                    @php
                        $totalPcs += $row->stock_in_pcs;
                        $totalCtn += $row->stock_in_pcs / $row->pcs_per_carton;
                        $totalBuyValue += $row->stock_in_pcs * $row->buy_price_small_unit;
                        $totalSaleValue += $row->stock_in_pcs * $row->sale_price_small_unit;
                    @endphp
                    <tr>

                        <td class="center">{{ $i + 1 }}</td>

                        <td>

                            <div class="bold">{{ $row->name }}</div>
                        </td>

                        @if ($reportType == 'buy-price' || $reportType == 'combined-price')
                            <td class="right" style="display: flex; flex-direction: column; gap:2px;">
                                <span>Pcs:{{ $row->buy_price_big_unit }}/-</span>
                                <span>Ctn:{{ $row->buy_price_small_unit }}/-</span>
                            </td>
                        @endif

                        @if ($reportType == 'sale-price' || $reportType == 'combined-price')
                            <td class="right" style="display: flex; flex-direction: column; gap:2px;">
                                <span>Ctn:{{ $row->sale_price_big_unit }}/-</span>
                                <span>Pcs:{{ $row->sale_price_small_unit }}/-</span>
                            </td>
                        @endif

                        @if (str_contains($reportType, 'stock'))
                            <td class="right" style="display: flex; flex-direction: column; gap:2px;">
                                <span>{{ $row->stock_in_pcs / $row->pcs_per_carton }}Ctn</span>
                                <span>
                                    {{ $row->stock_in_pcs }}Pcs
                                </span>
                            </td>
                        @endif

                        @if ($reportType == 'stock-price-list')
                            <td class="right">
                                <span>{{ $row->stock_in_pcs * $row->buy_price_small_unit }}/-</span>
                            </td>
                            <td class="right">
                                <span>{{ $row->stock_in_pcs * $row->sale_price_small_unit }}/-</span>
                            </td>
                        @endif
                    </tr>
                @endforeach

            </tbody>
            <tr style="font-weight:bold;background:#f1f5f9;">
                <td colspan="2" class="right">TOTAL</td>

                @if ($reportType == 'buy-price' || $reportType == 'combined-price')
                    <td></td>
                @endif

                @if ($reportType == 'sale-price' || $reportType == 'combined-price')
                    <td></td>
                @endif

                @if (str_contains($reportType, 'stock'))
                    <td class="right">
                        <div>{{ number_format($totalCtn, 2) }} Ctn</div>
                        <div>{{ number_format($totalPcs) }} Pcs</div>
                    </td>
                @endif

                @if ($reportType == 'stock-price-list')
                    <td class="right">
                        {{ number_format($totalBuyValue) }}/-
                    </td>

                    <td class="right">
                        {{ number_format($totalSaleValue) }}/-
                    </td>
                @endif
            </tr>
        </table>



        <div class="footer">

            <div>
                Total Products: {{ count($products) }}
            </div>

            <div class="signature">

                <div class="signature-line"></div>

                Authorized Signature

            </div>

        </div>

    </div>

</body>

</html>
