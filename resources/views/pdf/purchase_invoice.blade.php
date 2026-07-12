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
        $colorIndex = ($depotId - 1) % count($colors);
        $selectedColor = $colors[$colorIndex];

        $invoiceLedger = $purchase->supplier->ledgers->where('reference_no', $purchase->invoice_no)->first();
        $previousBalance = $invoiceLedger
            ? (float) $invoiceLedger->balance + (float) $invoiceLedger->credit - (float) $invoiceLedger->debit
            : (float) ($purchase->prevBalance ?? 0);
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
            font-size: 12px;
        }

        .watermark {
            position: fixed;
            top: 40%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.05;
            font-size: 50px;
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

        .top-corner-design {
            position: absolute;
            top: -10px;
            left: -40px;
            width: 20px;
            height: 100px;
            border-radius: 0 5px 5px 0;
            background-color: {{ $selectedColor }} !important;
        }

        .bottom-corner-design {
            position: absolute;
            bottom: -10px;
            right: -40px;
            width: 20px;
            height: 100px;
            border-radius: 5px 0 0 5px;
            background-color: {{ $selectedColor }} !important;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 25px;
            font-weight: bold;
            margin: 0;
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
            width: 28%;
            float: left;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            font-size: 12px;
            margin: 0 2.6%;
        }

        .customer-info-section {
            width: 100%;
            margin-bottom: 15px;
            padding-bottom: 10px;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
            font-size: 11px;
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

        .calculation-section {
            width: 100%;
            margin-top: 15px;
            page-break-inside: avoid;
        }

        .summary-table {
            width: 100%;
            border-collapse: collapse;
        }

        .summary-table td {
            border: 0.5px solid gray;
            padding: 4px;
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
    <div class="watermark">{{ $purchase->depot->name ?? 'Company Name' }}</div>

    <div class="header-fixed">
        <div class="top-corner-design"></div>
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ $purchase->depot->name ?? 'Company Name' }}</h1>
            <p style="margin: 3px 0 0 0; font-size: 14px;">{{ $purchase->depot->address }}</p>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="bottom-corner-design"></div>
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized By</div>
            <div class="signature-box">Delivered By</div>
            <div class="signature-box">Received By</div>
        </div>
    </div>

    <div class="customer-info-section">
        <table style="width:100%; border:none; margin-bottom: 10px;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 50%;">
                    <p style="margin:2px 0; font-size: 12px; font-weight: bold;">Invoice No: <strong
                            class="primary-color">{{ $purchase->invoice_no }}</strong></p>
                    <p style="margin:2px 0;"><strong>Date:</strong>
                        {{ \Carbon\Carbon::parse($purchase->date)->format('d-m-Y') }}</p>
                </td>
                <td style="border:none; text-align:right; padding:0; width: 50%;">
                    <h3 class="primary-color" style="margin:0; letter-spacing: 1px;">PURCHASE INVOICE</h3>
                    <p style="margin:2px 0;"><strong>Purchased By:</strong> {{ auth()->user()->name }}</p>
                </td>
            </tr>
        </table>

        <table style="width:100%; border:none;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 60%; vertical-align: top;">
                    <strong>Supplier:</strong> {{ $purchase->supplier->company_name }}<br>
                    <strong>Address:</strong> {{ $purchase->supplier->address }}
                </td>
                <td style="border:none; text-align:right; padding:0; width: 40%; vertical-align: top;">
                    <strong>Phone:</strong> {{ $purchase->supplier->phone }}<br>
                    <strong>Email:</strong> {{ $purchase->supplier->email }}
                </td>
            </tr>
        </table>
    </div>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 5%;">SL</th>
                <th style="width: 40%;">Product Description</th>
                <th style="width: 8%;">Ctn</th>
                <th style="width: 8%;">Pcs</th>
                <th style="width: 8%;">Bonus</th>
                <th style="width: 10%;">Pcs Rate</th>
                <th style="width: 10%;">Ctn Rate</th>
                <th style="width: 11%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @php
                $tQty = 0;
                $tCtn = 0;
                $tBonus = 0;
            @endphp
            @foreach ($purchase->items as $index => $item)
                @php
                    $pcsPerCarton = $item->product->pcs_per_carton ?: 1;
                    $tQty += $item->quantity;
                    $tCtn += $item->quantity / $pcsPerCarton;
                    $tBonus += $item->free_quantity;
                @endphp
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td class="text-left">{{ $item->product->name }}</td>
                    <td>{{ number_format($item->quantity / $pcsPerCarton, 2) }}</td>
                    <td>{{ number_format($item->quantity, 0) }}</td>
                    <td>{{ number_format($item->free_quantity, 0) }}</td>
                    <td>{{ number_format($item->net_unit_price / $pcsPerCarton, 2) }}</td>
                    <td>{{ number_format($item->net_unit_price, 2) }}</td>
                    <td class="text-right">{{ number_format($item->total_price, 2) }}</td>
                </tr>
            @endforeach

            <tr style="font-weight:bold;">
                <td colspan="2" class="text-right">Total:</td>
                <td>{{ number_format($tCtn, 2) }}</td>
                <td>{{ number_format($tQty, 0) }}</td>
                <td>{{ number_format($tBonus, 0) }}</td>
                <td colspan="2"></td>
                <td class="text-right">{{ number_format($purchase->subtotal_amount, 2) }}</td>
            </tr>
            <tr style="font-weight: bold;">
                <td colspan="7" class="text-right">Discount ({{ $purchase->discount_percent }}%):</td>
                <td class="text-right">-{{ number_format($purchase->discount_amount, 2) }}</td>
            </tr>
            <tr style="font-weight: bold;">
                <td colspan="7" class="text-right">Net Payable Amount:</td>
                <td class="text-right">{{ number_format($purchase->total_amount, 2) }}</td>
            </tr>
        </tbody>
    </table>

    <div class="calculation-section clearfix">
        <div style="width: 55%; float: left;">
            <p style="margin: 5px 0;" class="primary-color">
                <strong>In Words:</strong>
                @php
                    $amountInWords = '';
                    if (class_exists('NumberFormatter')) {
                        $formatter = new NumberFormatter('en', NumberFormatter::SPELLOUT);
                        $amountInWords = $formatter->format($purchase->total_amount);
                    } else {
                        $amountInWords = number_format($purchase->total_amount, 2);
                    }
                @endphp
                {{ ucwords($amountInWords) }} Taka Only.
            </p>
            @if ($purchase->note)
                <p style="margin: 8px 0 0 0;"><strong>Note:</strong> {{ $purchase->note }}</p>
            @endif
        </div>

        <div style="width: 40%; float: right;">
            <table class="summary-table">
                <tr>
                    <td style="width: 60%;">Previous Balance:</td>
                    <td style="width: 40%;" class="text-right">{{ number_format($purchase->prev_balance, 2) }}</td>
                </tr>
                <tr>
                    <td>Current Purchase:</td>
                    <td class="text-right">{{ number_format($purchase->total_amount, 2) }}</td>
                </tr>
                <tr style="font-weight: bold;">
                    <td>Outstanding Balance:</td>
                    <td class="text-right">{{ number_format($purchase->prev_balance - $purchase->total_amount, 2) }}
                    </td>
                </tr>
            </table>
        </div>
    </div>

</body>

</html>
