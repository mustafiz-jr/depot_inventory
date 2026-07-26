<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Product Movement Report</title>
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
            margin-bottom: 15px;
        }

        .info-label {
            font-weight: bold;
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
            margin-top: 20px;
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
            width: 65%;
            float: right;
            border-collapse: collapse;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid #6b7280;
            padding: 6px 8px;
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
            <div class="report-title">Product Movement Ledger</div>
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
                    <span class="info-label">Product:</span> {{ $product->name }} ({{ $product->code }})<br>
                    <span class="info-label">Supplier:</span>
                    {{ $supplier->company_name ?? ($product->supplier->company_name ?? 'N/A') }}<br>
                    <span class="info-label">Unit:</span> 1 Carton = {{ number_format($pcs_per_carton, 2) }} Pcs
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.6;">
                    <span class="info-label">Period:</span>
                    {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'All' }} to
                    {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'All' }}<br>
                    <span class="info-label">Generated:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                    <span class="info-label">By:</span> {{ auth()->user()->depot->owner_name ?? 'System' }}
                </td>
            </tr>
        </table>

        @if ($transactions->isEmpty())
            <div
                style="text-align:center; margin-top:50px; border: 1px dashed #cbd5e1; padding: 20px; border-radius: 4px;">
                <p style="margin:0; font-style: italic; color: #64748b; font-size: 12px;">No movements found for
                    selected criteria.</p>
            </div>
        @else
            <div
                style="background: #f9fafb; border: 0.5px solid #6b7280; padding: 8px; margin-bottom: 10px; font-weight: bold;">
                Opening Stock (before {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'start' }}) :
                <span>{{ number_format($opening_stock_ctn, 2) }} Ctn /
                    {{ number_format($opening_stock_pcs, 2) }} Pcs</span>
            </div>

            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width: 4%;">#</th>
                        <th style="width: 10%;">Date</th>
                        <th style="width: 15%;">Transaction Type</th>
                        <th style="width: 12%;">Invoice No.</th>
                        <th style="width: 25%;">Party</th>
                        <th style="width: 8%;" class="text-right">Ctn</th>
                        <th style="width: 8%;" class="text-right">Pcs</th>
                        <th style="width: 8%;" class="text-right">Unit Price</th>
                        <th style="width: 10%;" class="text-right">Total Value</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($transactions as $index => $tx)
                        @php
                            $rowClass = '';
                            if (in_array($tx->type, ['Purchase Bonus', 'Sales Bonus'])) {
                                $rowClass = 'bonus-row';
                            }
                            if (in_array($tx->type, ['Purchase Return', 'Sales Return'])) {
                                $rowClass = 'return-row';
                            }
                            $displayCtn = 0;
                            $displayPcs = 0;
                            if ($tx->qty_in_pcs > 0) {
                                $displayCtn = $tx->qty_in_ctn;
                                $displayPcs = $tx->qty_in_pcs;
                            } elseif ($tx->qty_out_pcs > 0) {
                                $displayCtn = $tx->qty_out_ctn;
                                $displayPcs = $tx->qty_out_pcs;
                            }
                        @endphp
                        <tr class="{{ $rowClass }}">
                            <td class="text-center">{{ $index + 1 }}</td>
                            <td class="text-center">{{ date('d-m-Y', strtotime($tx->date)) }}</td>
                            <td class="text-center">{{ $tx->type }}</td>
                            <td class="text-center">{{ $tx->invoice_no }}</td>
                            <td class="text-left">{{ $tx->party }}</td>
                            <td class="text-right">{{ number_format($displayCtn, 2) }}</td>
                            <td class="text-right">{{ number_format($displayPcs, 2) }}</td>
                            <td class="text-right">{{ number_format($tx->unit_price, 2) }}</td>
                            <td class="text-right">{{ number_format($tx->total_value, 2) }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>

            <div style="font-size: 10px; margin-top: 5px; color: #555; font-style: italic;">* 1 Carton =
                {{ number_format($pcs_per_carton, 2) }} Pieces</div>

            <div class="summary-section clearfix">
                <table class="summary-table">
                    <tr>
                        <td class="text-left" style="width: 50%;"><strong>Purchase Volume</strong></td>
                        <td class="text-right" style="width: 50%;">{{ number_format($total_purchase_qty_ctn, 2) }} Ctn
                            / {{ number_format($total_purchase_qty_pcs, 2) }} Pcs | Value:
                            {{ number_format($total_purchase_value, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="text-left">Purchase Bonus (Free Received)</td>
                        <td class="text-right">+ {{ number_format($total_purchase_bonus_ctn, 2) }} Ctn /
                            {{ number_format($total_purchase_bonus_pcs, 2) }} Pcs</td>
                    </tr>
                    <tr>
                        <td class="text-left">Purchase Return (Outward)</td>
                        <td class="text-right">- {{ number_format($total_purchase_return_ctn, 2) }} Ctn /
                            {{ number_format($total_purchase_return_pcs, 2) }} Pcs</td>
                    </tr>
                    <tr>
                        <td class="text-left"><strong>Sales Volume</strong></td>
                        <td class="text-right">{{ number_format($total_sales_qty_ctn, 2) }} Ctn /
                            {{ number_format($total_sales_qty_pcs, 2) }} Pcs | Value:
                            {{ number_format($total_sales_value, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="text-left">Sales Bonus (Free Given)</td>
                        <td class="text-right">- {{ number_format($total_sales_bonus_ctn, 2) }} Ctn /
                            {{ number_format($total_sales_bonus_pcs, 2) }} Pcs</td>
                    </tr>
                    <tr>
                        <td class="text-left">Sales Return (Inward)</td>
                        <td class="text-right">+ {{ number_format($total_sales_return_ctn, 2) }} Ctn /
                            {{ number_format($total_sales_return_pcs, 2) }} Pcs</td>
                    </tr>
                    <tr style="background-color: #f3f4f6;">
                        <td class="text-left">Net Dynamic Change (In - Out)</td>
                        <td class="text-right" style="font-weight: 500;">
                            {{ number_format($total_purchase_qty_pcs + $total_purchase_bonus_pcs + $total_sales_return_pcs - ($total_purchase_return_pcs + $total_sales_qty_pcs + $total_sales_bonus_pcs), 2) }}
                            Pcs
                        </td>
                    </tr>
                    <tr style="font-weight: bold;">
                        <td class="text-left">Closing Stock (as of
                            {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'end' }})</td>
                        <td class="text-right">
                            {{ number_format($closing_stock_ctn, 2) }} Ctn /
                            {{ number_format($closing_stock_pcs, 2) }} Pcs
                        </td>
                    </tr>
                </table>
            </div>
        @endif
    </div>
</body>

</html>
