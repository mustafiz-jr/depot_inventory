<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Product Performance Report</title>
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
            margin: 1.5cm;
        }

        body {
            font-family: "Inter", sans-serif;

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

        .company-name {
            font-size: 22px;
            font-weight: bold;
            text-align: center;
            margin: 0;
            color: {{ $selectedColor }};
        }

        .header-info {
            margin-bottom: 20px;
            border-top: 2px solid {{ $selectedColor }};
            padding-top: 10px;
            display: flex;
            justify-content: space-between;
            font-size: 13px;
        }

        .header-info strong {
            font-weight: bold;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 11px;
        }

        th,
        td {
            border: 1px solid #999;
            padding: 4px;
            text-align: center;
            vertical-align: top;
        }

        th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        .summary-box {
            margin-top: 15px;
            background: #f9fafb;
            border: 1px solid #ddd;
            padding: 8px;
            font-size: 11px;
        }

        .footer {
            margin-top: 30px;
            text-align: center;
            font-size: 11px;
            color: #666;
        }

        .customer-group {
            margin-top: 20px;
            border-top: 1px dashed #ccc;
            padding-top: 10px;
            font-size: 11px;
        }

        .summary-table {
            width: 100%;
            margin: 5px 0;
        }

        .summary-table td {
            border: none;
            padding: 2px;
            text-align: left;
        }

        .profit {
            color: green;
            font-weight: bold;
        }

        .loss {
            color: red;
            font-weight: bold;
        }

        .footer-fixed {
            position: fixed;
            bottom: 20px;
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

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company Name' }}</div>
    <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
    <h5 style="text-align: center;">Product Performance (Detailed)</h5>
    <div class="header-info">
        <div><strong>Product:</strong> {{ $product->name }} ({{ $product->code }})<br><strong>Supplier:</strong>
            {{ $product->supplier->company_name ?? 'N/A' }}</div>
        <div><strong>Period:</strong> {{ $startDate ? date('d-m-Y', strtotime($startDate)) : 'All' }} to
            {{ $endDate ? date('d-m-Y', strtotime($endDate)) : 'All' }}<br><strong>Generated:</strong>
            {{ now()->format('d-m-Y h:i A') }}</div>
    </div>
    <table>
        <caption style="text-align:left; font-weight:bold;font-size:11px;margin-bottom:3px;">Purchase Transactions
        </caption>
        <thead>
            <tr>
                <th>Date</th>
                <th>Invoice No</th>
                <th>Ctn</th>
                <th>Pcs</th>
                <th>Price/Pcs</th>
                <th>Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse($purchaseItems as $pi)
                @php $qty = $formatQty($pi->quantity, $product->pcs_per_carton); @endphp
                <tr>
                    <td>{{ date('d-m-Y', strtotime($pi->purchase->date)) }}</td>
                    <td>{{ $pi->purchase->invoice_no }}</td>
                    <td>{{ $pi->quantity / $product->pcs_per_carton }}</td>
                    <td>{{ $pi->quantity }}</td>
                    <td>{{ number_format($pi->net_unit_price / $product->pcs_per_carton, 2) }}</td>
                    <td>{{ number_format($pi->total_price, 2) }}</td>
                </tr>
            @empty <tr>
                    <td colspan="6">No purchases</td>
                </tr>
            @endforelse
        </tbody>
    </table>
    <table>
        <caption style="text-align:left; font-weight:bold;font-size:11px;margin-bottom:3px;">Purchase Returns</caption>
        <thead>
            <tr>
                <th>Date</th>
                <th>Return Invoice</th>
                <th>Ctn</th>
                <th>Pcs</th>
                <th>Price/Pcs</th>
                <th>Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse($purchaseReturnItems as $pri)
                @php $qty = $formatQty($pri->quantity, $product->pcs_per_carton); @endphp
                <tr>
                    <td>{{ date('d-m-Y', strtotime($pri->purchaseReturn->date)) }}</td>
                    <td>{{ $pri->purchaseReturn->invoice_no }}</td>
                    <td>{{ $pri->quantity / $product->pcs_per_carton }}</td>
                    <td>{{ $pri->quantity }}</td>
                    <td>{{ number_format($pri->unit_price, 2) }}</td>
                    <td>{{ number_format($pri->total_price, 2) }}</td>
                </tr>
            @empty <tr>
                    <td colspan="6">No purchase returns</td>
                </tr>
            @endforelse
        </tbody>
    </table>
    @foreach ($salesByCustomer as $custId => $custData)
        <div class="customer-group"><strong>Customer:
                {{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}</strong>
            <table style="margin-top:5px;">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Invoice No</th>
                        <th>Ctn</th>
                        <th>Pcs</th>
                        <th>Price/Pcs</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($custData['invoices'] as $inv)
                        <tr>
                            <td>{{ date('d-m-Y', strtotime($inv->date)) }}</td>
                            <td>{{ $inv->invoice_no }}</td>
                            <td>{{ $inv->quantity / $product->pcs_per_carton }}</td>
                            <td>{{ $inv->quantity }}</td>
                            <td>{{ number_format($inv->unit_price / $product->pcs_per_carton, 2) }}</td>
                            <td>{{ number_format($inv->total_price, 2) }}</td>
                        </tr>
                    @endforeach
                    <tr style="background:#f3f4f6;">
                        <th colspan="4">Total Sales to this Customer</th>
                        <th>{{ number_format($custData['total_qty'], 2) }}</th>
                        <th>{{ number_format($custData['total_amount'], 2) }}</th>
                    </tr>
                </tbody>
            </table>
            @if (isset($salesReturnsByCustomer[$custId]))
                <table style="margin-top:5px;">
                    <thead>
                        <tr>
                            <th>Return Date</th>
                            <th>Return Invoice</th>
                            <th>Ctn</th>
                            <th>Pcs</th>
                            <th>Price/Pcs</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($salesReturnsByCustomer[$custId]['returns'] as $ret)
                            <tr>
                                <td>{{ date('d-m-Y', strtotime($ret->date)) }}</td>
                                <td>{{ $ret->return_invoice_no }}</td>
                                <td>{{ $ret->quantity / $product->pcs_per_carton }}</td>
                                <td>{{ $ret->quantity }}</td>
                                <td>{{ number_format($ret->unit_price, 2) }}</td>
                                <td>{{ number_format($ret->total_price, 2) }}</td>
                            </tr>
                        @endforeach
                        <tr style="background:#f3f4f6;">
                            <th colspan="4">Total Returns from this Customer</th>
                            <th>{{ number_format($salesReturnsByCustomer[$custId]['total_qty'], 2) }}</th>
                            <th>{{ number_format($salesReturnsByCustomer[$custId]['total_amount'], 2) }}</th>
                        </tr>
                    </tbody>
                </table>
            @endif
        </div>
    @endforeach
    @if (empty($salesByCustomer))
        <p>No sales records.</p>
    @endif
    <div class="summary-box">
        <div class="summary-line"><strong>Total Purchase (Paid):</strong>
            {{ number_format($totals['totalPurchaseQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['totalPurchaseAmount'] ?? 0, 2) }}</div>
        <div class="summary-line"><strong>Total Purchase Return:</strong>
            {{ number_format($totals['totalPurchaseReturnQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['totalPurchaseReturnAmount'] ?? 0, 2) }}</div>
        <div class="summary-line" style="padding-bottom: 4px;"><strong>Net Purchase (after returns):</strong>
            {{ number_format($totals['netPurchasedQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['netPurchasedAmount'] ?? 0, 2) }}</div>
        <div class="summary-line"><strong>Total Sale (Paid):</strong>
            {{ number_format($totals['totalSaleQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['totalSaleAmount'] ?? 0, 2) }}</div>
        <div class="summary-line"><strong>Total Sale Return:</strong>
            {{ number_format($totals['totalSaleReturnQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['totalSaleReturnAmount'] ?? 0, 2) }}</div>
        <div class="summary-line" style="padding-bottom: 4px;"><strong>Net Sale (after returns):</strong>
            {{ number_format($totals['netSoldQty'] ?? 0, 2) }} Pcs | Value (Revenue):
            {{ number_format($totals['netRevenue'] ?? 0, 2) }}</div>
        <div class="summary-line"><strong>Average Purchase Cost / Unit:</strong>
            {{ number_format($totals['avgCost'] ?? 0, 2) }} TK</div>
        <div class="summary-line"><strong>COGS (Cost of Goods Sold):</strong>
            {{ number_format($totals['cogs'] ?? 0, 2) }} TK</div>
        <div class="summary-line" style="padding-bottom: 4px;"><strong>Gross Profit / Loss:</strong>
            {{ number_format($totals['profit'] ?? 0, 2) }} TK</div>
        <div class="summary-line"><strong>Pending Return to Supplier:</strong>
            {{ number_format($totals['pendingReturnQty'] ?? 0, 2) }} Pcs | Value:
            {{ number_format($totals['pendingReturnValue'] ?? 0, 2) }} TK</div>
        <div class="summary-line" style="font-size: 11px; color: #555; margin-top: 5px;">*Pending Return = Sale Return
            not yet returned to supplier. Positive value means you owe stock to supplier.</div>
    </div>
    <div class="footer">Generated by: {{ $depot->owner_name ?? 'Admin' }}</div>
    <div class="footer-fixed clearfix">
        <div class="signature-box-1">Authorized Signature</div>
    </div>
</body>

</html>
