<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Supplier wise Customer Performance Report</title>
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
            '#3730a3',
            '#5b21b6',
            '#6d28d9',
            '#7e22ce',
            '#86198f',
            '#9d174d',
            '#9f1239',
            '#dc2626',
            '#991b1b',
            '#7f1d1d',
            '#7c2d12',
            '#9a3412',
            '#ea580c',
            '#854d0e',
            '#a16207',
            '#ca8a04',
            '#422006',
            '#365314',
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
            font-size: 20px;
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
