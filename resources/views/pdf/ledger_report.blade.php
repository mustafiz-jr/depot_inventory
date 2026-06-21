<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>{{ ucfirst($type) }} Ledger Statement</title>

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

        .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            opacity: 0.05;
            font-size: 50px;
            color: #000;
            width: 100%;
            text-align: center;
            z-index: -1000;
            font-weight: bold;
            text-transform: uppercase;
        }

        .print-header-space {
            height: 280px;
        }

        .info-label {
            font-size: 13px;
        }

        .print-footer-space {
            height: 80px;
        }

        .content-area {
            padding: 0 30px;
            font-size: 13px !important;

        }

        .primary-color {
            color: {{ $selectedColor }};
        }

        .company-name {
            font-size: 24px;
            font-weight: bold;
            text-align: center;
            margin: 0;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }

        table.data-table th,
        table.data-table td {
            border: 1px solid gray;
            padding: 3px;
            text-align: center;
            font-size: 11px !important;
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
    <div class="watermark">{{ $depot->name ?? 'Company' }}</div>
    <div class="header-fixed">
        <div style="width:90%; margin:0 auto; border-bottom: 2px solid {{ $selectedColor }}; padding-bottom: 10px;">
            <h1 class="company-name primary-color">{{ $depot->name ?? 'Company Name' }}</h1>

            <p style="text-align:center; margin: 2px 0; font-weight: bold;">
                {{ ucwords(strtolower($type)) }} Ledger Statement
            </p>
        </div>
        <div style="width:90%; margin: 10px auto 0 auto;" class="clearfix">
            <div style="float: left; width: 50%;">
                @if ($type == 'customer')
                    <span class="info-label">Customer:</span> {{ $entityInfo['organization_name'] ?? 'N/A' }}<br>
                    <span class="info-label">Owner:</span> {{ $entityInfo['owner_name'] ?? 'N/A' }}<br>
                    <span class="info-label">Phone/Email:</span> {{ $entityInfo['phone'] ?? 'N/A' }} /
                    {{ $entityInfo['email'] ?? 'N/A' }}
                @elseif($type == 'supplier')
                    <span class="info-label">Supplier:</span> {{ $entityInfo['company_name'] ?? 'N/A' }}<br>
                    <span class="info-label">Agent:</span> {{ $entityInfo['agent_name'] ?? 'N/A' }}<br>
                    <span class="info-label">Phone/Email:</span> {{ $entityInfo['phone'] ?? 'N/A' }} /
                    {{ $entityInfo['email'] ?? 'N/A' }}
                @elseif($type == 'employee')
                    <span class="info-label">Employee:</span> {{ $entityInfo['name'] ?? 'N/A' }}<br>
                    <span class="info-label">Designation:</span> {{ $entityInfo['designation'] ?? 'N/A' }}<br>
                    <span class="info-label">Phone/Email:</span> {{ $entityInfo['phone'] ?? 'N/A' }} /
                    {{ $entityInfo['email'] ?? 'N/A' }}
                @elseif($type == 'loan')
                    <span class="info-label">Lender:</span> {{ $entityInfo['lender_name'] ?? 'N/A' }}<br>
                    <span class="info-label">Type:</span>
                    {{ ucfirst(str_replace('_', ' ', $entityInfo['lender_type'] ?? '')) }}<br>
                    <span class="info-label">Principal:</span>
                    {{ number_format($entityInfo['principal_amount'] ?? 0, 2) }}
                    <br><span class="info-label">Note:</span> {{ $entityInfo['note'] ?? 'N/A' }}
                @endif
                @if ($type != 'loan')
                    <span class="info-label">Address:</span> {{ $entityInfo['address'] ?? 'N/A' }}
                @endif
            </div>
            <div style="float: right; width: 50%; text-align: right;">
                <span class="info-label">Period:</span> {{ $startDate }} → {{ $endDate }}<br>
                <span class="info-label">Printed:</span> {{ now()->format('d-M-Y h:i A') }}<br>
                <span class="info-label">Generated By:</span> {{ auth()->user()?->name ?? 'System' }}
            </div>
        </div>
    </div>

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
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th width="5%">SL</th>
                                    <th width="12%">Date</th>
                                    <th width="15%">Reference No.</th>
                                    <th width="30%">Particulars</th>
                                    <th width="12%" class="text-right">{{ $debitLabel }}</th>
                                    <th width="12%" class="text-right">{{ $creditLabel }}</th>
                                    <th width="14%" class="text-right">Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr style="background:#f9fafb;">
                                    <td colspan="5" class="text-right"><strong>Opening Balance</strong></td>
                                    <td colspan="2" class="text-right">
                                        <strong>{{ number_format($opening_balance, 2) }}</strong>
                                    </td>
                                </tr>
                                @foreach ($rows as $index => $row)
                                    <tr>
                                        <td class="text-center">{{ $index + 1 }}</td>
                                        <td class="text-center">
                                            {{ \Carbon\Carbon::parse($row['date'])->format('d-m-Y') }}</td>
                                        <td class="text-center">{{ $row['reference_no'] }}</td>
                                        <td class="text-left">{!! $row['particulars'] !!}</td>
                                        <td class="text-right">{{ number_format($row['debit'], 2) }}</td>
                                        <td class="text-right">{{ number_format($row['credit'], 2) }}</td>
                                        <td class="text-right">
                                            {{ number_format($row['balance'], 2) }}
                                        </td>
                                    </tr>
                                @endforeach
                            </tbody>
                            <tfoot>
                                @if (count($rows) > 0)
                                    @php $lastBalance = end($rows)['balance'] ?? $opening_balance; @endphp
                                    <tr style="background-color: #f3f4f6; font-weight: bold;">
                                        <td colspan="4" class="text-right">TOTAL</td>
                                        <td class="text-right">{{ number_format(collect($rows)->sum('debit'), 2) }}
                                        </td>
                                        <td class="text-right">{{ number_format(collect($rows)->sum('credit'), 2) }}
                                        </td>
                                        <td class="text-right">{{ number_format($lastBalance, 2) }}</td>
                                    </tr>
                                @endif
                            </tfoot>
                        </table>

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
