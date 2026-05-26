<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Bonus Tracking Report</title>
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
            margin: 0;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }

        .header-fixed {
            position: fixed;
            top: 40px;
            left: 0;
            right: 0;
            height: 160px;
            z-index: 1000;
        }


        .main-wrapper {
            width: 100%;
            border-collapse: collapse;
        }

        .print-header-space {
            height: 200px;
        }

        .print-footer-space {
            height: 80px;
        }

        .content-area {
            padding: 0 30px;
        }

        .primary-color {
            color: {{ $selectedColor }};
        }

        .company-name {
            font-size: 22px;
            font-weight: bold;
            text-align: center;
            margin: 0;
            text-transform: uppercase;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }

        table.data-table th {
            background-color: #f3f4f6;
            border: 1px solid #999;
            padding: 6px;
            font-size: 10px;
            font-weight: 700;
        }

        table.data-table td {
            border: 1px solid #ccc;
            padding: 5px;
            font-size: 9.5px;
            text-align: center;
        }

        .text-left {
            text-align: left !important;
        }

        .text-right {
            text-align: right !important;
        }

        .signature-container {
            width: 100%;
            margin-top: 15px;
        }

        .signature-box {
            width: 30%;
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

        .info-label {
            font-weight: bold;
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
    </style>
</head>

<body>
    <!-- Fixed Header -->
    <div class="header-fixed">
        <div style="width:90%; margin:0 auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'WAREHOUSE REPORT' }}</h1>
            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                Bonus Tracking Report
            </p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                <span class="info-label">Product:</span> {{ $product->name }} ({{ $product->code }})<br>
                <span class="info-label">Supplier:</span> {{ $supplier->company_name ?? 'N/A' }}<br>
                <span class="info-label">Contact:</span> {{ $supplier->phone ?? 'N/A' }}
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Period:</span>
                {{ $start_date ? date('d-m-Y', strtotime($start_date)) : 'All' }}
                to
                {{ $end_date ? date('d-m-Y', strtotime($end_date)) : 'All' }}<br>
                <span class="info-label">Generated On:</span> {{ now()->format('d-m-Y h:i A') }}<br>
                <span class="info-label">Generated By:</span> {{ auth()->user()->depot->owner_name ?? 'System' }}
            </div>
        </div>
    </div>



    <!-- Main Content Table -->
    <table class="main-wrapper">
        <thead>
            <tr>
                <td>
                    <div class="print-header-space"></div>
                </td>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>
                    <div class="content-area">
                        @if ($bonuses->isEmpty())
                            <p style="text-align:center; margin-top:50px;">No bonus records found for the selected
                                criteria.</p>
                        @else
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th width="30">SL</th>
                                        <th>Date</th>
                                        <th>Type</th>
                                        <th>Invoice No.</th>
                                        <th>Supplier / Customer</th>
                                        <th>Qty (Ctn)</th>
                                        <th>Qty (Pcs)</th>
                                        <th>Unit Price</th>
                                        <th>Total Value</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach ($bonuses as $item)
                                        <tr>
                                            <td>{{ $item->sl }}</td>
                                            <td>{{ date('d-m-Y', strtotime($item->date)) }}</td>
                                            <td>{{ $item->type }}</td>
                                            <td>{{ $item->invoice_no }}</td>
                                            <td>{{ $item->supplier_customer }}</td>
                                            <td>{{ number_format($item->free_pcs / $product->pcs_per_carton, 2) }}</td>
                                            <td>{{ number_format($item->free_pcs, 2) }}</td>
                                            @php
                                                $displayUnitPrice =
                                                    $item->type == 'Sales Bonus'
                                                        ? $item->unit_price / ($product->pcs_per_carton ?: 1)
                                                        : $item->unit_price;
                                            @endphp
                                            <td>{{ number_format($displayUnitPrice, 2) }}</td>
                                            <td>{{ number_format($item->total_value, 2) }}</td>
                                        </tr>
                                    @endforeach
                                </tbody>
                                <tfoot>
                                    <tr style="background-color: #f3f4f6; font-weight: bold;">
                                        <td colspan="5" class="text-right">Grand Total</td>
                                        <td>{{ number_format($totals['grand_qty'] / $product->pcs_per_carton, 2) }}
                                        </td>
                                        <td>{{ number_format($totals['grand_qty'], 2) }}</td>
                                        <td></td>
                                        <td>{{ number_format($totals['grand_value'], 2) }}</td>
                                    </tr>
                                </tfoot>
                            </table>

                            <!-- Summary Box -->
                            <div class="summary-box">
                                <div class="summary-line">
                                    <strong>Purchase Bonuses:</strong>
                                    Quantity: {{ number_format($totals['purchase_qty'], 2) }} Pcs |
                                    Value: {{ number_format($totals['purchase_value'], 2) }}
                                </div>
                                <div class="summary-line">
                                    <strong>Sales Bonuses (given to customers):</strong>
                                    Quantity: {{ number_format($totals['sales_qty'], 2) }} Pcs |
                                    Value: {{ number_format($totals['sales_value'], 2) }}
                                </div>
                                <div class="summary-line"
                                    style="margin-top:5px; border-top:1px dashed #aaa; padding-top:4px;">
                                    <strong>Overall Total Bonus Value:</strong>
                                    {{ number_format($totals['grand_value'], 2) }}
                                </div>
                            </div>
                        @endif
                    </div>
                </td>
            </tr>
        </tbody>
        <tfoot>
            <tr>
                <td>
                    <div class="print-footer-space"></div>
                </td>
            </tr>
        </tfoot>
    </table>
</body>

</html>
