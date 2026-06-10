<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Monthly / Yearly Profit Report</title>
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
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }

        .header-fixed {
            position: fixed;
            top: 40px;
            left: 0;
            right: 0;
            height: 160px;
            z-index: 1000;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 200px;
        }

        .print-footer-space {
            height: 80px;
        }

        .content-area {
            padding: 0 30px;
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
            margin-top: 10px;
            font-size: 9px;
        }

        table.data-table th {
            background-color: #f3f4f6;
            border: 1px solid #999;
            padding: 5px;
            font-weight: 700;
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

        .summary-box {
            margin-top: 15px;
            background: #f9fafb;
            border: 1px solid #ddd;
            padding: 8px;
            font-size: 10px;
        }

        .fw-bold {
            font-weight: bold;
        }

        .profit-positive {
            color: #15803d;
            font-weight: bold;
        }
    </style>
</head>

<body>
    <!-- Fixed Header -->
    <div class="header-fixed">
        <div style="width:90%; margin:0 auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                Monthly / Yearly Profit Report
            </p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Period:</span> {{ $period_label }}<br>
                <span class="info-label">Generated:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                <span class="info-label">By:</span> {{ auth()->user()->depot->owner_name ?? 'System' }}
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Date Range:</span>
                {{ date('d-m-Y', strtotime($start_date)) }} to {{ date('d-m-Y', strtotime($end_date)) }}
            </div>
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
                        @if (count($reportData) === 0)
                            <p style="text-align:center; margin-top:50px;">No sales found for the selected period.</p>
                        @else
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Date</th>
                                        <th>Invoice No.</th>
                                        <th>Customer</th>
                                        <th>Product</th>
                                        <th>Qty (Pcs)</th>
                                        <th>Sale Price/Pcs</th>
                                        <th>Buy Price/Pcs</th>
                                        <th>Profit / Pcs</th>
                                        <th>Total Profit</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($reportData as $index => $row)
                                        <tr>
                                            <td>{{ $index + 1 }}</td>
                                            <td>{{ date('d-m-Y', strtotime($row->date)) }}</td>
                                            <td>{{ $row->invoice_no }}</td>
                                            <td class="text-left">{{ $row->customer }}</td>
                                            <td class="text-left">
                                                {{ $row->product_name }}<br><small>({{ $row->product_code }})</small>
                                            </td>
                                            <td class="text-right">{{ number_format($row->quantity, 2) }}</td>
                                            <td class="text-right">{{ number_format($row->net_unit_price, 2) }}</td>
                                            <td class="text-right">{{ number_format($row->buy_price, 2) }}</td>
                                            <td class="text-right">{{ number_format($row->profit_per_unit, 2) }}</td>
                                            <td class="text-right profit-positive">
                                                {{ number_format($row->line_profit, 2) }}</td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>

                            <!-- Grand Total Profit -->
                            <div class="summary-box" style="margin-top: 20px;">
                                <div class="summary-line fw-bold" style="font-size: 12px;">
                                    Total Profit for {{ $period_label }}:
                                    <span class="profit-positive">{{ number_format($totalProfit, 2) }} TK</span>
                                </div>
                                <div class="summary-line" style="margin-top: 5px; font-size: 9px;">
                                    * Profit = (Net Sale Price - Buy Price) × Quantity<br>
                                    * Net Sale Price already includes any line discount.
                                </div>
                            </div>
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
