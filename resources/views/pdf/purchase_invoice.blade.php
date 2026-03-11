<!DOCTYPE html>
<html>

<head>
    <meta charset="UTF-8">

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

        $previousBalance = 0;
        if ($invoiceLedger) {
            $previousBalance =
                (float) $invoiceLedger->balance + (float) $invoiceLedger->credit - (float) $invoiceLedger->debit;
        } else {
            $previousBalance = (float) ($purchase->prevBalance ?? 0);
        }
    @endphp

    <style>
        @page {
            size: A4;
            margin-top: 10mm;
            margin-bottom: 5mm;
        }

        body {
            font-family: 'Arial', sans-serif;
            font-size: 12px;
            color: #333;
            position: relative;
            margin: 0;
            padding: 10mm;
        }

        .corner-design {
            position: absolute;
            top: 0;
            left: -25px;
            width: 50px;
            height: 150px;
            background-color: {{ $selectedColor }} !important;
            border-radius: 10px;
            z-index: -1;
        }

        .primary {
            color: {{ $selectedColor }} !important;
        }

        .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.1;
            font-size: 40px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
            white-space: nowrap;
        }

        .header {
            display: flex;
            justify-content: space-between;
            margin-bottom: 5px;
        }

        .company-name {
            font-size: 24px;
            font-weight: bold;
            text-align: center;
            text-transform: uppercase;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
            background-color: transparent;
        }

        th,
        td {
            border: 1px solid #000;
            padding: 6px;
            text-align: center;
        }

        .text-left {
            text-align: left;
        }

        .footer {
            margin-top: 50px;
            display: flex;
            justify-content: space-between;
            width: 100%;
            page-break-inside: avoid;
            clear: both;
        }

        .signature {
            width: 180px;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 11px;
        }
    </style>
</head>

<body>
    <div style="min-height: 85vh;">

        <div class="corner-design"></div>

        <div class="watermark">
            {{ $purchase->depot->name ?? 'WAREHOUSE' }}
        </div>

        <div class="primary" style="border-bottom:2px solid; width:80%; margin:auto;">
            <h1 class="company-name primary">{{ $purchase->depot->name ?? 'Company Name' }}</h1>
            <p style="text-align: center; color:black">{{ $purchase->depot->address }}</p>
        </div>

        <table style="border: none;">
            <tr>
                <td style="border: none; text-align: left; width: 50%;">
                    <p>Invoice No: <strong>{{ $purchase->invoice_no }}</strong></p>
                    <p>Date: {{ \Carbon\Carbon::parse($purchase->date)->format('d-m-Y') }}</p>
                </td>
                <td style="border: none; text-align: right; width: 50%;">
                    <h2 class="primary">PURCHASE INVOICE</h2>
                </td>
            </tr>
        </table>

        <div style="display: flex; font-size:13px; justify-content: space-between;">
            <div style="width: 50%">
                <p><strong>Supplier:</strong> {{ $purchase->supplier->company_name }}
                    ({{ $purchase->supplier->agent_name }})</p>
                <p><strong>Address:</strong> {{ $purchase->supplier->address }}</p>
            </div>
            <div style="width: 50%; text-align: right;">
                <p><strong>Email:</strong> {{ $purchase->supplier->email }}</p>
                <p><strong>Phone:</strong> {{ $purchase->supplier->phone }}</p>
            </div>
        </div>

        <table>
            <thead style="background-color: #f3f4f6;">
                <tr>
                    <th>SL</th>
                    <th class="text-left">Product</th>
                    <th>Pcs</th>
                    <th>Ctn</th>
                    <th>Bonus <br> Pcs</th>
                    <th>Ctn <br> Rate</th>
                    <th>Pcs <br> Rate</th>
                    <th>Disc <br> /Ctn</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                @php
                    $totalQty = 0;
                    $totalCtn = 0;
                    $totalBonus = 0;
                @endphp
                @foreach ($purchase->items as $index => $item)
                    @php
                        $totalQty += $item->quantity;
                        $totalCtn += $item->quantity / ($item->product->pcs_per_carton ?: 1);
                        $totalBonus += $item->bonus_piece;
                    @endphp
                    <tr>
                        <td>{{ $index + 1 }}</td>
                        <td class="text-left">{{ $item->product->name }}</td>
                        <td>{{ number_format($item->quantity, 2) }}</td>
                        <td>{{ number_format($item->quantity / ($item->product->pcs_per_carton ?: 1), 2) }}</td>
                        <td>{{ number_format($item->bonus_piece) }}</td>
                        <td>{{ number_format($item->unit_price * $item->product->pcs_per_carton, 2) }}</td>
                        <td>{{ number_format($item->unit_price, 2) }}</td>
                        <td>{{ number_format($item->discount_amount) }}</td>
                        <td>{{ number_format($item->total_price, 2) }}</td>
                    </tr>
                @endforeach

                <tr style="font-weight: bold;">
                    <td></td>
                    <td class="" style="text-align: right;">Total:</td>
                    <td>{{ number_format($totalQty, 2) }}</td>
                    <td>{{ number_format($totalCtn, 2) }}</td>
                    <td>{{ number_format($totalBonus) }}</td>
                    <td colspan="3"></td>
                    <td>{{ number_format($purchase->subtotal_amount, 2) }}</td>
                </tr>

                <tr>
                    <td colspan="6" style="border: none;"></td>
                    <td colspan="2" style="text-align: right; border:none; font-weight: bold;">Subtotal:</td>
                    <td style="font-weight: bold; border:none;">{{ number_format($purchase->subtotal_amount, 2) }}</td>
                </tr>
                <tr>
                    <td colspan="6" style="border: none;"></td>
                    <td colspan="2" style="text-align: right; border:none; font-weight: bold;">Discount:</td>
                    <td style="font-weight: bold; border:none;">{{ number_format($purchase->discount_amount, 2) }}</td>
                </tr>
                <tr style="font-weight: bold;">
                    <td colspan="6" style="border: none;"></td>
                    <td colspan="2" style="text-align: right; border:none; text-transform: uppercase;">Total Amount:
                    </td>
                    <td style="border:none;">{{ number_format($purchase->total_amount, 2) }}</td>
                </tr>
            </tbody>
        </table>

        <div style="">
            <p style="font-size: 14px" class="primary"><strong>Note: </strong>{{ $purchase->note }}</p>
            <div style="width:40%;">
                <table style="font-size: 11px;">
                    <tr>
                        <td>Previous Balance</td>
                        <td style="font-weight: bold;">{{ number_format($previousBalance, 2) }}</td>
                    </tr>
                    <tr>
                        <td>Invoice Amount</td>
                        <td style="font-weight: bold;">{{ number_format($purchase->total_amount, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="text-left">Net Outstanding</td>
                        <td style="font-weight: bold;">{{ number_format($invoiceLedger->balance ?? 0, 2) }}</td>
                    </tr>
                </table>
            </div>
        </div>
    </div>

    <div class="footer">
        <div class="signature">Authorized By</div>
        <div class="signature">Delivered By</div>
        <div class="signature">Received By</div>
    </div>
</body>

</html>
