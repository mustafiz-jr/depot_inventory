<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Purchase Invoice - {{ $purchase->invoice_no }}</title>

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
            '#94a3b8',
            '#cbd5e1',
            '#e2e8f0',
            '#f1f5f9',
            '#f8fafc',
            '#ef4444',
            '#f97316',
            '#f59e0b',
            '#eab308',
            '#84cc16',
            '#22c55e',
            '#10b981',
            '#14b8a6',
            '#06b6d4',
            '#0ea5e9',
            '#3b82f6',
            '#6366f1',
            '#8b5cf6',
            '#a855f7',
            '#d946ef',
            '#ec4899',
            '#f43f5e',
            '#4b5563',
            '#374151',
            '#1f2937',
            '#111827',
            '#065f46',
            '#064e3b',
            '#047857',
            '#059669',
            '#10b981',
            '#34d399',
            '#6ee7b7',
            '#a7f3d0',
            '#d1fae5',
            '#ecfdf5',
        ];

        $depotId = auth()->user()->depot_id ?? 1;
        $colorIndex = ($depotId - 1) % 50;
        $selectedColor = $colors[$colorIndex];

        $invoiceLedger = $purchase->supplier->ledgers->where('reference_no', $purchase->invoice_no)->first();
        $previousBalance = $invoiceLedger
            ? (float) $invoiceLedger->balance + (float) $invoiceLedger->credit - (float) $invoiceLedger->debit
            : (float) ($purchase->prevBalance ?? 0);

        $chunks = $purchase->items->chunk(24);
        $totalChunks = count($chunks);
    @endphp

    <style>
        @page {
            size: A4;
            margin: 0;
        }

        body {
            font-family: 'Arial', sans-serif;
            font-size: 12px;
            color: #333;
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
            text-transform: uppercase;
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
            font-size: 26px;
            font-weight: bold;
            text-align: center;
            text-transform: uppercase;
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
        {{ $purchase->depot->name ?? 'WAREHOUSE' }}
    </div>

    <div class="header-fixed">
        <div class="corner-design"></div>
        <div class="primary-color" style="border-bottom:3px solid; width:85%; margin:auto;">
            <h1 class="company-name primary-color">{{ $purchase->depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center; color:#555; margin: 5px 0;">{{ $purchase->depot->address }}</p>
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
                        <table style="width:100%; border:none; margin-bottom: 15px;">
                            <tr>
                                <td style="border:none; text-align:left;">
                                    <p style="margin:2px 0;">Invoice No: <strong>{{ $purchase->invoice_no }}</strong>
                                    </p>
                                    <p style="margin:2px 0;">Date:
                                        {{ \Carbon\Carbon::parse($purchase->date)->format('d-m-Y') }}</p>
                                </td>
                                <td style="border:none; text-align:right;">
                                    <h2 class="primary-color" style="margin:0;">PURCHASE INVOICE</h2>
                                    <p style="margin:0;"><strong>Approved By:</strong> {{ $purchase->approved_by }}</p>
                                </td>
                            </tr>
                        </table>

                        <div style="margin-bottom: 15px; border-bottom: 1px dashed #ccc; padding-bottom: 10px;"
                            class="clearfix">
                            <div style="width:60%; float:left;">
                                <strong>Supplier:</strong> {{ $purchase->supplier->company_name }}
                                ({{ $purchase->supplier->agent_name }})<br>
                                <strong>Address:</strong> {{ $purchase->supplier->address }}
                            </div>
                            <div style="width:35%; float:right; text-align:right;">
                                <strong>Phone:</strong> {{ $purchase->supplier->phone }}<br>
                                <strong>Email:</strong> {{ $purchase->supplier->email }}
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
                                        <th>Pcs</th>
                                        <th>Ctn</th>
                                        <th>Bonus</th>
                                        <th>Ctn Rate</th>
                                        <th>Pcs Rate</th>
                                        <th>Disc</th>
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
                                            <td>{{ $loop->iteration + $pageIndex * 24 }}</td>
                                            <td style="text-align: left">{{ $item->product->name }}</td>
                                            <td>{{ number_format($item->quantity, 2) }}</td>
                                            <td>{{ number_format($item->quantity / ($item->product->pcs_per_carton ?: 1), 2) }}
                                            </td>
                                            <td>{{ number_format($item->bonus_piece) }}</td>
                                            <td>{{ number_format($item->unit_price * $item->product->pcs_per_carton, 2) }}
                                            </td>
                                            <td>{{ number_format($item->unit_price, 2) }}</td>
                                            <td>{{ number_format($item->discount_amount, 2) }}</td>
                                            <td>{{ number_format($item->total_price, 2) }}</td>
                                        </tr>
                                    @endforeach


                                    @if ($loop->last)
                                        <tr style="font-weight:bold; background: #fafafa;">
                                            <td colspan="2" class="text-right">Total:</td>
                                            <td>{{ number_format($tQty, 2) }}</td>
                                            <td>{{ number_format($tCtn, 2) }}</td>
                                            <td>{{ number_format($tBonus) }}</td>
                                            <td colspan="3"></td>
                                            <td>{{ number_format($purchase->subtotal_amount, 2) }}</td>
                                        </tr>
                                    @endif
                                </tbody>
                            </table>


                            @if ($loop->last)
                                <div class="calculation-section clearfix">
                                    <div class="note-box">
                                        <p class="primary-color" style="margin-top:10px;"><strong>Note:</strong>
                                            {{ $purchase->note }}</p>
                                    </div>
                                    <div class="summary-box">
                                        <table class="data-table" style="font-size: 11px; margin-top: 0;">
                                            <tr>
                                                <td class="text-left">Previous Balance</td>
                                                <td class="text-right">
                                                    <strong>{{ number_format($previousBalance, 2) }}</strong>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td class="text-left">Current Invoice</td>
                                                <td class="text-right">
                                                    <strong>{{ number_format($purchase->total_amount, 2) }}</strong>
                                                </td>
                                            </tr>
                                            <tr style="background: #eee;">
                                                <td class="text-left">Net Outstanding</td>
                                                <td class="text-right">
                                                    <strong>{{ number_format($invoiceLedger->balance ?? 0, 2) }}</strong>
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
