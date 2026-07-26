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
            margin: 130px 40px 140px 40px;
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
            top: -100px;
            left: 0;
            right: 0;
            height: 90px;
            text-align: center;
        }

        .primary-color {
            color: {{ $selectedColor }} !important;
        }

        .company-name {
            font-size: 30px;
            font-weight: bold;
            margin: 0;
        }

        .report-title {
            font-size: 18px;
            font-weight: bold;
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
            margin-bottom: 15px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 15px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
        }

        th,
        td {
            border: 0.5px solid #6b7280;
            padding: 5px 4px;
            text-align: center;
            vertical-align: top;
        }

        th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        thead {
            display: table-header-group !important;
        }

        tr {
            page-break-inside: avoid !important;
        }

        .customer-group {
            margin-top: 15px;
            page-break-inside: avoid !important;
        }

        .customer-title {
<<<<<<< HEAD
            font-size: 15px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
            font-weight: bold;
            margin-top: 10px;
            padding: 4px;
            background: #f9fafb;
            border-left: 3px solid {{ $selectedColor }};
        }

        .summary-section {
            width: 100%;
            margin-top: 20px;
            page-break-inside: avoid !important;
        }

        .summary-title {
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 5px;
            border-bottom: 1px solid {{ $selectedColor }};
            padding-bottom: 3px;
        }

        .summary-table {
            width: 55%;
            float: right;
            border-collapse: collapse;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid #6b7280;
            padding: 5px 8px;
            text-align: left;
        }

        .profit {
            color: #166534 !important;
            font-weight: bold;
        }

        .loss {
            color: #991B1B !important;
            font-weight: bold;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right !important;
        }

        .text-center {
            text-align: center !important;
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

    <div class="header-fixed">
        <div style="border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 5px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>
            <div class="report-title">Product Performance (Detailed)</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <div class="content-area">
        <table class="info-section" style="width:100%; border:none; margin-bottom: 15px;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top; line-height: 1.6;">
                    <strong>Product:</strong> {{ $product->name }} ({{ $product->code }})<br>
                    <strong>Supplier:</strong> {{ $product->supplier->company_name ?? 'N/A' }}
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.6;">
                    <strong>Period:</strong> {{ $startDate ? date('d-m-Y', strtotime($startDate)) : 'All' }} to
                    {{ $endDate ? date('d-m-Y', strtotime($endDate)) : 'All' }}<br>
                    <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}
                </td>
            </tr>
        </table>

        <table style="margin-top: 5px;">
            <caption
<<<<<<< HEAD
                style="text-align:left; font-weight:bold; font-size:13px; margin-bottom:3px; color: {{ $selectedColor }};">
=======
                style="text-align:left; font-weight:bold; font-size:12px; margin-bottom:3px; color: {{ $selectedColor }};">
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
                Purchase Transactions</caption>
            <thead>
                <tr>
                    <th style="width: 15%;">Date</th>
                    <th style="width: 20%;">Invoice No</th>
                    <th style="width: 15%;" class="text-right">Ctn</th>
                    <th style="width: 15%;" class="text-right">Pcs</th>
                    <th style="width: 15%;" class="text-right">Price/Pcs</th>
                    <th style="width: 20%;" class="text-right">Total</th>
                </tr>
            </thead>
            <tbody>
                @forelse($purchaseItems as $pi)
                    @php $qty = $formatQty($pi->quantity, $product->pcs_per_carton); @endphp
                    <tr>
                        <td>{{ date('d-m-Y', strtotime($pi->purchase->date)) }}</td>
                        <td>{{ $pi->purchase->invoice_no }}</td>
                        <td class="text-right">{{ number_format($pi->quantity / $product->pcs_per_carton, 2) }}</td>
                        <td class="text-right">{{ number_format($pi->quantity, 2) }}</td>
                        <td class="text-right">{{ number_format($pi->net_unit_price / $product->pcs_per_carton, 2) }}
                        </td>
                        <td class="text-right">{{ number_format($pi->total_price, 2) }}</td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="6" style="font-style: italic; color: #64748b;">No purchases found.</td>
                    </tr>
                @endforelse
            </tbody>
        </table>

        <table>
