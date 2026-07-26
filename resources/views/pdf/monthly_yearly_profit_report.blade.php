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
            margin: 130px 40px 140px 40px;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
            font-size: 13px;
        }

        .watermark {
            position: fixed;
            top: 40%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
           opacity: 0.1;
            font-size: 45px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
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
            font-size: 30px;
            font-weight: bold;
            margin: 0;
        }

        .report-title {
            font-size: 18px;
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
            font-size: 12px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 20px;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid #6b7280;
            padding: 6px 4px;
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

        .summary-section {
            width: 100%;
            margin-top: 25px;
            page-break-inside: avoid !important;
        }

        .summary-title {
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 5px;
            border-bottom: 1px solid {{ $selectedColor }};
            padding-bottom: 3px;
        }

        .summary-table {
            width: 45%;
            float: right;
            border-collapse: collapse;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid #6b7280;
            padding: 6px 8px;
        }

        .profit-positive {
            color: #166534 !important;
            font-weight: bold;
        }

        .profit-negative {
            color: #991B1B !important;
            font-weight: bold;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company' }}</div>

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <div class="report-title">Monthly / Yearly Profit Report</div>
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
                    <strong>Depot:</strong> {{ $depot->name ?? 'N/A' }}<br>
                    <strong>Address:</strong> {{ $depot->address ?? 'N/A' }}<br>
                    <strong>Phone:</strong> {{ $depot->phone ?? 'N/A' }}
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.6;">
                    <strong>Report Period:</strong> {{ $period_label ?? 'N/A' }}<br>
                    <strong>Printed At:</strong> {{ now()->format('d-M-Y h:i A') }}<br>
                    <strong>Generated By:</strong> {{ auth()->user()?->name ?? 'System' }}
                </td>
            </tr>
        </table>

        @if (isset($reportData) && count($reportData) > 0)
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width: 3%;">SL</th>
                        <th style="width: 10%;">Invoice No</th>
                        <th style="width: 12%;">Customer</th>
                        <th style="width: 22%;">Product Details</th>
                        <th style="width: 8%;" class="text-right">Qty</th>
                        <th style="width: 10%;" class="text-right">Buy Price</th>
                        <th style="width: 10%;" class="text-right">Sale Price</th>
                        <th style="width: 15%;" class="text-right">Profit</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($reportData as $index => $row)
                        <tr>
                            <td class="text-center">{{ $index + 1 }}</td>
                            <td class="text-center">{{ $row->invoice_no }}</td>
                            <td class="text-left">{{ $row->customer }}</td>
                            <td class="text-left">
                                <strong>{{ $row->product_name }}</strong><br>
                                <span style="font-size: 10px; color: #4b5563;">Code: {{ $row->product_code }}</span>
                            </td>
                            <td class="text-right">{{ number_format($row->quantity, 2) }} {{ $row->unit_name }}</td>
                            <td class="text-right">{{ number_format($row->buy_price, 2) }}</td>
                            <td class="text-right">{{ number_format($row->sale_price, 2) }}</td>
                            <td class="text-right {{ $row->profit >= 0 ? 'profit-positive' : 'profit-negative' }}">
                                {{ number_format($row->profit, 2) }}
                            </td>
                        </tr>
                    @endforeach

                    <tr style="background-color: #f9fafb; font-weight: bold;">
                        <td colspan="7" class="text-right">Total Generated Profit:</td>
                        <td class="text-right {{ $totalProfit >= 0 ? 'profit-positive' : 'profit-negative' }}">
                            {{ number_format($totalProfit, 2) }}
                        </td>
                    </tr>
                </tbody>
            </table>

            <div class="summary-section clearfix">
                <table class="summary-table">
                    <tr style="font-weight: bold; background-color: #f3f4f6;">
                        <td class="text-left" style="width: 55%;">Net Standing Profit ({{ $period_label }})</td>
                        <td class="text-right {{ $totalProfit >= 0 ? 'profit-positive' : 'profit-negative' }}"
                            style="width: 45%;">
                            {{ number_format($totalProfit, 2) }} TK
                        </td>
                    </tr>
                </table>
            </div>
        @else
            <div
                style="text-align:center; margin-top:50px; border: 1px dashed #cbd5e1; padding: 20px; border-radius: 4px;">
                <p style="margin:0; font-style: italic; color: #64748b; font-size: 12px;">
                    No profit/loss data found for the selected period.
                </p>
            </div>
        @endif
    </div>
</body>

</html>
