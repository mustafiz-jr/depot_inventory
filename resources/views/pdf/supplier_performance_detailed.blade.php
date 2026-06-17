<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Supplier Performance Report</title>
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

        h1 {
            text-align: center;
            color: {{ $selectedColor }};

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
            font-size: 24px;
            font-weight: bold;
            text-align: center;
            margin: 0;

        }

        .product-block {
            margin-top: 30px;
            page-break-inside: avoid;
        }

        .product-title {
            background: #f3f4f6;
            padding: 8px;
            font-weight: bold;
            font-size: 12px;
            border-left: 4px solid {{ $selectedColor }};
            margin-bottom: 8px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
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

        .footer {
            margin-top: 30px;
            text-align: center;
            font-size: 9px;
            color: #666;
        }

        .badge {
            background: {{ $selectedColor }};
            color: white;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 9px;
            display: inline-block;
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
    <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE' }}</h1>
    <h5 style="text-align: center;">Supplier Performance (Detailed)</h5>
    <div class="header-info">
        <div>
            <strong>Supplier:</strong> {{ $supplier->company_name }} <br>
            <strong>Agent:</strong> {{ $supplier->agent_name }} <br>
            <strong>Address:</strong> {{ $supplier->address }}
        </div>
        <div>
            <strong>Phone:</strong> {{ $supplier->phone }} <br>
            <strong>Period:</strong> {{ $startDate ? date('d-m-Y', strtotime($startDate)) : 'All' }} to
            {{ $endDate ? date('d-m-Y', strtotime($endDate)) : 'All' }} <br>
            <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}
        </div>
    </div>

    @if (empty($reportData))
        <p style="text-align:center;">No data found for this supplier.</p>
    @else
        @foreach ($reportData as $index => $pd)
            <div class="product-block">
                <div class="product-title">
                    {{ $index + 1 }}. {{ $pd['product']->name }} ({{ $pd['product']->code }})
                    <span class="badge" style="float:right;">Profit: {{ number_format($pd['totals']['profit'], 2) }}
                        TK</span>
                </div>

                <!-- Purchase Transactions -->
                <table>
                    <caption style="text-align:left; font-weight:bold;">Purchase Transactions</caption>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Invoice No</th>
                            <th>CTN</th>
                            <th>Pcs</th>
                            <th>Price/Pcs</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['purchase_items'] as $pi)
                            @php $qty = $formatQty($pi->quantity, $pd['product']->pcs_per_carton); @endphp
                            <tr>
                                <td>{{ date('d-m-Y', strtotime($pi->purchase->date)) }}</td>
                                <td>{{ $pi->purchase->invoice_no }}</td>
                                <td>{{ $pi->quantity / $pd['product']->pcs_per_carton }}</td>
                                <td>{{ $pi->quantity }}</td>
                                <td>{{ number_format($pi->net_unit_price / $pd['product']->pcs_per_carton, 2) }}</td>
                                <td>{{ number_format($pi->total_price, 2) }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="6">No purchases</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>

                <!-- Purchase Returns -->
                <table>
                    <caption style="text-align:left; font-weight:bold;">Purchase Returns</caption>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Return Invoice</th>
                            <th>CTN</th>
                            <th>Pcs</th>
                            <th>Price/Pcs</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['purchase_return_items'] as $pri)
                            @php $qty = $formatQty($pri->quantity, $pd['product']->pcs_per_carton); @endphp
                            <tr>
                                <td>{{ date('d-m-Y', strtotime($pri->purchaseReturn->date)) }}</td>
                                <td>{{ $pri->purchaseReturn->invoice_no }}</td>
                                <td>{{ $pri->quantity / $pd['product']->pcs_per_carton }}</td>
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

                <!-- Sales grouped by Customer -->
                <table>
                    <caption style="text-align:left; font-weight:bold;">Sales to Customers</caption>
                    <thead>
                        <tr>
                            <th>Customer</th>
                            <th>Date</th>
                            <th>Invoice</th>
                            <th>CTN</th>
                            <th>Pcs</th>
                            <th>Unit Price</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['sales_by_customer'] as $custData)
                            @foreach ($custData['invoices'] as $inv)
                                <tr>
                                    <td>{{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}
                                    </td>
                                    <td>{{ date('d-m-Y', strtotime($inv->date)) }}</td>
                                    <td>{{ $inv->invoice_no }}</td>
                                    <td>{{ $inv->quantity / $pd['product']->pcs_per_carton }}</td>
                                    <td>{{ $inv->quantity }}</td>
                                    <td>{{ number_format($inv->unit_price / $pd['product']->pcs_per_carton, 2) }}</td>
                                    <td>{{ number_format($inv->total_price, 2) }}</td>
                                </tr>
                            @endforeach
                            <tr style="background:#f3f4f6;">
                                <td colspan="4"><strong>Subtotal
                                        ({{ $custData['customer']->organization_name }})
                                    </strong></td>
                                <td><strong>{{ number_format($custData['total_qty'], 2) }}</strong></td>
                                <td></td>
                                <td><strong>{{ number_format($custData['total_amount'], 2) }}</strong></td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="7">No sales</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>

                <!-- Sales Returns grouped by Customer -->
                <table>
                    <caption style="text-align:left; font-weight:bold;">Sales Returns from Customers</caption>
                    <thead>
                        <tr>
                            <th>Customer</th>
                            <th>Date</th>
                            <th>Return Invoice</th>
                            <th>CTN</th>
                            <th>Pcs</th>
                            <th>Price/Pcs</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($pd['sales_returns_by_customer'] as $retData)
                            @foreach ($retData['returns'] as $ret)
                                <tr>
                                    <td>{{ $retData['customer']->organization_name ?? $retData['customer']->owner_name }}
                                    </td>
                                    <td>{{ date('d-m-Y', strtotime($ret->date)) }}</td>
                                    <td>{{ $ret->return_invoice_no }}</td>
                                    <td>{{ $ret->quantity / $pd['product']->pcs_per_carton }}</td>
                                    <td>{{ $ret->quantity }}</td>
                                    <td>{{ number_format($ret->unit_price, 2) }}</td>
                                    <td>{{ number_format($ret->total_price, 2) }}</td>
                                </tr>
                            @endforeach
                            <tr style="background:#f3f4f6;">
                                <td colspan="4"><strong>Subtotal
                                        ({{ $retData['customer']->organization_name }})
                                    </strong></td>
                                <td><strong>{{ number_format($retData['total_qty'], 2) }}</strong></td>
                                <td></td>
                                <td><strong>{{ number_format($retData['total_amount'], 2) }}</strong></td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="7">No sales returns</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>

                <!-- Enhanced Financial Summary for this product -->
                <div class="summary-box">
                    <div style="background:#f3f4f6; padding:5px 8px; margin:-8px -8px 8px -8px; font-weight:bold;">
                        Summary for {{ $pd['product']->name }}
                    </div>
                    <div class="summary-line">
                        <strong>Total Purchase:</strong>
                        {{ number_format($pd['totals']['totalPurchaseQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['totalPurchaseAmount'], 2) }} TK
                    </div>
                    <div class="summary-line">
                        <strong>Total Purchase Return:</strong>
                        {{ number_format($pd['totals']['totalPurchaseReturnQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['totalPurchaseReturnAmount'], 2) }} TK
                    </div>
                    <div class="summary-line" style="border-bottom:1px dashed #aaa; padding-bottom:4px;">
                        <strong>Net Purchase (after returns):</strong>
                        {{ number_format($pd['totals']['netPurchasedQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['netPurchasedAmount'], 2) }} TK
                    </div>

                    <div class="summary-line">
                        <strong>Total Sale:</strong>
                        {{ number_format($pd['totals']['totalSaleQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['totalSaleAmount'], 2) }} TK
                    </div>
                    <div class="summary-line">
                        <strong>Total Sale Return:</strong>
                        {{ number_format($pd['totals']['totalSaleReturnQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['totalSaleReturnAmount'], 2) }} TK
                    </div>
                    <div class="summary-line" style="border-bottom:1px dashed #aaa; padding-bottom:4px;">
                        <strong>Net Sale (after returns):</strong>
                        {{ number_format($pd['totals']['netSoldQty'], 2) }} Pcs |
                        Value (Revenue): {{ number_format($pd['totals']['netRevenue'], 2) }} TK
                    </div>

                    <div class="summary-line">
                        <strong>Average Purchase Cost / Unit:</strong>
                        {{ number_format($pd['totals']['avgCost'], 2) }} TK
                    </div>
                    <div class="summary-line">
                        <strong>COGS (Cost of Goods Sold):</strong>
                        {{ number_format($pd['totals']['cogs'], 2) }} TK
                    </div>
                    <div class="summary-line" style="border-bottom:1px dashed #aaa; padding-bottom:4px;">
                        <strong>Gross Profit / Loss:</strong>
                        {{ number_format($pd['totals']['profit'], 2) }} TK
                    </div>

                    <div class="summary-line">
                        <strong>Pending Return to Supplier:</strong>
                        {{ number_format($pd['totals']['pendingReturnQty'], 2) }} Pcs |
                        Value: {{ number_format($pd['totals']['pendingReturnValue'], 2) }} TK
                    </div>
                    <div class="summary-line" style="font-size:9px; color:#555; margin-top:5px;">
                        *Pending Return = Sale Return not yet returned to supplier. Positive value means you owe stock
                        to supplier.
                    </div>
                </div>
            </div>
        @endforeach
    @endif
    <div class="footer">Score = (Purchase + Sale) – (Purchase Returns + Sales Returns). Higher is better.</div>
</body>

</html>
