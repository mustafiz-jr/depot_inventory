<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Purchase Return Invoice - {{ $purchaseReturn->invoice_no }}</title>

    @php
        $selectedColor = '#b91c1c';

        $invoiceLedger = $purchaseReturn->supplier->ledgers
            ->where('reference_no', $purchaseReturn->return_invoice_no)
            ->first();

        if ($invoiceLedger) {
            $currentBalance = (float) $invoiceLedger->balance;
            $returnAmount = (float) $invoiceLedger->debit;
            $previousBalance = $currentBalance - $returnAmount;
        } else {
            $previousBalance = 0;
            $currentBalance = 0;
        }

        $chunks = $purchaseReturn->items->chunk(23);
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

        .signature-container {
            width: 100%;
        }

        .signature-box {
            width: 30%;
            float: left;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            font-size: 11px;
            text-transform: ;
            margin: 0 1.6%;
        }

        .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.05;
            font-size: 60px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
        }

        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 120px;
        }

        .print-footer-space {
            height: 120px;
        }

        .content-area {
            padding: 0 40px;
        }

        /* Removed corner-design class as per request */

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 26px;
            font-weight: bold;
            text-align: center;
            text-transform: ;
            margin: 0;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }

        table.data-table th,
        table.data-table td {
            border: 1px solid #333;
            padding: 6px 4px;
            text-align: center;
        }

        .text-left {
            text-align: left;
        }

        .text-right {
            text-align: right;
        }

        .calculation-section {
            width: 100%;
            margin-top: 15px;
            clear: both;
        }

        .note-box {
            width: 55%;
            float: left;
        }

        .summary-box {
            width: 40%;
            float: right;
        }


        .summary-box table {
            width: 100%;
            border-collapse: collapse;
        }

        .summary-box table td {
            border: 1px solid #333;
            padding: 6px 8px;
        }

        .summary-table {
            width: 40%;
            float: right;
            border-collapse: collapse;
        }

        .summary-table td {
            border: 1px solid #333;
            padding: 5px;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        tr {
            page-break-inside: avoid;
        }
    </style>
</head>

<body>

    <div class="watermark">
        {{ $purchaseReturn->depot->name ?? 'WAREHOUSE' }}
    </div>

    <div class="header-fixed">
        {{-- Top left box removed --}}
        <div class="primary-color" style="border-bottom:3px solid; width:85%; margin:auto;">
            <h1 class="company-name primary-color">{{ $purchaseReturn->depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center; color:#555; margin: 5px 0;">{{ $purchaseReturn->depot->address }}</p>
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
                                    <p style="margin:2px 0;">Invoice No:
                                        <strong>{{ $purchaseReturn->invoice_no }}</strong>
                                    </p>
                                    <p style="margin:2px 0;">Date:
                                        {{ \Carbon\Carbon::parse($purchaseReturn->date)->format('d-m-Y') }}
                                    </p>
                                </td>
                                <td style="border:none; text-align:right;">
                                    <h2 class="primary-color" style="margin:0;">PURCHASE RETURN INVOICE</h2>
                                    <p style="margin:0;"><strong>Purchased By:</strong> {{ auth()->user()->name }}</p>
                                </td>
                            </tr>
                        </table>

                        <div style="margin-bottom: 10px; border-bottom: 1px dashed #ccc; padding-bottom: 10px;"
                            class="clearfix">
                            <div style="width:60%; float:left;">
                                <strong>Supplier:</strong> {{ $purchaseReturn->supplier->company_name }}<br>
                                <strong>Address:</strong> {{ $purchaseReturn->supplier->address }}
                            </div>
                            <div style="width:35%; float:right; text-align:right;">
                                <strong>Phone:</strong> {{ $purchaseReturn->supplier->phone }}<br>
                                <strong>Email:</strong> {{ $purchaseReturn->supplier->email }}
                            </div>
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
                                        <th>Ctn Rate</th>
                                        <th>Pcs Rate</th>
                                        <th>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($items as $index => $item)
                                        @php
                                            $tQty += $item->quantity;
                                            $tCtn += $item->quantity / ($item->product->pcs_per_carton ?: 1);
                                            $tBonus += $item->bonus_piece;
                                        @endphp
                                        <tr>
                                            <td>{{ $loop->iteration + $pageIndex * 23 }}</td>
                                            <td class="text-left" style="text-align: left;">{{ $item->product->name }}
                                            </td>
                                            <td>{{ number_format($item->quantity / ($item->product->pcs_per_carton ?: 1), 2) }}
                                            <td>{{ number_format($item->quantity, 0) }}</td>
                </td>
                <td>{{ number_format($item->bonus_piece, 0) }}</td>
                <td>{{ number_format($item->unit_price * $item->product->pcs_per_carton, 2) }}
                </td>
                <td>{{ number_format($item->unit_price, 2) }}</td>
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
                    <td class="text-right">{{ number_format($purchaseReturn->total_amount, 2) }}
                    </td>
                </tr>
            @endif
        </tbody>
    </table>

    @if ($loop->last)
        <div class="calculation-section clearfix">
            <div style="width: 55%; float: left;">
                <p style="font-size: 11px; margin-top: 10px;" class="primary-color">
                    <strong>In Words:</strong>
                    @php
                        $amountInWords = '';
                        if (class_exists('NumberFormatter')) {
                            $formatter = new NumberFormatter('en', NumberFormatter::SPELLOUT);
                            $amountInWords = $formatter->format($purchaseReturn->total_amount);
                        } else {
                            $amountInWords = number_format($purchaseReturn->total_amount, 2);
                        }
                    @endphp
                    {{ ucwords($amountInWords) }} Taka Only.
                </p>
                <p style="margin-top:5px;"><strong>Note:</strong> {{ $purchaseReturn->note }}</p>
            </div>
            <div style="width: 40%; float: right;">

                <table class="summary-table" style="width: 100%;">
                    <tr>
                        <td class="text-left" style="padding: 5px;">Previous Balance</td>
                        <td class="text-right" style="padding: 5px;">{{ number_format($previousBalance, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="text-left" style="padding: 5px;">Return Amount (-)</td>
                        <td class="text-right" style="padding: 5px;">
                            {{ number_format($purchaseReturn->total_amount, 2) }}</td>
                    </tr>
                    <tr style="font-weight: bold; border-top: 1px solid #333;">
                        <td class="text-left" style="padding: 5px; background-color: #f9f9f9;">Net Outstanding</td>
                        <td class="text-right" style="padding: 5px; background-color: #f9f9f9;">
                            {{ number_format($netOutstanding, 2) }}</td>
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
