<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Monthly Employee Attendance Report - {{ $monthLabel }}</title>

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
            size: A4 landscape;
            margin: 115px 25px 95px 25px;
        }

        body {
            font-family: "Inter", sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.3;
            font-size: 13px;
        }

        .watermark {
            position: fixed;
            top: 40%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-30deg);
            opacity: 0.08;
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
            top: -92px;
            left: 0;
            right: 0;
            height: 82px;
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
            margin-top: 2px;
            letter-spacing: 0.5px;
        }

        .footer-fixed {
            position: fixed;
            bottom: -78px;
            left: 0;
            right: 0;
            height: 70px;
        }

        .signature-container {
            width: 100%;
            margin-top: 25px;
        }

        .signature-box {
            width: 200px;
            float: right;
            text-align: center;
            border-top: 1px solid #000;
            padding-top: 4px;
            font-weight: bold;
            font-size: 12px;
        }

        .legend-box {
            float: left;
            font-size: 10px;
            color: #374151;
            padding-top: 6px;
        }

        .info-section {
            width: 100%;
            margin-bottom: 12px;
            font-size: 15px !important;
        }

        .info-label {
            font-weight: bold;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
            font-size: 9px;
            table-layout: fixed;
        }

        table.data-table th,
        table.data-table td {
            border: 0.5px solid #6b7280;
            padding: 4px 1px;
            text-align: center;
            word-wrap: break-word;
        }

        table.data-table th {
            background-color: #f3f4f6;
            font-weight: bold;
        }

        table.data-table th.friday-col {
            background-color: #dcfce7;
            color: #166534;
        }

        table.data-table td.friday-cell {
            background-color: #f0fdf4;
        }

        table.data-table thead {
            display: table-header-group !important;
        }

        table.data-table tr {
            page-break-inside: avoid !important;
        }

        .text-left {
            text-align: left !important;
            padding-left: 4px !important;
        }

        .status-P {
            color: #15803d;
            font-weight: bold;
        }

        .status-A {
            color: #b91c1c;
            font-weight: bold;
        }

        .status-H {
            color: #b45309;
            font-weight: bold;
        }

        .status-L {
            color: #1d4ed8;
            font-weight: bold;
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
            <h1 class="company-name primary-color">{{ $depot->name ?? 'All Depots' }}</h1>
            <div class="report-title">Monthly Employee Attendance Report — {{ $monthLabel }}</div>
        </div>
    </div>

    <div class="footer-fixed">
        <div class="signature-container clearfix">
            <div class="legend-box">
                <strong>Legend:</strong>
                <span class="status-P">P</span> = Present &nbsp;|&nbsp;
                <span class="status-A">A</span> = Absent &nbsp;|&nbsp;
                <span class="status-H">H</span> = Half Duty &nbsp;|&nbsp;
                <span class="status-L">L</span> = Leave &nbsp;|&nbsp;
                <span style="color: #166534; font-weight: bold;">Green Column</span> = Friday
            </div>
            <div class="signature-box">Authorized Signature</div>
        </div>
    </div>

    <div class="content-area">
        <table class="info-section" style="width:100%; border:none;">
            <tr>
                <td style="border:none; text-align:left; padding:0; width: 55%; vertical-align: top; line-height: 1.5;">
                    <span class="info-label">Depot:</span> {{ $depot->name ?? 'All Depots' }}<br>
                    <span class="info-label">Address:</span> {{ $depot->address ?? 'N/A' }}
                </td>
                <td style="border:none; text-align:right; padding:0; width: 45%; vertical-align: top; line-height: 1.5;">
                    <strong>Month:</strong> {{ $monthLabel }}<br>
                    <strong>Printed At:</strong> {{ now()->format('d-M-Y h:i A') }}<br>
                    <strong>Generated By:</strong> {{ auth()->user()?->name ?? 'System' }}
                </td>
            </tr>
        </table>

        @if ($employees->count() > 0)
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width: 3%;">SL</th>
                        <th style="width: 12%;" class="text-left">Employee Name</th>
                        <th style="width: 9%;" class="text-left">Designation</th>
                        @for ($d = 1; $d <= 31; $d++)
                            <th style="width: 2.45%;" class="{{ isset($fridayDays[$d]) ? 'friday-col' : '' }}">
                                {{ $d }}
                            </th>
                        @endfor
                    </tr>
                </thead>
                <tbody>
                    @foreach ($employees as $i => $employee)
                        <tr>
                            <td>{{ $i + 1 }}</td>
                            <td class="text-left">{{ $employee->name }}</td>
                            <td class="text-left">{{ $employee->designation }}</td>
                            @for ($d = 1; $d <= 31; $d++)
                                @php
                                    $code = $d <= $daysInMonth ? ($attendanceMap[$employee->id][$d] ?? '') : '';
                                    $isFri = isset($fridayDays[$d]);
                                @endphp
                                <td class="{{ $isFri ? 'friday-cell' : '' }} {{ $code ? 'status-' . $code : '' }}">
                                    {{ $code }}
                                </td>
                            @endfor
                        </tr>
                    @endforeach
                </tbody>
            </table>
        @else
            <div
                style="text-align:center; margin-top:40px; border: 1px dashed #cbd5e1; padding: 20px; border-radius: 4px;">
                <p style="margin:0; font-style: italic; color: #64748b; font-size: 12px;">
                    No active employees found for the selected depot.
                </p>
            </div>
        @endif
    </div>
</body>

</html>
