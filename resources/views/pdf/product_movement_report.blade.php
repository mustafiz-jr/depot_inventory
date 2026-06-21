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
            font-size: 10px;
        }

        .summary-line {
            margin-bottom: 4px;
        }

        .fw-bold {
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
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">Product Movement Ledger</p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Product:</span> {{ $product->name }} ({{ $product->code }})<br>
                <span class="info-label">Supplier:</span>
                {{ $supplier->company_name ?? ($product->supplier->company_name ?? 'N/A') }}<br>
                <span class="info-label">Unit:</span> 1 Carton = {{ number_format($pcs_per_carton, 2) }} Pcs
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Period:</span>
                {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'All' }} to
                {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'All' }}<br>
                <span class="info-label">Generated:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                <span class="info-label">By:</span> {{ auth()->user()->depot->owner_name ?? 'System' }}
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
                        @if ($transactions->isEmpty())
                            <p style="text-align:center; margin-top:50px;">No movements found for selected criteria.</p>
                        @else
                            <div class="summary-box" style="margin-bottom:10px;">
                                <div class="summary-line"><strong>Opening Stock (before
                                        {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'start' }}) :</strong>
                                    {{ number_format($opening_stock_ctn, 2) }} Ctn /
                                    {{ number_format($opening_stock_pcs, 2) }} Pcs</div>
                            </div>
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Date</th>
                                        <th>Transaction Type</th>
                                        <th>Invoice No.</th>
                                        <th>Party</th>
                                        <th>Ctn</th>
                                        <th>Pcs</th>
                                        <th>Unit Price</th>
                                        <th>Total Value</th>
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
                                            <td>{{ $index + 1 }}</td>
                                            <td>{{ date('d-m-Y', strtotime($tx->date)) }}</td>
                                            <td>{{ $tx->type }}</td>
                                            <td>{{ $tx->invoice_no }}</td>
                                            <td class="text-left">{{ $tx->party }}</td>
                                            <td class="text-right">{{ number_format($displayCtn, 2) }}</td>
                                            <td class="text-right">{{ number_format($displayPcs, 2) }}</td>
                                            <td>{{ number_format($tx->unit_price, 2) }}</td>
                                            <td>{{ number_format($tx->total_value, 2) }}</td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>
                            <div style="font-size: 8px; margin-top: 5px; color: #555;">* 1 Carton =
                                {{ number_format($pcs_per_carton, 2) }} Pieces</div>
                            <div class="summary-box">
                                <div class="summary-line"><strong>Closing Stock (as of
                                        {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'end' }}) :</strong>
                                    {{ number_format($closing_stock_ctn, 2) }} Ctn /
                                    {{ number_format($closing_stock_pcs, 2) }} Pcs</div>
                                <div class="summary-line"
                                    style="margin-top:8px; border-top:1px dashed #aaa; padding-top:4px;">
                                    <strong>Purchase:</strong> {{ number_format($total_purchase_qty_ctn, 2) }} Ctn /
                                    {{ number_format($total_purchase_qty_pcs, 2) }} Pcs | Value:
                                    {{ number_format($total_purchase_value, 2) }}
                                </div>
                                <div class="summary-line"><strong>Purchase Bonus (Free):</strong> +
                                    {{ number_format($total_purchase_bonus_ctn, 2) }} Ctn /
                                    {{ number_format($total_purchase_bonus_pcs, 2) }} Pcs</div>
                                <div class="summary-line"><strong>Purchase Return:</strong> -
                                    {{ number_format($total_purchase_return_ctn, 2) }} Ctn /
                                    {{ number_format($total_purchase_return_pcs, 2) }} Pcs</div>
                                <div class="summary-line"><strong>Sale:</strong> -
                                    {{ number_format($total_sales_qty_ctn, 2) }} Ctn /
                                    {{ number_format($total_sales_qty_pcs, 2) }} Pcs | Value:
                                    {{ number_format($total_sales_value, 2) }}</div>
                                <div class="summary-line"><strong>Sales Bonus (Free):</strong> -
                                    {{ number_format($total_sales_bonus_ctn, 2) }} Ctn /
                                    {{ number_format($total_sales_bonus_pcs, 2) }} Pcs</div>
                                <div class="summary-line"><strong>Sales Return:</strong> +
                                    {{ number_format($total_sales_return_ctn, 2) }} Ctn /
                                    {{ number_format($total_sales_return_pcs, 2) }} Pcs</div>
                                <div class="summary-line" style="margin-top:6px; padding:4px;"><strong>Net Change
                                        (Incoming - Outgoing):</strong>
                                    {{ number_format($total_purchase_qty_pcs + $total_purchase_bonus_pcs + $total_sales_return_pcs - ($total_purchase_return_pcs + $total_sales_qty_pcs + $total_sales_bonus_pcs), 2) }}
                                    Pcs</div>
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
