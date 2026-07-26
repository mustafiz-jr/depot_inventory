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
            margin: 140px 40px 140px 40px;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
            font-size: 13px;
        }

        .watermark {
            position: fixed;
            top: 40%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.1;
            font-size: 45px;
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
            top: -110px;
            left: 0;
            right: 0;
            height: 100px;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 30px;
            font-weight: bold;
            text-align: center;
            margin: 0;
        }

        .report-title {
            font-size: 18px;
            font-weight: bold;
            text-align: center;
            margin-top: 3px;
            letter-spacing: 0.5px;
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
            width: 200px;
            float: right;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 5px;
            font-weight: bold;
            font-size: 12px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 20px;
        }

        .info-label {
            font-weight: bold;
        }

        table.detail-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
        }

        table.detail-table th,
        table.detail-table td {
            border: 0.5px solid #6b7280;
            padding: 5px 4px;
            text-align: center;
            vertical-align: top;
        }

        table.detail-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        table.detail-table thead {
            display: table-header-group !important;
        }

        table.detail-table tr {
            page-break-inside: avoid !important;
        }

        table.detail-table caption {
            text-align: left;
            font-weight: bold;
            margin-top: 8px;
            margin-bottom: 4px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
            color: #374151;
            page-break-inside: avoid !important;
        }

        .product-block {
            margin-bottom: 35px;
        }

        .product-title {

            padding: 6px 8px;
            font-weight: bold;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
            border-left: 4px solid {{ $selectedColor }};
            margin-bottom: 8px;
            page-break-inside: avoid !important;
        }

        .badge {
            background: {{ $selectedColor }};
            color: white;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 10px;
            display: inline-block;
        }

        .summary-box {
            margin-top: 15px;
            background: #f9fafb;
            border: 0.5px solid #6b7280;
            padding: 10px;
            font-size: 12px;
            page-break-inside: avoid !important;
        }

        .summary-line {
            margin-bottom: 5px;
        }

        .footer-note {
            margin-top: 25px;
            text-align: center;
            font-size: 12px;
            color: #4b5563;
            font-style: italic;
            page-break-inside: avoid !important;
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
    </style>
</head>

<body>
    <div class="watermark">{{ $depot->name ?? 'Company' }}</div>

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <div class="report-title">Supplier Performance (Detailed)</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <div class="content-area">
        <table class="info-section" style="width:100%; border:none;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 50%; vertical-align: top; line-height: 1.6;">
                    <span class="info-label">Supplier:</span> {{ $supplier->company_name }}<br>
                    <span class="info-label">Agent:</span> {{ $supplier->agent_name }}<br>
                    <span class="info-label">Address:</span> {{ $supplier->address }}
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 50%; vertical-align: top; line-height: 1.6;">
                    <span class="info-label">Period:</span>
                    {{ $startDate ? date('d-m-Y', strtotime($startDate)) : 'All' }} to
                    {{ $endDate ? date('d-m-Y', strtotime($endDate)) : 'All' }}<br>
                    <span class="info-label">Generated:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                    <span class="info-label">Phone:</span> {{ $supplier->phone }}
                </td>
            </tr>
        </table>

        @if (empty($reportData))
            <div style="text-align:center; margin-top:50px; border: 1px dashed #cbd5e1; padding: 20px;">
                <p style="margin:0; font-style: italic; color: #64748b;">No data found for this supplier.</p>
            </div>
        @else
            @foreach ($reportData as $index => $pd)
                <div class="product-block">
                    <div class="product-title clearfix">
                        <span style="float:left;">{{ $index + 1 }}. {{ $pd['product']->name }}
                            ({{ $pd['product']->code }})
                        </span>
                        <span class="badge" style="float:right;">Profit:
                            {{ number_format($pd['totals']['profit'], 2) }} TK</span>
                    </div>

                    <table class="detail-table">
                        <caption>Purchase Transactions</caption>
                        <thead>
                            <tr>
                                <th width="15%">Date</th>
                                <th width="20%">Invoice No</th>
                                <th width="15%">CTN</th>
                                <th width="15%">Pcs</th>
                                <th width="15%" class="text-right">Price/Pcs</th>
                                <th width="20%" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($pd['purchase_items'] as $pi)
                                @php $qty = $formatQty($pi->quantity, $pd['product']->pcs_per_carton); @endphp
                                <tr>
                                    <td>{{ date('d-m-Y', strtotime($pi->purchase->date)) }}</td>
                                    <td><code>{{ $pi->purchase->invoice_no }}</code></td>
                                    <td>{{ number_format($pi->quantity / $pd['product']->pcs_per_carton, 2) }}</td>
                                    <td>{{ number_format($pi->quantity, 2) }}</td>
                                    <td class="text-right">
                                        {{ number_format($pi->net_unit_price / $pd['product']->pcs_per_carton, 2) }}
                                    </td>
                                    <td class="text-right">{{ number_format($pi->total_price, 2) }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="6" style="font-style:italic; color:#666;">No purchases</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>

                    <table class="detail-table">
                        <caption>Purchase Returns</caption>
                        <thead>
                            <tr>
                                <th width="15%">Date</th>
                                <th width="20%">Return Invoice</th>
                                <th width="15%">CTN</th>
                                <th width="15%">Pcs</th>
                                <th width="15%" class="text-right">Price/Pcs</th>
                                <th width="20%" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($pd['purchase_return_items'] as $pri)
                                @php $qty = $formatQty($pri->quantity, $pd['product']->pcs_per_carton); @endphp
                                <tr>
                                    <td>{{ date('d-m-Y', strtotime($pri->purchaseReturn->date)) }}</td>
                                    <td><code>{{ $pri->purchaseReturn->invoice_no }}</code></td>
                                    <td>{{ number_format($pri->quantity / $pd['product']->pcs_per_carton, 2) }}</td>
                                    <td>{{ number_format($pri->quantity, 2) }}</td>
                                    <td class="text-right">{{ number_format($pri->unit_price, 2) }}</td>
                                    <td class="text-right">{{ number_format($pri->total_price, 2) }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="6" style="font-style:italic; color:#666;">No purchase returns</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>

                    <table class="detail-table">
                        <caption>Sales to Customers</caption>
                        <thead>
                            <tr>
                                <th width="25%">Customer</th>
                                <th width="12%">Date</th>
                                <th width="15%">Invoice</th>
                                <th width="11%">CTN</th>
                                <th width="11%">Pcs</th>
                                <th width="12%" class="text-right">Unit Price</th>
                                <th width="14%" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($pd['sales_by_customer'] as $custData)
                                @foreach ($custData['invoices'] as $inv)
                                    <tr>
                                        <td class="text-left">
                                            {{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}
                                        </td>
                                        <td>{{ date('d-m-Y', strtotime($inv->date)) }}</td>
                                        <td><code>{{ $inv->invoice_no }}</code></td>
                                        <td>{{ number_format($inv->quantity / $pd['product']->pcs_per_carton, 2) }}
                                        </td>
                                        <td>{{ number_format($inv->quantity, 2) }}</td>
                                        <td class="text-right">
                                            {{ number_format($inv->unit_price / $pd['product']->pcs_per_carton, 2) }}
                                        </td>
                                        <td class="text-right">{{ number_format($inv->total_price, 2) }}</td>
                                    </tr>
                                @endforeach
                                <tr style="background:#f9fafb; font-weight:bold;">
                                    <td colspan="4" class="text-right">Subtotal
                                        ({{ $custData['customer']->organization_name }})
                                        :</td>
                                    <td>{{ number_format($custData['total_qty'], 2) }}</td>
                                    <td></td>
                                    <td class="text-right">{{ number_format($custData['total_amount'], 2) }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="7" style="font-style:italic; color:#666;">No sales</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>

                    <table class="detail-table">
                        <caption>Sales Returns from Customers</caption>
                        <thead>
                            <tr>
                                <th width="25%">Customer</th>
                                <th width="12%">Date</th>
                                <th width="15%">Return Invoice</th>
                                <th width="11%">CTN</th>
                                <th width="11%">Pcs</th>
                                <th width="12%" class="text-right">Price/Pcs</th>
                                <th width="14%" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($pd['sales_returns_by_customer'] as $retData)
                                @foreach ($retData['returns'] as $ret)
                                    <tr>
                                        <td class="text-left">
                                            {{ $retData['customer']->organization_name ?? $retData['customer']->owner_name }}
                                        </td>
                                        <td>{{ date('d-m-Y', strtotime($ret->date)) }}</td>
                                        <td><code>{{ $ret->return_invoice_no }}</code></td>
                                        <td>{{ number_format($ret->quantity / $pd['product']->pcs_per_carton, 2) }}
                                        </td>
                                        <td>{{ number_format($ret->quantity, 2) }}</td>
                                        <td class="text-right">{{ number_format($ret->unit_price, 2) }}</td>
                                        <td class="text-right">{{ number_format($ret->total_price, 2) }}</td>
                                    </tr>
                                @endforeach
                                <tr style="background:#f9fafb; font-weight:bold;">
                                    <td colspan="4" class="text-right">Subtotal
                                        ({{ $retData['customer']->organization_name }})
                                        :</td>
                                    <td>{{ number_format($retData['total_qty'], 2) }}</td>
                                    <td></td>
                                    <td class="text-right">{{ number_format($retData['total_amount'], 2) }}</td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="7" style="font-style:italic; color:#666;">No sales returns</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>

                    <div class="summary-box">
                        <div
                            style="background:#f3f4f6; padding:5px 8px; margin:-10px -10px 8px -10px; font-weight:bold; border-bottom: 0.5px solid #6b7280;">
                            Summary for {{ $pd['product']->name }}
                        </div>
                        <div class="summary-line"><strong>Total Purchase:</strong>
                            {{ number_format($pd['totals']['totalPurchaseQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['totalPurchaseAmount'], 2) }} TK</div>
                        <div class="summary-line"><strong>Total Purchase Return:</strong>
                            {{ number_format($pd['totals']['totalPurchaseReturnQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['totalPurchaseReturnAmount'], 2) }} TK</div>
                        <div class="summary-line" style="border-bottom:1px dashed #6b7280; padding-bottom:4px;">
                            <strong>Net Purchase (after returns):</strong>
                            {{ number_format($pd['totals']['netPurchasedQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['netPurchasedAmount'], 2) }} TK
                        </div>
                        <div class="summary-line"><strong>Total Sale:</strong>
                            {{ number_format($pd['totals']['totalSaleQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['totalSaleAmount'], 2) }} TK</div>
                        <div class="summary-line"><strong>Total Sale Return:</strong>
                            {{ number_format($pd['totals']['totalSaleReturnQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['totalSaleReturnAmount'], 2) }} TK</div>
                        <div class="summary-line" style="border-bottom:1px dashed #6b7280; padding-bottom:4px;">
                            <strong>Net Sale (after returns):</strong>
                            {{ number_format($pd['totals']['netSoldQty'], 2) }} Pcs | Value (Revenue):
                            {{ number_format($pd['totals']['netRevenue'], 2) }} TK
                        </div>
                        <div class="summary-line"><strong>Average Purchase Cost / Unit:</strong>
                            {{ number_format($pd['totals']['avgCost'], 2) }} TK</div>
                        <div class="summary-line"><strong>COGS (Cost of Goods Sold):</strong>
                            {{ number_format($pd['totals']['cogs'], 2) }} TK</div>
                        <div class="summary-line" style="border-bottom:1px dashed #6b7280; padding-bottom:4px;">
                            <strong>Gross Profit / Loss:</strong>
                            <span class=""
                                style="font-weight:bold;">{{ number_format($pd['totals']['profit'], 2) }} TK</span>
                        </div>
                        <div class="summary-line"><strong>Pending Return to Supplier:</strong>
                            {{ number_format($pd['totals']['pendingReturnQty'], 2) }} Pcs | Value:
                            {{ number_format($pd['totals']['pendingReturnValue'], 2) }} TK</div>
<<<<<<< HEAD
                        <div class="summary-line" style="color:#555; margin-top:5px; font-size:10px;">
=======
                        <div class="summary-line" style="color:#555; margin-top:5px; font-size:12px;">
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
                            *Pending Return = Sale Return not yet returned to supplier. Positive value means you owe
                            stock to supplier.
                        </div>
                    </div>
                </div>
            @endforeach
            <div class="footer-note">Score = (Purchase + Sale) – (Purchase Returns + Sales Returns). Higher is better.
            </div>
        @endif
    </div>
</body>

</html>
