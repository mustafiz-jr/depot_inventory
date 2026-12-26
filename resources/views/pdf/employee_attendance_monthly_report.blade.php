@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? (auth()->user()?->depot_id ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    $hex = ltrim($selectedColor, '#');
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.12 + 255 * 0.88);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.12 + 255 * 0.88);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.12 + 255 * 0.88);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $displayMonth = $isBn && !empty($month)
        ? \App\Support\PdfGenerator::formatMonthYear($month, true)
        : $monthLabel;

    $fridaySet = [];
    foreach ($fridayDays ?? [] as $k => $v) {
        if ($v === true) {
            $fridaySet[(int) $k] = true;
        } elseif (is_numeric($v) && (int) $v >= 1 && (int) $v <= 31) {
            $fridaySet[(int) $v] = true;
        }
    }

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Monthly Employee Attendance Report', 'মাসিক কর্মচারী হাজিরা রিপোর্ট') }} - {{ $displayMonth }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 28mm;
            margin-bottom: 24mm;
            margin-left: 9mm;
            margin-right: 9mm;
            margin-header: 6mm;
            margin-footer: 6mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 9pt;
            line-height: 1.35;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .muted { color: #64748b; }
        .text-left { text-align: left; padding-left: 4px; }

        .hdr-table { width: 100%; }
        .company-name {
            font-size: 17pt;
            font-weight: bold;
            color: {{ $selectedColor }};
            line-height: 1.15;
            text-align: center;
            margin: 0;
        }
        .report-title {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 12.5pt;
                font-weight: bold;
                letter-spacing: 0.2px;
            @else
                font-style: italic;
                font-size: 13pt;
                font-weight: bold;
                letter-spacing: 0.2px;
            @endif
            color: #334155;
            text-align: center;
            margin-top: 2px;
        }
        .hdr-rule-main {
            border-bottom: 2px solid {{ $selectedColor }};
            height: 5px;
            font-size: 1pt;
            line-height: 1pt;
        }

        .info-table { width: 100%; margin-bottom: 10px; font-size: 8.6pt; }
        .info-table td { border: none; padding: 2px 0; vertical-align: top; color: #334155; }

        table.data-table { width: 100%; border-collapse: collapse; font-size: 7.2pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 4px 1px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 3.8px 1px;
            text-align: center;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        table.data-table th.friday-col { background-color: #dcfce7; color: #166534; }
        table.data-table td.friday-cell { background-color: #f0fdf4; }

        .status-P { color: #15803d; font-weight: bold; }
        .status-A { color: #b91c1c; font-weight: bold; }
        .status-H { color: #b45309; font-weight: bold; }
        .status-L { color: #1d4ed8; font-weight: bold; }

        .sig-table { width: 100%; }
        .sig-line {
            border-top: 0.9px solid #475569;
            padding-top: 4px;
            font-weight: bold;
            font-size: 8.4pt;
            color: #1e293b;
            text-align: center;
        }
        table.data-table thead th.text-left, table.data-table tbody td.text-left,
        table th.text-left, table td.text-left, .text-left { text-align: left; padding-left: 4px; }
        table.data-table thead th.text-right, table.data-table tbody td.text-right,
        table th.text-right, table td.text-right, .text-right { text-align: right; }
        table.data-table thead th.text-center, table.data-table tbody td.text-center,
        table th.text-center, table td.text-center, .text-center { text-align: center; }
    </style>
</head>
<body>
    <htmlpageheader name="pageHeader">
        <table class="hdr-table">
            <tr>
                <td style="width:12%; border:none;">&nbsp;</td>
                <td style="width:76%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? $t('All Depots', 'সকল ডিপো') }}</div>
                    <div class="report-title">{{ $t('Monthly Employee Attendance Report', 'মাসিক কর্মচারী হাজিরা রিপোর্ট') }} — {{ $displayMonth }}</div>
                </td>
                <td style="width:12%; vertical-align:middle; text-align:right; border:none;">
                    @if(!empty($logoDataUri))
                        <img src="{{ $logoDataUri }}" alt="Torvexpos" style="width:44px; height:44px;" />
                    @endif
                </td>
            </tr>
        </table>
        <div class="hdr-rule-main">&nbsp;</div>
    </htmlpageheader>

    <htmlpagefooter name="pageFooter">
        <table class="sig-table">
            <tr>
                <td style="width:75%; border:none; font-size:7.6pt; color:#475569; vertical-align:bottom;">
                    <strong>{{ $t('Legend:', 'সংকেত:') }}</strong>
                    <span class="status-P">P</span> = {{ $t('Present', 'উপস্থিত') }} &nbsp;|&nbsp;
                    <span class="status-A">A</span> = {{ $t('Absent', 'অনুপস্থিত') }} &nbsp;|&nbsp;
                    <span class="status-H">H</span> = {{ $t('Half Duty', 'অর্ধ দিবস') }} &nbsp;|&nbsp;
                    <span class="status-L">L</span> = {{ $t('Leave', 'ছুটি') }} &nbsp;|&nbsp;
                    <span style="color:#166534; font-weight:bold;">{{ $t('Green Column', 'সবুজ কলাম') }}</span> = {{ $t('Friday', 'শুক্রবার') }}
                    &nbsp;&nbsp;&bull;&nbsp;&nbsp; {{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}
                </td>
                <td style="width:25%; border:none; vertical-align:bottom;">
                    <div class="sig-line">{{ $t('Authorized Signature', 'অনুমোদিত স্বাক্ষর') }}</div>
                </td>
            </tr>
        </table>
    </htmlpagefooter>

    <table class="info-table">
        <tr>
            <td style="width:55%; text-align:left;">
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $depot->name ?? $t('All Depots', 'সকল ডিপো') }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $depot->address ?? $t('N/A', 'প্রযোজ্য নয়') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Month:', 'মাস:') }}</strong> {{ $displayMonth }}<br>
                <strong>{{ $t('Printed At:', 'প্রিন্টের সময়:') }}</strong> {{ $d(now(), 'd-M-Y h:i A') }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    @if ($employees->count() > 0)
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width:3%;">{{ $t('SL', 'ক্র') }}</th>
                    <th style="width:12%;" class="text-left">{{ $t('Employee Name', 'কর্মচারীর নাম') }}</th>
                    <th style="width:9%;" class="text-left">{{ $t('Designation', 'পদবি') }}</th>
                    @for ($day = 1; $day <= 31; $day++)
                        <th style="width:2.45%;" class="{{ isset($fridaySet[$day]) ? 'friday-col' : '' }}">
                            {{ $bnNum($day) }}
                        </th>
                    @endfor
                </tr>
            </thead>
            <tbody>
                @foreach ($employees as $i => $employee)
                    <tr class="{{ $i % 2 === 1 ? 'row-alt' : '' }}">
                        <td class="text-center muted">{{ $bnNum($i + 1) }}</td>
                        <td class="text-left">{{ $employee->name }}</td>
                        <td class="text-left">{{ $employee->designation }}</td>
                        @for ($day = 1; $day <= 31; $day++)
                            @php
                                $code = $day <= $daysInMonth ? ($attendanceMap[$employee->id][$day] ?? '') : '';
                                $isFri = isset($fridaySet[$day]);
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
        <div style="text-align:center; margin-top:40px; border:1px dashed #cbd5e1; padding:18px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No active employees found for the selected depot.', 'নির্বাচিত ডিপোর জন্য কোনো অ্যাক্টিভ কর্মচারী পাওয়া যায়নি।') }}
            </span>
        </div>
    @endif
</body>
</html>
