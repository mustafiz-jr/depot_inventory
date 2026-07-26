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
            margin-bottom: 20px;
        }

        .info-label {
            font-weight: bold;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
<<<<<<< HEAD
            font-size: 13px;
=======
            font-size: 12px;
>>>>>>> f8d8a9586253f6ca621a5a3f956c8f774d5ca4cc
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid #6b7280;
            padding: 6px 4px;
            text-align: center;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        table.data-table thead {
            display: table-header-group !important;
        }

        table.data-table tr {
            page-break-inside: avoid !important;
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

        .summary-section {
            width: 100%;
            margin-top: 25px;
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
            width: 45%;
            float: right;
            border-collapse: collapse;
            font-size: 12px;
        }

        .summary-table td {
            border: 0.5px solid #6b7280;
            padding: 6px 8px;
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
            <div class="report-title">{{ ucwords(strtolower($type)) }} Ledger Statement</div>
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
                <td style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top; line-height: 1.6;">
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
                        @if (!empty($entityInfo['note']))
                            <br><span class="info-label">Note:</span> {{ $entityInfo['note'] }}
                        @endif
                    @endif
                    @if ($type != 'loan')
                        <br><span class="info-label">Address:</span> {{ $entityInfo['address'] ?? 'N/A' }}
                    @endif
                </td>
                <td
                    style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.6;">
                    <strong>Period:</strong> {{ $startDate }} → {{ $endDate }}<br>
                    <strong>Printed At:</strong> {{ now()->format('d-M-Y h:i A') }}<br>
                    <strong>Generated By:</strong> {{ auth()->user()?->name ?? 'System' }}
                </td>
            </tr>
        </table>

        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 5%;">SL</th>
                    <th style="width: 12%;">Date</th>
                    <th style="width: 15%;">Reference No.</th>
                    <th style="width: 30%;">Particulars</th>
                    <th style="width: 12%;" class="text-right">{{ $debitLabel }}</th>
                    <th style="width: 12%;" class="text-right">{{ $creditLabel }}</th>
                    <th style="width: 14%;" class="text-right">Balance</th>
                </tr>
            </thead>
            <tbody>
                <tr style="background-color: #f9fafb; font-weight: bold;">
                    <td colspan="5" class="text-right">Opening Balance:</td>
                    <td colspan="2" class="text-right">{{ number_format($opening_balance, 2) }}</td>
                </tr>

                @forelse($rows as $index => $row)
                    <tr>
                        <td class="text-center">{{ $index + 1 }}</td>
                        <td class="text-center">{{ \Carbon\Carbon::parse($row['date'])->format('d-m-Y') }}</td>
                        <td class="text-center">{{ $row['reference_no'] }}</td>
                        <td class="text-left">{!! $row['particulars'] !!}</td>
                        <td class="text-right">{{ number_format($row['debit'], 2) }}</td>
                        <td class="text-right">{{ number_format($row['credit'], 2) }}</td>
                        <td class="text-right">{{ number_format($row['balance'], 2) }}</td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="7" class="text-center" style="font-style: italic; color: #64748b;">No
                            transaction history found for this period.</td>
                    </tr>
                @endforelse

                @if (count($rows) > 0)
                    @php $lastBalance = end($rows)['balance'] ?? $opening_balance; @endphp
                    <tr style="background-color: #f9fafb; font-weight: bold;">
                        <td colspan="4" class="text-right">Total:</td>
                        <td class="text-right">{{ number_format(collect($rows)->sum('debit'), 2) }}</td>
                        <td class="text-right">{{ number_format(collect($rows)->sum('credit'), 2) }}</td>
                        <td class="text-right">{{ number_format($lastBalance, 2) }}</td>
                    </tr>
                @endif
            </tbody>
        </table>

        @if (count($rows) > 0)
            @php $finalStandingBalance = end($rows)['balance'] ?? $opening_balance; @endphp
            <div class="summary-section clearfix">
                <table class="summary-table">
                    <tr>
                        <td class="text-left" style="width: 55%;">Total Accumulated {{ $debitLabel }}</td>
                        <td class="text-right" style="width: 45%; font-weight: 500;">
                            {{ number_format(collect($rows)->sum('debit'), 2) }} TK</td>
                    </tr>
                    <tr>
                        <td class="text-left">Total Accumulated {{ $creditLabel }}</td>
                        <td class="text-right" style="width: 45%; font-weight: 500;">
                            {{ number_format(collect($rows)->sum('credit'), 2) }} TK</td>
                    </tr>
                    <tr style="font-weight: bold;">
                        <td class="text-left">Closing Standing Balance</td>
                        <td class="text-right">
                            {{ number_format($finalStandingBalance, 2) }} TK
                        </td>
                    </tr>
                </table>
            </div>
        @endif
    </div>
</body>

</html>
