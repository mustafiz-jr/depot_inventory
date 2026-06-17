<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Customer Profit Report</title>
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
        <div class="report-title">Customer Wise Profit Report</div>
    </div>

    <div class="info">
        <div>
            <strong>Customer:</strong> {{ $customer->organization_name }} ({{ $customer->phone }})<br>
        </div>
        <div>
            <strong>Period:</strong> {{ date('d-m-Y', strtotime($startDate)) }} →
            {{ date('d-m-Y', strtotime($endDate)) }}<br>
            <strong>Generated:</strong> {{ now()->format('d-m-Y h:i A') }}<br>
            <strong>By:</strong> {{ auth()->user()?->name ?? 'System' }}
        </div>
    </div>

    @if (count($salesProfit) > 0)
        <table>
            <thead>
                <tr>
                    <th width="5%">SL</th>
                    <th width="12%">Date</th>
                    <th width="20%">Invoice No.</th>
                    <th width="15%" class="text-center">Sale Amount</th>
                    <th width="15%" class="text-center">Buying Cost</th>
                    <th width="15%" class="text-center">Profit</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($salesProfit as $i => $inv)
                    <tr>
                        <td class="text-center">{{ $i + 1 }}</td>
                        <td class="text-center">{{ date('d-m-Y', strtotime($inv->date)) }}</td>
                        <td>{{ $inv->invoice_no }}</td>
                        <td class="text-right">{{ number_format($inv->total_sale_amount, 2) }}</td>
                        <td class="text-right">{{ number_format($inv->total_cost, 2) }}</td>
                        <td class="text-right">{{ number_format($inv->profit, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="summary">
            <div><strong>Total Sale Amount:</strong> {{ number_format($totalSaleAmount, 2) }}</div>
            <div><strong>Total Cost:</strong> {{ number_format($totalCost, 2) }} </div>
            <div><strong>Total Profit:</strong> {{ number_format($totalProfit, 2) }} </div>
        </div>
    @else
        <p style="text-align:center; margin-top:50px;">No sales found for this customer in the selected period.</p>
    @endif
</body>

</html>
