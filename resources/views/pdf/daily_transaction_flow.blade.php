<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Daily Cash & Bank Flow Report</title>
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
            size: A4 landscape;
            margin: 120px 30px 100px 30px;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.35;
            font-size: 12px;
        }

        .watermark {
            position: fixed;
            top: 45%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-35deg);
            opacity: 0.08;
            font-size: 52px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
        }

        .header-fixed {
            position: fixed;
            top: -95px;
            left: 0;
            right: 0;
            height: 85px;
            text-align: center;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 28px;
            font-weight: bold;
            margin: 0;
        }

        .report-title {
            font-size: 16px;
            font-weight: bold;
            margin-top: 2px;
            letter-spacing: 0.4px;
        }

        .footer-fixed {
            position: fixed;
            bottom: -75px;
            left: 0;
            right: 0;
            height: 65px;
        }

        .signature-container {
            width: 100%;
            margin-top: 25px;
        }

        .signature-box {
            width: 200px;
            float: right;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 4px;
            font-weight: bold;
            font-size: 12px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 12px;
            font-size: 12px;
            border: none;
        }

        .split-layout {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
        }

        .split-col {
            width: 49%;
            vertical-align: top;
            padding: 0;
        }

        .split-gap {
            width: 2%;
        }

        .section-title {
            font-size: 12px;
            font-weight: bold;
            padding: 5px 8px;
            margin: 0;
            background-color: #f3f4f6;
            color: #111827;
            border: 0.5px solid #6b7280;
            border-bottom: none;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }

        .section-title.bank,
        .section-title.cash {
            background-color: #f3f4f6;
            color: #111827;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid #6b7280;
            padding: 4px 4px;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
            text-align: center;
        }

        table.data-table thead {
            display: table-header-group !important;
        }

        table.data-table tr {
            page-break-inside: avoid !important;
        }

        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid #6b7280;
            padding: 5px 6px;
        }

        .summary-highlight-bank,
        .summary-highlight-cash {
            background-color: #f3f4f6;
            font-weight: bold;
            color: #111827;
        }

        .empty-cell {
            text-align: center;
            font-style: italic;
            color: #64748b;
            padding: 12px 6px !important;
        }

        .method-tag {
            font-size: 9px;
            color: #4b5563;
            font-style: italic;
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
    <div class="watermark">{{ $depot->name ?? 'ERP SYSTEM' }}</div>

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 4px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'ERP SYSTEM' }}</h1>
            <div class="report-title">Daily Cash &amp; Bank Flow Report</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <div class="content-area">
        <table class="info-section">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top;">
                    <strong>Depot:</strong> {{ $depot->name ?? 'N/A' }}<br>
                    <strong>Address:</strong> {{ $depot->address ?? 'N/A' }}
                </td>
                <td style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top;">
                    <strong>Report Date:</strong> {{ $reportDate ?? $startDate }}<br>
                    <strong>Generated At:</strong> {{ now()->format('d-m-Y h:i A') }}<br>
                    <strong>Generated By:</strong> {{ $generatedBy ?? (auth()->user()->name ?? 'System') }}
                </td>
            </tr>
        </table>

        <table class="split-layout">
            <tr>
                <!-- LEFT SIDE: BANK / ONLINE FLOW -->
                <td class="split-col">
                    <div class="section-title bank">Bank / Online Flow</div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width: 7%;">SL</th>
                                <th style="width: 24%;">Ref No</th>
                                <th style="width: 33%;">Particulars</th>
                                <th style="width: 18%;" class="text-right">In (TK)</th>
                                <th style="width: 18%;" class="text-right">Out (TK)</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse ($bankRows as $row)
                                <tr>
                                    <td class="text-center">{{ $row['sl'] }}</td>
                                    <td class="text-left">{{ $row['reference'] }}</td>
                                    <td class="text-left">
                                        {{ $row['category'] }}
                                        <span class="method-tag">({{ $row['payment_method'] }})</span>
                                    </td>
                                    <td class="text-right">{{ $row['income'] > 0 ? number_format($row['income'], 2) : '—' }}</td>
                                    <td class="text-right">{{ $row['expense'] > 0 ? number_format($row['expense'], 2) : '—' }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="5" class="empty-cell">No bank / online entries for this date.</td>
                                </tr>
                            @endforelse
                            <tr style="font-weight: bold; background-color: #f9fafb;">
                                <td colspan="3" class="text-right">Total Bank / Online:</td>
                                <td class="text-right">{{ number_format($bankInflow, 2) }}</td>
                                <td class="text-right">{{ number_format($bankOutflow, 2) }}</td>
                            </tr>
                        </tbody>
                    </table>

                    <table class="summary-table">
                        <tr>
                            <td class="text-left" style="width: 58%;">Bank / Online Inflow</td>
                            <td class="text-right" style="width: 42%;">{{ number_format($bankInflow, 2) }} TK</td>
                        </tr>
                        <tr>
                            <td class="text-left">Bank / Online Outflow</td>
                            <td class="text-right">{{ number_format($bankOutflow, 2) }} TK</td>
                        </tr>
                        <tr class="summary-highlight-bank">
                            <td class="text-left">Bank Balance</td>
                            <td class="text-right">{{ number_format($bankBalance, 2) }} TK</td>
                        </tr>
                    </table>
                </td>

                <td class="split-gap"></td>

                <!-- RIGHT SIDE: CASH FLOW -->
                <td class="split-col">
                    <div class="section-title cash">Cash Flow</div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width: 7%;">SL</th>
                                <th style="width: 24%;">Ref No</th>
                                <th style="width: 33%;">Particulars</th>
                                <th style="width: 18%;" class="text-right">In (TK)</th>
                                <th style="width: 18%;" class="text-right">Out (TK)</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse ($cashRows as $row)
                                <tr>
                                    <td class="text-center">{{ $row['sl'] }}</td>
                                    <td class="text-left">{{ $row['reference'] }}</td>
                                    <td class="text-left">{{ $row['category'] }}</td>
                                    <td class="text-right">{{ $row['income'] > 0 ? number_format($row['income'], 2) : '—' }}</td>
                                    <td class="text-right">{{ $row['expense'] > 0 ? number_format($row['expense'], 2) : '—' }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="5" class="empty-cell">No cash entries for this date.</td>
                                </tr>
                            @endforelse
                            <tr style="font-weight: bold; background-color: #f9fafb;">
                                <td colspan="3" class="text-right">Total Cash:</td>
                                <td class="text-right">{{ number_format($cashInflow, 2) }}</td>
                                <td class="text-right">{{ number_format($cashOutflow, 2) }}</td>
                            </tr>
                        </tbody>
                    </table>

                    <table class="summary-table">
                        <tr>
                            <td class="text-left" style="width: 58%;">Cash Inflow</td>
                            <td class="text-right" style="width: 42%;">{{ number_format($cashInflow, 2) }} TK</td>
                        </tr>
                        <tr>
                            <td class="text-left">Cash Outflow</td>
                            <td class="text-right">{{ number_format($cashOutflow, 2) }} TK</td>
                        </tr>
                        <tr class="summary-highlight-cash">
                            <td class="text-left">Cash-in-Hand</td>
                            <td class="text-right">{{ number_format($cashInHand, 2) }} TK</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </div>
</body>

</html>
