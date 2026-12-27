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

    $typeLabel = $isBn ? $tv($type) : ucwords($tv($type));

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $typeLabel }} {{ $t('Due Report', 'বাকি রিপোর্ট') }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 30mm;
            margin-bottom: 27mm;
            margin-left: 14mm;
            margin-right: 14mm;
            margin-header: 9mm;
            margin-footer: 8mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 12px;
            line-height: 1.4;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .muted { color: #64748b; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        .hdr-table { width: 100%; }
        .company-name {
            font-size: 24px;
            font-weight: bold;
            color: {{ $selectedColor }};
            line-height: 1.15;
            text-align: center;
            margin: 0;
        }
        .report-title {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 16px;
                font-weight: bold;
                letter-spacing: 0.2px;
            @else
                font-style: italic;
                font-size: 16px;
                font-weight: bold;
                letter-spacing: 0.2px;
            @endif
            color: #334155;
            text-align: center;
            margin-top: 2px;
        }
        .hdr-rule-main {
            border-bottom: 2px solid {{ $selectedColor }};
            height: 6px;
            font-size: 1pt;
            line-height: 1pt;
        }

        .info-table { width: 100%; margin-bottom: 12px; font-size: 14px; }
        .info-table td { border: none; padding: 2px 0; vertical-align: top; line-height: 1.5; color: #334155; }

        table.data-table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 8.8pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 6px 5px;
            border-top: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
            vertical-align: middle;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 5.5px 5px;
            text-align: center;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-subtotal td {
            background-color: #f1f5f9;
            font-weight: bold;
            border-top: 0.5px solid #94a3b8;
            border-bottom: 0.6px solid #cbd5e1;
            color: #0f172a;
        }

        .summary-table { width: 48%; margin-left: auto; border: 0.6px solid #cbd5e1; font-size: 8.9pt; margin-top: 14px; }
        .summary-table td { border-bottom: 0.5px solid #e2e8f0; padding: 5px 8px; color: #334155; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            font-size: 9.4pt;
            color: {{ $selectedColor }};
            padding: 6px 8px;
        }

        .sig-table { width: 100%; }
        .sig-line {
            border-top: 0.9px solid #475569;
            padding-top: 4px;
            font-weight: bold;
            font-size: 12px;
            color: #1e293b;
            text-align: center;
        }
        table.data-table thead th.text-left, table.data-table tbody td.text-left,
        table th.text-left, table td.text-left, .text-left { text-align: left; }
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
                <td style="width:15%; border:none;">&nbsp;</td>
                <td style="width:70%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                    <div class="report-title">{{ $typeLabel }} {{ $t('Due Report', 'বাকি রিপোর্ট') }}</div>
                </td>
                <td style="width:15%; vertical-align:middle; text-align:right; border:none;">
                    @if(!empty($logoDataUri))
                        <img src="{{ $logoDataUri }}" alt="Torvexpos" style="width:65px; height:65px;" />
                    @endif
                </td>
            </tr>
        </table>
        <div class="hdr-rule-main">&nbsp;</div>
    </htmlpageheader>

    <htmlpagefooter name="pageFooter">
        <table class="sig-table" width="100%" style="width:100%; border-collapse:collapse;">
            <tr>
                <td style="width:70%; border:none; padding:0; text-align:left; font-size:10px; color:#64748b; vertical-align:bottom;">
                    {{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}
                </td>
                <td style="width:5%; border:none; padding:0;">&nbsp;</td>
                <td style="width:25%; border:none; border-top:0.8px solid #475569; padding:4px 0 0 0; text-align:right; vertical-align:top; font-weight:bold; font-size:12px; color:#1e293b;">
                    {{ $t('Authorized Signature', 'অনুমোদিত স্বাক্ষর') }}
                </td>
            </tr>
        </table>
    </htmlpagefooter>

    <table class="info-table">
        <tr>
            <td style="width:55%; text-align:left;">
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $depot->name ?? $t('N/A', 'প্রযোজ্য নয়') }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $depot->address ?? $t('N/A', 'প্রযোজ্য নয়') }}<br>
                <strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($depot->phone ?? 'N/A') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Report Date:', 'রিপোর্ট তারিখ:') }}</strong> {{ $d(now(), 'd-M-Y') }}<br>
                <strong>{{ $t('Printed At:', 'প্রিন্টের সময়:') }}</strong> {{ $d(now(), 'd-M-Y h:i A') }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width:5%;">{{ $t('#', 'ক্রমিক') }}</th>
                @if ($type == 'customer')
                    <th style="width:30%;" class="text-left">{{ $t('Organization', 'প্রতিষ্ঠান') }}</th>
                    <th style="width:30%;" class="text-left">{{ $t('Owner', 'মালিক') }}</th>
                    <th style="width:20%;">{{ $t('Phone', 'ফোন') }}</th>
                @elseif($type == 'supplier')
                    <th style="width:30%;" class="text-left">{{ $t('Company', 'কোম্পানি') }}</th>
                    <th style="width:30%;" class="text-left">{{ $t('Agent', 'প্রতিনিধি') }}</th>
                    <th style="width:20%;">{{ $t('Phone', 'ফোন') }}</th>
                @elseif($type == 'employee')
                    <th style="width:30%;" class="text-left">{{ $t('Name', 'নাম') }}</th>
                    <th style="width:30%;" class="text-left">{{ $t('Designation', 'পদবি') }}</th>
                    <th style="width:20%;">{{ $t('Phone', 'ফোন') }}</th>
                @elseif($type == 'loan')
                    <th style="width:20%;" class="text-left">{{ $t('Lender', 'ঋণদাতা') }}</th>
                    <th style="width:20%;" class="text-left">{{ $t('Type', 'ধরন') }}</th>
                    <th style="width:20%;" class="text-center">{{ $t('Phone', 'ফোন') }}</th>
                    <th style="width:20%;" class="text-right">{{ $t('Principal', 'মূল টাকা') }}</th>
                @endif
                <th style="width:15%;" class="text-right">{{ $t('Balance', 'ব্যালেন্স') }}</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $index => $row)
                <tr class="{{ $index % 2 === 1 ? 'row-alt' : '' }}">
                    <td class="text-center muted">{{ $bnNum($index + 1) }}</td>
                    @if ($type == 'customer')
                        <td class="text-left">{{ $row['organization'] ?? '' }}</td>
                        <td class="text-left">{{ $row['owner'] ?? '' }}</td>
                        <td>{{ $bnNum($row['phone'] ?? '') }}</td>
                    @elseif($type == 'supplier')
                        <td class="text-left">{{ $row['company'] ?? '' }}</td>
                        <td class="text-left">{{ $row['agent'] ?? '' }}</td>
                        <td>{{ $bnNum($row['phone'] ?? '') }}</td>
                    @elseif($type == 'employee')
                        <td class="text-left">{{ $row['name'] ?? '' }}</td>
                        <td class="text-left">{{ $row['designation'] ?? '' }}</td>
                        <td>{{ $bnNum($row['phone'] ?? '') }}</td>
                    @elseif($type == 'loan')
                        <td class="text-left">{{ $row['lender'] ?? '' }}</td>
                        <td class="text-left">{{ $tv(str_replace('_', ' ', $row['type'] ?? '')) }}</td>
                        <td class="text-center">{{ $bnNum($row['lender_phone'] ?? '') }}</td>
                        <td class="text-right">{{ $n($row['principal'] ?? 0, 2) }}</td>
                    @endif
                    <td class="text-right">{{ $n($row['balance'], 2) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $type == 'loan' ? 6 : 5 }}" class="text-center muted" style="font-style:italic; padding:12px;">
                        {{ $t('No records found.', 'কোনো তথ্য পাওয়া যায়নি।') }}
                    </td>
                </tr>
            @endforelse

            @if (count($rows) > 0)
                <tr class="row-subtotal">
                    <td colspan="{{ $type == 'loan' ? 5 : 4 }}" class="text-right">{{ $t('Total Due:', 'মোট পাওনা (বাকি):') }}</td>
                    <td class="text-right">{{ $n($totalDue, 2) }}</td>
                </tr>
                <tr class="row-subtotal">
                    <td colspan="{{ $type == 'loan' ? 5 : 4 }}" class="text-right">{{ $t('Total Payable:', 'মোট প্রদেয়:') }}</td>
                    <td class="text-right">{{ $n($totalPayable, 2) }}</td>
                </tr>
            @endif
        </tbody>
    </table>

    @if (count($rows) > 0)
        <table class="summary-table">
            <tr>
                <td class="text-left" style="width:55%;">{{ $t('Total Account Receivables (Due)', 'মোট পাওনা হিসাব (বাকি)') }}</td>
                <td class="text-right" style="width:45%;">{{ $n($totalDue, 2) }} {{ $t('TK', 'টাকা') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Total Account Payables', 'মোট প্রদেয় হিসাব') }}</td>
                <td class="text-right">{{ $n($totalPayable, 2) }} {{ $t('TK', 'টাকা') }}</td>
            </tr>
            <tr class="summary-closing">
                <td class="text-left">{{ $t('Net Standing Balance', 'নিট স্থিতি ব্যালেন্স') }}</td>
                <td class="text-right">{{ $n($totalDue - $totalPayable, 2) }} {{ $t('TK', 'টাকা') }}</td>
            </tr>
        </table>
    @endif
</body>
</html>
