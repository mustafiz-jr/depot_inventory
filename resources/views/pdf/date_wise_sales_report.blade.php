<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Date Wise Sales Report</title>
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
        <div class="company-name">{{ $depot->name ?? 'ERP SYSTEM' }}</div>
        <div class="report-title">Date Wise Sales Report</div>
    </div>

    <div class="info">
        <div>
            <strong>Period:</strong> {{ date('d-m-Y', strtotime($startDate)) }} →
            {{ date('d-m-Y', strtotime($endDate)) }}
        </div>
        <div>
            <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}<br>
            <strong>By:</strong> {{ auth()->user()?->name ?? 'System' }}
        </div>
    </div>

    @if (count($salesData) > 0)
        <table>
            <thead>
                <tr>
                    <th width="5%">SL</th>
                    <th width="20%">Product Name</th>
                    <th width="15%">Code</th>
                    <th width="15%" class="text-right">Total Qty</th>
                    <th width="20%" class="text-right">Total Amount (TK)</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($salesData as $i => $item)
                    <tr>
                        <td class="text-center">{{ $i + 1 }}</td>
                        <td>{{ $item->product_name }}</td>
                        <td>{{ $item->product_code }}</td>
                        <td class="text-right">{{ number_format($item->total_quantity, 2) }}
                            {{ $item->small_unit_name ?? 'Pcs' }}</td>
                        <td class="text-right">{{ number_format($item->total_amount, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="summary">
            <div><strong>Total Quantity Sold:</strong> {{ number_format($totalQuantity, 2) }}</div>
            <div><strong>Total Sales Value:</strong> {{ number_format($totalAmount, 2) }} TK</div>
        </div>
    @else
        <p style="text-align:center; margin-top:50px;">No sales found for the selected period.</p>
    @endif
</body>

</html>
