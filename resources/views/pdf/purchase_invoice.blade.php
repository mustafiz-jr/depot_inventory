<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Purchase Invoice - {{ $purchase->invoice_no }}</title>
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
        $depotId = auth()->user()->depot_id ?? 1;
        $colorIndex = ($depotId - 1) % 100;
        $selectedColor = $colors[$colorIndex];
        $invoiceLedger = $purchase->supplier->ledgers->where('reference_no', $purchase->invoice_no)->first();
        $previousBalance = $invoiceLedger
            ? (float) $invoiceLedger->balance + (float) $invoiceLedger->credit - (float) $invoiceLedger->debit
            : (float) ($purchase->prevBalance ?? 0);
        $chunks = $purchase->items->chunk(23);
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
            top: 0;
            left: 0;
            right: 0;
            height: 140px;
            z-index: 1000;
            padding-top: 30px;
        }

        .footer-fixed {
            position: fixed;
            bottom: 30px;
            left: 0;
            right: 0;
            height: 80px;
            z-index: 1000;
            padding: 0 50px;
        }

        .signature-box {
            width: 30%;
            float: left;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            font-size: 11px;
            margin: 0 1.6%;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 110px;
        }

        .print-footer-space {
            height: 120px;
        }

        .content-area {
            padding: 0 40px;
            font-size: 13px !important;
        }

        .corner-design {
            position: absolute;
            top: 10px;
            left: -20px;
            width: 45px;
            height: 180px;
            background-color: {{ $selectedColor }} !important;
            border-radius: 10px;
            z-index: -1;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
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

        table.data-table th,
        table.data-table td {
            border: 1px solid #999;
            padding: 3px;
            text-align: center;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right;
        }

        .calculation-section {
            width: 100%;
            margin-top: 10px;
            clear: both;
        }

        .summary-table {
            width: 40%;
            float: right;
            border-collapse: collapse;
            font-size: 11px;
        }

        .summary-table td {
            border: 1px solid #999;
            padding: 2px;
            text-align: right;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $purchase->depot->name ?? 'WAREHOUSE' }}</div>
    <div class="header-fixed">
        <div class="corner-design"></div>
        <div class="primary-color" style="border-bottom:3px solid; width:85%; margin:auto;">
            <h1 class="company-name primary-color">{{ $purchase->depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center;color:#000; margin: 5px 0;">{{ $purchase->depot->address }}</p>
        </div>
    </div>
    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized By</div>
            <div class="signature-box">Delivered By</div>
            <div class="signature-box">Received By</div>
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
                        <table style="width:100%; border:none; margin-bottom: 10px;">
                            <tr>
                                <td style="border:none; text-align:left;">
                                    <p style="margin:2px 0;">Invoice No: <strong>{{ $purchase->invoice_no }}</strong>
                                    </p>
                                    <p style="margin:2px 0;">Date:
                                        {{ \Carbon\Carbon::parse($purchase->date)->format('d-m-Y') }}</p>
                                </td>
                                <td style="border:none; text-align:right;">
                                    <h4 class="primary-color" style="margin:0;">PURCHASE INVOICE</h4>
                                    <p style="margin:0;"><strong>Purchased By:</strong> {{ auth()->user()->name }}</p>
                                </td>
                            </tr>
                        </table>
                        <div style="margin-bottom: 10px; padding-bottom: 10px;" class="clearfix">
                            <div style="width:60%; float:left;"><strong>Supplier:</strong>
                                {{ $purchase->supplier->company_name }}<br><strong>Address:</strong>
                                {{ $purchase->supplier->address }}</div>
                            <div style="width:35%; float:right; text-align:right;"><strong>Phone:</strong>
                                {{ $purchase->supplier->phone }}<br><strong>Email:</strong>
                                {{ $purchase->supplier->email }}</div>
                        </div>
                        @php
                            $tQty = 0;
                            $tCtn = 0;
                            $tBonus = 0;
                        @endphp
                        @foreach ($chunks as $pageIndex => $items)
                            <table class="data-table">
                                <thead style="background:#f3f4f6;">
                                    <tr>
                                        <th>SL</th>
                                        <th class="text-left">Product Description</th>
                                        <th>Ctn</th>
                                        <th>Pcs</th>
                                        <th>Bonus</th>
                                        <th>Pcs Rate</th>
                                        <th>Ctn Rate</th>
                                        <th>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($items as $index => $item)
                                        @php
                                            $tQty += $item->quantity;
                                            $tCtn += $item->quantity / ($item->product->pcs_per_carton ?: 1);
                                            $tBonus += $item->free_quantity;
                                        @endphp
                                        <tr>
                                            <td>{{ $loop->iteration + $pageIndex * 23 }}</td>
                                            <td class="text-left">{{ $item->product->name }}</td>
                                            <td>{{ number_format($item->quantity / ($item->product->pcs_per_carton ?: 1), 2) }}
                                            </td>
                                            <td>{{ number_format($item->quantity, 0) }}</td>
                                            <td>{{ number_format($item->free_quantity, 0) }}</td>
                                            <td>{{ number_format($item->net_unit_price / $item->product->pcs_per_carton, 2) }}
                                            </td>
                                            <td>{{ number_format($item->net_unit_price, 2) }}</td>
                                            <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                                        </tr>
                                    @endforeach
                                    @if ($loop->last)
                                        <tr style="font-weight:bold; background: #fafafa;">
                                            <td colspan="2" class="text-right">Total:</td>
                                            <td>{{ number_format($tCtn, 2) }}</td>
                                            <td>{{ number_format($tQty, 0) }}</td>
                                            <td>{{ number_format($tBonus, 0) }}</td>
                                            <td colspan="2"></td>
                                            <td class="text-right">{{ number_format($purchase->subtotal_amount, 2) }}
                                            </td>
                                        </tr>
                                        <tr style="font-weight: bold;">
                                            <td colspan="7" style="text-align: right">Discount
                                                ({{ $purchase->discount_percent }}%):</td>
                                            <td class="text-right">-{{ number_format($purchase->discount_amount, 2) }}
                                            </td>
                                        </tr>
                                        <tr style="font-weight: bold;">
                                            <td colspan="7" style="text-align: right">Net Payable Amount:</td>
                                            <td class="text-right">{{ number_format($purchase->total_amount, 2) }}</td>
                                        </tr>
                                    @endif
                                </tbody>
                            </table>
                            @if ($loop->last)
                                <div class="calculation-section clearfix">
                                    <div style="width: 55%; float: left;">
                                        <p style="font-size: 11px; margin-top: 10px;" class="primary-color"><strong>In
                                                Words:</strong> @php
                                                    $amountInWords = '';
                                                    if (class_exists('NumberFormatter')) {
                                                        $formatter = new NumberFormatter(
                                                            'en',
                                                            NumberFormatter::SPELLOUT,
                                                        );
                                                        $amountInWords = $formatter->format($purchase->total_amount);
                                                    } else {
                                                        $amountInWords = number_format($purchase->total_amount, 2);
                                                    }
                                                @endphp {{ ucwords($amountInWords) }} Taka
                                            Only.</p>
                                        <p style="margin-top:5px;"><strong>Note:</strong> {{ $purchase->note }}</p>
                                    </div>
                                    <div style="width: 40%; float: right;">
                                        <table class="summary-table" style="width: 100%;">
                                            <tr>
                                                <td>Previous Balance:</td>
                                                <td>{{ number_format($purchase->prev_balance, 2) }}</td>
                                            </tr>
                                            <tr>
                                                <td>Current Purchase:</td>
                                                <td>{{ number_format($purchase->total_amount, 2) }}</td>
                                            </tr>
                                            <tr style="font-weight: bold;">
                                                <td>Outstanding Balance:</td>
                                                <td>{{ number_format($purchase->prev_balance - $purchase->total_amount, 2) }}
                                                </td>
                                            </tr>
                                        </table>
                                    </div>
                                </div>
                            @endif
                            @if (!$loop->last)
                                <div style="page-break-after: always;"></div>
                            @endif
                        @endforeach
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
