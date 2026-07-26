<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Product Wise Customer Performance Report</title>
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

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .content-area {
            font-size: 13px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 15px;
            font-size: 15px !important;
        }

        .section-title {
            font-size: 13px;
            font-weight: bold;
            padding: 5px 10px;
            margin-top: 15px;
            margin-bottom: 5px;
            border-left: 4px solid {{ $selectedColor }};
            page-break-inside: avoid;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid gray;
            padding: 5px 4px;
            text-align: center;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        table.data-table tr {
            page-break-inside: avoid;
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
            margin-top: 20px;
            page-break-inside: avoid;
        }

        .summary-table {
            width: 50%;
            float: right;
            border-collapse: collapse;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid gray;
            padding: 5px;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company Name' }}</div>

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <div class="report-title">Product Wise Customer Performance Report</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <table class="main-wrapper">
        <tbody>
            <tr>
                <td>
                    <div class="content-area">
                        <table class="info-section" style="width:100%; border:none;">
                            <tr>
                                <td
                                    style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top; line-height: 1.5;">
                                    <strong>Customer:</strong> {{ $customer->organization_name }}
                                    ({{ $customer->phone }})<br>
                                    <strong>Product:</strong> {{ $product->name }} ({{ $product->code }})<br>
                                    <strong>Unit:</strong> 1 {{ $bigUnit }} =
                                    {{ number_format($pcsPerCarton, 2) }} {{ $smallUnit }}
                                </td>
                                <td
                                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.5;">
                                    <strong>Period:</strong> {{ date('d-m-Y', strtotime($startDate)) }} →
                                    {{ date('d-m-Y', strtotime($endDate)) }}<br>
                                    <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}<br>
                                    <strong>By:</strong> {{ auth()->user()?->name ?? 'System' }}
                                </td>
                            </tr>
                        </table>

                        @php
                            $salesRows = $rows->where('is_return', false);
                            $returnRows = $rows->where('is_return', true);
                        @endphp

                        <div class="section-title">Sales Transactions</div>
                        @if (count($salesRows) > 0)
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th style="width: 5%;">SL</th>
                                        <th style="width: 15%;">Date</th>
                                        <th style="width: 30%;">Invoice No.</th>
                                        <th style="width: 16%;" class="text-right">Qty ({{ $smallUnit }})</th>
                                        <th style="width: 18%;" class="text-right">Unit Price (Pcs)</th>
                                        <th style="width: 16%;" class="text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($salesRows as $i => $row)
                                        <tr>
                                            <td class="text-center">{{ $i + 1 }}</td>
                                            <td class="text-center">{{ date('d-m-Y', strtotime($row->date)) }}</td>
                                            <td class="text-left">{{ $row->invoice_no }}</td>
                                            <td class="text-right">{{ number_format(abs($row->quantity), 2) }}</td>
                                            <td class="text-right">
                                                {{ number_format($row->unit_price / $product->pcs_per_carton, 2) }}
                                            </td>
                                            <td class="text-right">{{ number_format($row->total, 2) }}</td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>
                        @else
                            <p style="margin: 5px 0 15px 10px; font-style: italic; color: #666;">No sales found for this
                                period.</p>
                        @endif

                        <div class="section-title">Sales Return Transactions</div>
                        @if (count($returnRows) > 0)
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th style="width: 5%;">SL</th>
                                        <th style="width: 15%;">Date</th>
                                        <th style="width: 30%;">Return Invoice No.</th>
                                        <th style="width: 16%;" class="text-right">Qty ({{ $smallUnit }})</th>
                                        <th style="width: 18%;" class="text-right">Unit Price ({{ $smallUnit }})
                                        </th>
                                        <th style="width: 16%;" class="text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($returnRows as $i => $row)
                                        <tr>
                                            <td class="text-center">{{ $i + 1 }}</td>
                                            <td class="text-center">{{ date('d-m-Y', strtotime($row->date)) }}</td>
                                            <td class="text-left">{{ $row->invoice_no }}</td>
                                            <td class="text-right">{{ number_format(abs($row->quantity), 2) }}</td>
                                            <td class="text-right">{{ number_format($row->unit_price, 2) }}</td>
                                            <td class="text-right">{{ number_format($row->total, 2) }}</td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>
                        @else
                            <p style="margin: 5px 0 15px 10px; font-style: italic; color: #666;">No returns found for
                                this period.</p>
                        @endif

                        <div class="summary-section clearfix">
                            <table class="summary-table">
                                <tr style="font-weight: bold; background-color: #fafafa;">
                                    <td class="text-left" style="width: 40%;">Description</td>
                                    <td class="text-right" style="width: 30%;">Qty ({{ $smallUnit }})</td>
                                    <td class="text-right" style="width: 30%;">Value</td>
                                </tr>
                                <tr>
                                    <td class="text-left">Total Sale</td>
                                    <td class="text-right">{{ number_format($totalSaleQty, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalSaleValue, 2) }}</td>
                                </tr>
                                <tr>
                                    <td class="text-left">Total Return</td>
                                    <td class="text-right">{{ number_format($totalReturnQty, 2) }}</td>
                                    <td class="text-right">{{ number_format($totalReturnValue, 2) }}</td>
                                </tr>
                                <tr style="font-weight: bold;">
                                    <td class="text-left">Net Sale</td>
                                    <td class="text-right">{{ number_format($netQty, 2) }}</td>
                                    <td class="text-right">{{ number_format($netValue, 2) }}</td>
                                </tr>
                            </table>
                        </div>

                    </div>
                </td>
            </tr>
        </tbody>
    </table>
</body>

</html>
