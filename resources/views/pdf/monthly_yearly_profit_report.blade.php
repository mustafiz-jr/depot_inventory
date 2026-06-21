<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Monthly / Yearly Profit Report</title>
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
            height: 220px;
        }

        .print-footer-space {
            height: 80px;
        }

        .content-area {
            padding: 0 30px;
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

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        .info-label {
            font-size: 13px;
            font-weight: bold;
        }

        .summary-box {
            margin-top: 15px;
            background: #f9fafb;
            border: 1px solid #ddd;
            padding: 8px;
            font-size: 11px;
        }

        .fw-bold {
            font-weight: bold;
        }

        .profit-positive {
            color: #15803d;
            font-weight: bold;
        }

        .footer-fixed {
            position: fixed;
            bottom: 30px;
            right: 40px;
            z-index: 1000;
        }

        .signature-box-1 {
            width: 150px;
            float: right;
            text-align: center;
            border-top: 1px solid #333;
            padding-top: 5px;
            font-weight: bold;
            font-size: 11px;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company Name' }}</div>
    <div class="header-fixed">
        <div style="width:90%; margin:0 auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">Monthly / Yearly Profit Report</p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Period:</span> {{ $period_label }}<br>
                <span class="info-label">Generated:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                <span class="info-label">By:</span> {{ auth()->user()->depot->owner_name ?? 'System' }}
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Date Range:</span> {{ date('d-m-Y', strtotime($start_date)) }} to
                {{ date('d-m-Y', strtotime($end_date)) }}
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
                            <div class="summary-box" style="margin-top: 20px;">
                                <div class="summary-line fw-bold" style="font-size: 11px;">Total Profit for
                                    {{ $period_label }}: <span
                                        class="profit-positive">{{ number_format($totalProfit, 2) }} TK</span></div>
                                <div class="summary-line" style="margin-top: 5px; font-size: 11px;">* Profit = (Net Sale
                                    Price - Buy Price) × Quantity<br>* Net Sale Price already includes any line
                                    discount.</div>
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
    <div class="footer-fixed clearfix">
        <div class="signature-box-1">Authorized Signature</div>
    </div>
</body>

</html>
