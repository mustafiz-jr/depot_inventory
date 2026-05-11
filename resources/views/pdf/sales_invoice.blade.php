<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Sales Invoice - {{ $sale->invoice_no }}</title>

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
            '#1e293b',
            '#334155',
            '#020617',
            '#1c1917',
            '#44403c',
            '#451a03',
            '#78350f',
            '#713f12',
            '#3f6212',
            '#166534',
            '#065f46',
            '#0f766e',
            '#0e7490',
            '#1d4ed8',
            '#1e40af',
            '#3730a3',
            '#5b21b6',
            '#6d28d9',
            '#7e22ce',
            '#86198f',
            '#9d174d',
            '#9f1239',
            '#be123c',
            '#dc2626',
            '#b91c1c',
            '#991b1b',
            '#7f1d1d',
            '#7c2d12',
            '#c2410c',
            '#9a3412',
            '#ea580c',
            '#f97316',
            '#c2410c',
            '#854d0e',
            '#a16207',
            '#ca8a04',
            '#422006',
            '#713f12',
            '#365314',
            '#166534',
            '#064e3b',
            '#134e4a',
            '#164e63',
            '#1e3a8a',
            '#312e81',
            '#4c1d95',
            '#581c87',
            '#701a75',
            '#831843',
            '#881337',
            '#000000',
            '#171717',
            '#262626',
            '#404040',
            '#525252',
            '#022c22',
            '#064e3b',
            '#042f2e',
            '#083344',
            '#172554',
            '#1e1b4b',
            '#2e1065',
            '#4a044e',
            '#500724',
            '#450a07',
            '#431407',
            '#27272a',
            '#3f3f46',
            '#52525b',
            '#18181b',
            '#09090b',
            '#422006',
            '#541919',
            '#2d0630',
            '#062d30',
            '#192f54',
            '#2c5419',
            '#544c19',
            '#541919',
            '#195454',
            '#3e1954',
            '#54193a',
            '#19542a',
            '#333333',
            '#222222',
            '#111111',
        ];

        $depotId = auth()->user()->depot_id ?? 1;
        $colorIndex = ($depotId - 1) % 50;
        $selectedColor = $colors[$colorIndex];

        $previousBalance =
            \App\Models\CustomerLedger::where('customer_id', $sale->customer_id)
                ->where('id', '<', function ($query) use ($sale) {
                    $query->select('id')->from('customer_ledgers')->where('reference_no', $sale->invoice_no)->limit(1);
                })
                ->selectRaw('SUM(debit) - SUM(credit) as balance')
                ->first()->balance ?? 0;

        $netOutstanding = $previousBalance + $sale->due_amount;

        $chunks = $sale->items->chunk(23);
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
            line-height: 1.4;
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
            height: 140px;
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
            margin-top: 10px;
            clear: both;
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
    </style>
</head>

<body>
    <div class="watermark">{{ $sale->depot->name ?? 'WAREHOUSE' }}</div>

    <div class="header-fixed">
        <div class="corner-design"></div>
        <div class="primary-color" style="border-bottom:3px solid; width:85%; margin:auto;">
            <h1 class="company-name primary-color">{{ $sale->depot->name ?? 'Company Name' }}</h1>
            <p style="text-align:center; color:#555; margin: 5px 0;">{{ $sale->depot->address }}</p>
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
                                    <p style="margin:2px 0;">Invoice No: <strong>{{ $sale->invoice_no }}</strong></p>
                                    <p style="margin:2px 0;">Date:
                                        {{ \Carbon\Carbon::parse($sale->date)->format('d-m-Y') }}</p>
                                </td>
                                <td style="border:none; text-align:right;">
                                    <h2 class="primary-color" style="margin:0;">SALES INVOICE</h2>
                                    <p style="margin:0;"><strong>Sales Rep:</strong> {{ auth()->user()->name }}</p>
                                </td>
                            </tr>
                        </table>

                        <div style="margin-bottom: 10px; border-bottom: 1px dashed #ccc; padding-bottom: 10px;"
                            class="clearfix">
                            <div style="width:60%; float:left;">
                                <strong>Customer:</strong> {{ $sale->customer->organization_name }}<br>
                                <strong>Address:</strong> {{ $sale->customer->address }}
                            </div>
                            <div style="width:35%; float:right; text-align:right;">
                                <strong>Phone:</strong> {{ $sale->customer->phone }}<br>
                                <strong>Email:</strong> {{ $sale->customer->email }}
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
                                            <td class="text-left">{{ $item->product->name }}</td>
                                            <td>{{ number_format($item->quantity / ($item->product->pcs_per_carton ?: 1), 2) }}
                                            </td>
                                            <td>{{ number_format($item->quantity, 0) }}</td>
                                            <td>{{ number_format($item->bonus_piece, 0) }}</td>
                                            <td>{{ number_format($item->net_unit_price, 2) }}</td>
                                            <td>{{ number_format($item->net_unit_price / $item->product->pcs_per_carton, 2) }}
                                            </td>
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
                                            <td class="text-right">{{ number_format($sale->subtotal_amount, 2) }}</td>
                                        </tr>
                                        <tr style="font-weight: bold;">
                                            <td colspan="7" style="text-align: right">Discount
                                                ({{ $sale->discount_percent }}%):</td>
                                            <td class="text-right">-{{ number_format($sale->discount_amount, 2) }}</td>
                                        </tr>
                                        <tr style="font-weight: bold;">
                                            <td colspan="7" style="text-align: right">Net Payable Amount:</td>
                                            <td class="text-right">{{ number_format($sale->total_amount, 2) }}</td>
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
                                                    $amountInWords = $formatter->format($sale->total_amount);
                                                } else {
                                                    $amountInWords = number_format($sale->total_amount, 2);
                                                }
                                            @endphp
                                            {{ ucwords($amountInWords) }} Taka Only.
                                        </p>
                                        <p style="margin-top:5px;"><strong>Note:</strong> {{ $sale->note }}</p>
                                    </div>
                                    <div style="width: 40%; float: right;">
                                        <table class="summary-table" style="width: 100%;">
                                            <tr>
                                                <td class="text-left">Previous Balance</td>
                                                <td class="text-right">{{ number_format($previousBalance, 2) }}</td>
                                            </tr>
                                            <tr>
                                                <td class="text-left">Current Invoice Due</td>
                                                <td class="text-right">{{ number_format($sale->due_amount, 2) }}</td>
                                            </tr>
                                            <tr style="font-weight: bold; border-top: 1px solid #000;">
                                                <td class="text-left">Net Outstanding</td>
                                                <td class="text-right">{{ number_format($netOutstanding, 2) }}</td>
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