<<<<<<< HEAD
            <caption style="text-align:left; font-weight:bold; font-size:13px; margin-bottom:3px; color: #991B1B;">
=======
            <caption style="text-align:left; font-weight:bold; font-size:12px; margin-bottom:3px; color: #991B1B;">
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
                Purchase Returns</caption>
            <thead>
                <tr>
                    <th style="width: 15%;">Date</th>
                    <th style="width: 20%;">Return Invoice</th>
                    <th style="width: 15%;" class="text-right">Ctn</th>
                    <th style="width: 15%;" class="text-right">Pcs</th>
                    <th style="width: 15%;" class="text-right">Price/Pcs</th>
                    <th style="width: 20%;" class="text-right">Total</th>
                </tr>
            </thead>
            <tbody>
                @forelse($purchaseReturnItems as $pri)
                    @php $qty = $formatQty($pri->quantity, $product->pcs_per_carton); @endphp
                    <tr>
                        <td>{{ date('d-m-Y', strtotime($pri->purchaseReturn->date)) }}</td>
                        <td>{{ $pri->purchaseReturn->invoice_no }}</td>
                        <td class="text-right">{{ number_format($pri->quantity / $product->pcs_per_carton, 2) }}</td>
                        <td class="text-right">{{ number_format($pri->quantity, 2) }}</td>
                        <td class="text-right">{{ number_format($pri->unit_price, 2) }}</td>
                        <td class="text-right">{{ number_format($pri->total_price, 2) }}</td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="6" style="font-style: italic; color: #64748b;">No purchase returns found.</td>
                    </tr>
                @endforelse
            </tbody>
        </table>

        @foreach ($salesByCustomer as $custId => $custData)
            <div class="customer-group">
                <div class="customer-title">
                    Customer: {{ $custData['customer']->organization_name ?? $custData['customer']->owner_name }}
                </div>

                <table style="margin-top:5px; margin-bottom: 5px;">
                    <thead>
                        <tr>
                            <th style="width: 15%;">Date</th>
                            <th style="width: 20%;">Invoice No</th>
                            <th style="width: 15%;" class="text-right">Ctn</th>
                            <th style="width: 15%;" class="text-right">Pcs</th>
                            <th style="width: 15%;" class="text-right">Price/Pcs</th>
                            <th style="width: 20%;" class="text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($custData['invoices'] as $inv)
                            <tr>
                                <td>{{ date('d-m-Y', strtotime($inv->date)) }}</td>
                                <td>{{ $inv->invoice_no }}</td>
                                <td class="text-right">
                                    {{ number_format($inv->quantity / $product->pcs_per_carton, 2) }}</td>
                                <td class="text-right">{{ number_format($inv->quantity, 2) }}</td>
                                <td class="text-right">
                                    {{ number_format($inv->unit_price / $product->pcs_per_carton, 2) }}</td>
                                <td class="text-right">{{ number_format($inv->total_price, 2) }}</td>
                            </tr>
                        @endforeach
                        <tr style="background:#f3f4f6; font-weight: bold;">
                            <td colspan="3" class="text-right">Total Sales to this Customer:</td>
                            <td class="text-right">{{ number_format($custData['total_qty'], 2) }} Pcs</td>
                            <td></td>
                            <td class="text-right">{{ number_format($custData['total_amount'], 2) }}</td>
                        </tr>
                    </tbody>
                </table>

                @if (isset($salesReturnsByCustomer[$custId]))
                    <table style="margin-top:5px; margin-bottom: 5px;">
                        <thead>
                            <tr style="color: #b45309;">
                                <th style="width: 15%;">Return Date</th>
                                <th style="width: 20%;">Return Invoice</th>
                                <th style="width: 15%;" class="text-right">Ctn</th>
                                <th style="width: 15%;" class="text-right">Pcs</th>
                                <th style="width: 15%;" class="text-right">Price/Pcs</th>
                                <th style="width: 20%;" class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach ($salesReturnsByCustomer[$custId]['returns'] as $ret)
                                <tr>
                                    <td>{{ date('d-m-Y', strtotime($ret->date)) }}</td>
                                    <td>{{ $ret->return_invoice_no }}</td>
                                    <td class="text-right">
                                        {{ number_format($ret->quantity / $product->pcs_per_carton, 2) }}</td>
                                    <td class="text-right">{{ number_format($ret->quantity, 2) }}</td>
                                    <td class="text-right">{{ number_format($ret->unit_price, 2) }}</td>
                                    <td class="text-right">{{ number_format($ret->total_price, 2) }}</td>
                                </tr>
                            @endforeach
                            <tr style="background:#f3f4f6; font-weight: bold;">
                                <td colspan="3" class="text-right">Total Returns from this Customer:</td>
                                <td class="text-right">
                                    {{ number_format($salesReturnsByCustomer[$custId]['total_qty'], 2) }} Pcs</td>
                                <td></td>
                                <td class="text-right">
                                    {{ number_format($salesReturnsByCustomer[$custId]['total_amount'], 2) }}</td>
                            </tr>
                        </tbody>
                    </table>
                @endif
            </div>
        @endforeach

        @if (empty($salesByCustomer))
            <div style="text-align:center; margin-top:20px; border: 1px dashed #cbd5e1; padding: 15px;">
                <p style="margin:0; font-style: italic; color: #64748b;">No sales records found for this product.</p>
            </div>
        @endif

        <div class="summary-section clearfix">
            <table class="summary-table">
                <tr>
                    <td style="width: 60%;">Total Purchase (Gross)</td>
                    <td class="text-right" style="width: 40%;">
                        {{ number_format($totals['totalPurchaseQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['totalPurchaseAmount'] ?? 0, 2) }}</td>
                </tr>
                <tr>
                    <td>Total Purchase Return</td>
                    <td class="text-right">- {{ number_format($totals['totalPurchaseReturnQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['totalPurchaseReturnAmount'] ?? 0, 2) }}</td>
                </tr>
                <tr style="background-color: #f9fafb;">
                    <td><strong>Net Purchase (After Returns)</strong></td>
                    <td class="text-right" style="">
                        {{ number_format($totals['netPurchasedQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['netPurchasedAmount'] ?? 0, 2) }}</td>
                </tr>
                <tr>
                    <td>Total Sale (Gross)</td>
                    <td class="text-right">{{ number_format($totals['totalSaleQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['totalSaleAmount'] ?? 0, 2) }}</td>
                </tr>
                <tr>
                    <td>Total Sale Return</td>
                    <td class="text-right">- {{ number_format($totals['totalSaleReturnQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['totalSaleReturnAmount'] ?? 0, 2) }}</td>
                </tr>
                <tr style="background-color: #f9fafb;">
                    <td><strong>Net Sale (Revenue)</strong></td>
                    <td class="text-right" style="">
                        {{ number_format($totals['netSoldQty'] ?? 0, 2) }} Pcs |
                        {{ number_format($totals['netRevenue'] ?? 0, 2) }}</td>
                </tr>
                <tr>
                    <td>Average Purchase Cost / Unit</td>
                    <td class="text-right">{{ number_format($totals['avgCost'] ?? 0, 2) }} TK</td>
                </tr>
                <tr>
                    <td>COGS (Cost of Goods Sold)</td>
                    <td class="text-right">{{ number_format($totals['cogs'] ?? 0, 2) }} TK</td>
                </tr>
                <tr style="font-weight: bold; background-color: #e5e7eb;">
                    <td>Gross Profit / Loss</td>
                    <td class="text-right {{ ($totals['profit'] ?? 0) >= 0 ? 'profit' : 'loss' }}">
                        {{ number_format($totals['profit'] ?? 0, 2) }} TK
                    </td>
                </tr>
                <tr style="">
                    <td style="font-size: 10px; color: #991b1b;">Pending Return to Supplier</td>
                    <td class="text-right" style="font-size: 10px; color: #991b1b;">
                        {{ number_format($totals['pendingReturnQty'] ?? 0, 2) }} Pcs | Value:
                        {{ number_format($totals['pendingReturnValue'] ?? 0, 2) }}</td>
                </tr>
            </table>

        </div>
    </div>
</body>

</html>
