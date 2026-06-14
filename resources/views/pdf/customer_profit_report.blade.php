<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Customer Profit Report</title>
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
