<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Product Performance Report</title>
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

        h1 {
            text-align: center;
            color: {{ $selectedColor }};
            text-transform: uppercase;
            font-size: 20px;
        }

        .header-info {
            margin-bottom: 20px;
            border-top: 2px solid {{ $selectedColor }};
            padding-top: 10px;
            display: flex;
            justify-content: space-between;
        }

      .company-name {
            font-size: 20px;
            font-weight: bold;
            text-align: center;
            margin: 0;

        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 10px;
        }

        th,
        td {
            border: 1px solid #999;
            padding: 5px;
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
            font-size: 10px;
        }

        .footer {
            margin-top: 30px;
            text-align: center;
            font-size: 9px;
            color: #666;
        }

        .customer-group {
            margin-top: 20px;
            border-top: 1px dashed #ccc;
            padding-top: 10px;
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
    </style>
</head>

<body>
    <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
    <h5 style="text-align: center;">Product Performance (Detailed)</h5>
    <div class="header-info">
        <div>
            <strong>Product:</strong> {{ $product->name }} ({{ $product->code }})<br>
            <strong>Supplier:</strong> {{ $product->supplier->company_name ?? 'N/A' }}
        </div>
        <div>
            <strong>Period:</strong> {{ $startDate ? date('d-m-Y', strtotime($startDate)) : 'All' }} to
            {{ $endDate ? date('d-m-Y', strtotime($endDate)) : 'All' }}<br>
            <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}
        </div>
    </div>

    <!-- Purchase Transactions Table -->
    <table>
        <caption style="text-align:left; font-weight:bold;">Purchase Transactions</caption>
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
            @empty
                <tr>
                    <td colspan="6">No purchases</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <!-- Purchase Returns Table -->
    <table>
        <caption style="text-align:left; font-weight:bold;">Purchase Returns</caption>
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
            @empty
                <tr>
                    <td colspan="6">No purchase returns</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <!-- Sales & Sales Returns by Customer -->
    @foreach ($salesByCustomer as $custId => $custData)
        <div class="customer-group">
            <strong>Customer:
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

    <!-- Enhanced Overall Financial Summary -->
    <div class="summary-box">
        <div class="summary-line">
            <strong>Total Purchase (Paid):</strong>
            {{ number_format($totals['totalPurchaseQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['totalPurchaseAmount'] ?? 0, 2) }}
        </div>
        <div class="summary-line">
            <strong>Total Purchase Return:</strong>
            {{ number_format($totals['totalPurchaseReturnQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['totalPurchaseReturnAmount'] ?? 0, 2) }}
        </div>
        <div class="summary-line" style="border-bottom: 1px dashed #aaa; padding-bottom: 4px;">
            <strong>Net Purchase (after returns):</strong>
            {{ number_format($totals['netPurchasedQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['netPurchasedAmount'] ?? 0, 2) }}
        </div>

        <div class="summary-line">
            <strong>Total Sale (Paid):</strong>
            {{ number_format($totals['totalSaleQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['totalSaleAmount'] ?? 0, 2) }}
        </div>
        <div class="summary-line">
            <strong>Total Sale Return:</strong>
            {{ number_format($totals['totalSaleReturnQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['totalSaleReturnAmount'] ?? 0, 2) }}
        </div>
        <div class="summary-line" style="border-bottom: 1px dashed #aaa; padding-bottom: 4px;">
            <strong>Net Sale (after returns):</strong>
            {{ number_format($totals['netSoldQty'] ?? 0, 2) }} Pcs |
            Value (Revenue): {{ number_format($totals['netRevenue'] ?? 0, 2) }}
        </div>

        <div class="summary-line">
            <strong>Average Purchase Cost / Unit:</strong>
            {{ number_format($totals['avgCost'] ?? 0, 2) }} TK
        </div>
        <div class="summary-line">
            <strong>COGS (Cost of Goods Sold):</strong>
            {{ number_format($totals['cogs'] ?? 0, 2) }} TK
        </div>
        <div class="summary-line" style="border-bottom: 1px dashed #aaa; padding-bottom: 4px;">
            <strong>Gross Profit / Loss:</strong>
            {{ number_format($totals['profit'] ?? 0, 2) }} TK
        </div>

        <div class="summary-line">
            <strong>Pending Return to Supplier:</strong>
            {{ number_format($totals['pendingReturnQty'] ?? 0, 2) }} Pcs |
            Value: {{ number_format($totals['pendingReturnValue'] ?? 0, 2) }} TK
        </div>
        <div class="summary-line" style="font-size: 9px; color: #555; margin-top: 5px;">
            *Pending Return = Sale Return not yet returned to supplier. Positive value means you owe stock to supplier.
        </div>
    </div>

    <div class="footer">Generated by: {{ $depot->owner_name ?? 'Admin' }}</div>
</body>

</html>
