<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Supplier wise Customer Performance Report</title>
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
            font-family: 'DejaVu Sans', sans-serif;
            font-size: 11px;
            line-height: 1.4;
            color: #333;
        }

        .header {
            text-align: center;
            border-bottom: 2px solid {{ $selectedColor }};
            padding-bottom: 8px;
            margin-bottom: 20px;
        }

        .company-name {
            font-size: 24px;
            font-weight: bold;
            color: {{ $selectedColor }};
            margin: 0;
        }

        .report-title {
            font-size: 14px;
            font-weight: bold;
            margin-top: 5px;
        }

        .info {
            font-size: 10px;
            display: flex;
            justify-content: space-between;
            margin-bottom: 15px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 20px;
        }

        th,
        td {
            border: 1px solid #aaa;
            padding: 6px 5px;
            text-align: left;
        }

        th {
            background-color: #f2f2f2;
            font-weight: bold;
        }

        .text-right {
            text-align: right;
        }

        .text-center {
            text-align: center;
        }

        .section-title {
            font-size: 12px;
            font-weight: bold;
            background-color: #e9ecef;
            padding: 5px 10px;
            margin-top: 15px;
            margin-bottom: 5px;
            border-left: 4px solid {{ $selectedColor }};
        }

        .summary {
            margin-top: 20px;
            padding-top: 10px;
            border-top: 1px solid #ccc;
            text-align: right;
        }
    </style>
</head>

<body>
    <div class="header">
        <div class="company-name">{{ $depot->name ?? 'WAREHOUSE' }}</div>
        <div class="report-title">Supplier Wise Customer Performance Report</div>
    </div>

    <div class="info">
        <div>
            <strong>Supplier:</strong> {{ $supplier->company_name }} ({{ $supplier->phone }})<br>
            <strong>Customer:</strong> {{ $customer->organization_name }} ({{ $customer->phone }})
        </div>
        <div>
            <strong>Period:</strong> {{ date('d-m-Y', strtotime($startDate)) }} →
            {{ date('d-m-Y', strtotime($endDate)) }}<br>
            <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}<br>
            <strong>By:</strong> {{ auth()->user()?->name ?? 'System' }}
        </div>
    </div>

    @php
        $salesRows = $rows->where('type', 'Sale');
        $returnRows = $rows->where('type', 'Return');
    @endphp

    {{-- SALES TABLE --}}
    <div class="section-title">Sales Transactions</div>
    @if (count($salesRows) > 0)
        <table>
            <thead>
                <tr>
                    <th width="5%">SL</th>
                    <th width="10%">Date</th>
                    <th width="15%">Invoice No.</th>
                    <th width="25%">Product Name</th>
                    <th width="10%" class="text-right">Qty (Pcs)</th>
                    <th width="12%" class="text-right">Unit Price (TK)</th>
                    <th width="13%" class="text-right">Total (TK)</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($salesRows as $i => $row)
                    <tr>
                        <td class="text-center">{{ $i + 1 }}</td>
                        <td class="text-center">{{ date('d-m-Y', strtotime($row->date)) }}</td>
                        <td>{{ $row->invoice_no }}</td>
                        <td>{{ $row->product_name }}</td>
                        <td class="text-right">{{ number_format(abs($row->quantity), 2) }}</td>
                        <td class="text-right">{{ number_format($row->unit_price, 2) }}</td>
                        <td class="text-right">{{ number_format($row->total_price, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p style="margin-left: 10px;">No sales found for this period.</p>
    @endif

    {{-- RETURNS TABLE --}}
    <div class="section-title">Sales Return Transactions</div>
    @if (count($returnRows) > 0)
        <table>
            <thead>
                <tr>
                    <th width="5%">SL</th>
                    <th width="10%">Date</th>
                    <th width="15%">Return Invoice No.</th>
                    <th width="25%">Product Name</th>
                    <th width="10%" class="text-right">Qty (Pcs)</th>
                    <th width="12%" class="text-right">Unit Price (TK)</th>
                    <th width="13%" class="text-right">Total (TK)</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($returnRows as $i => $row)
                    <tr>
                        <td class="text-center">{{ $i + 1 }}</td>
                        <td class="text-center">{{ date('d-m-Y', strtotime($row->date)) }}</td>
                        <td>{{ $row->invoice_no }}</td>
                        <td>{{ $row->product_name }}</td>
                        <td class="text-right">{{ number_format(abs($row->quantity), 2) }}</td>
                        <td class="text-right">{{ number_format($row->unit_price, 2) }}</td>
                        <td class="text-right">{{ number_format($row->total_price, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p style="margin-left: 10px;">No returns found for this period.</p>
    @endif

    {{-- SUMMARY SECTION --}}
    <div class="summary">
        <div><strong>Total Sale Qty:</strong> {{ number_format($totalSaleQty, 2) }} Pcs |
            <strong>Value:</strong> {{ number_format($totalSaleValue, 2) }} TK
        </div>
        <div><strong>Total Return Qty:</strong> {{ number_format($totalReturnQty, 2) }} Pcs |
            <strong>Value:</strong> {{ number_format($totalReturnValue, 2) }} TK
        </div>
        <div><strong>Net Sale Qty:</strong> {{ number_format($netQty, 2) }} Pcs |
            <strong>Net Value:</strong> {{ number_format($netValue, 2) }} TK
        </div>
    </div>

</body>

</html>
