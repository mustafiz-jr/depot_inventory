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

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Daily Cash & Bank Flow Report', 'দৈনিক ক্যাশ ও ব্যাংক লেনদেন রিপোর্ট') }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 28mm;
            margin-bottom: 24mm;
            margin-left: 10mm;
            margin-right: 10mm;
            margin-header: 6mm;
            margin-footer: 6mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 8.8pt;
            line-height: 1.38;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .muted { color: #64748b; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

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

        .split-layout { width: 100%; border-collapse: collapse; }
        .split-col { width: 49%; vertical-align: top; padding: 0; border: none; }
        .split-gap { width: 2%; border: none; }

        .section-title {
            font-size: 9pt;
            font-weight: bold;
            padding: 5px 8px;
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            border-top: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            border-bottom: 0.5px solid {{ $selectedColor }};
        }
        table.data-table { width: 100%; border-collapse: collapse; font-size: 8.3pt; }
        table.data-table thead th.col-hdr {
            background-color: #f1f5f9;
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 4.5px 4px;
            border-bottom: 0.5px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            text-align: center;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 4.5px 4px;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }
        .row-subtotal td {
            background-color: #f1f5f9;
            font-weight: bold;
            border-top: 0.5px solid #94a3b8;
            color: #0f172a;
        }

        .summary-table { width: 100%; border: 0.6px solid #cbd5e1; margin-top: 7px; font-size: 8.6pt; }
        .summary-table td { border-bottom: 0.5px solid #e2e8f0; padding: 4.5px 7px; color: #334155; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            color: {{ $selectedColor }};
            padding: 5.5px 7px;
        }

        .empty-cell { text-align: center; font-style: italic; color: #64748b; padding: 10px 6px; }
        .method-tag { font-size: 7.5pt; color: #64748b; font-style: italic; }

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
                <td style="width:12%; border:none;">&nbsp;</td>
                <td style="width:76%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? 'ERP SYSTEM' }}</div>
                    <div class="report-title">{{ $t('Daily Cash & Bank Flow Report', 'দৈনিক ক্যাশ ও ব্যাংক লেনদেন রিপোর্ট') }}</div>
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
                <td style="width:75%; border:none; font-size:7.5pt; color:#64748b; vertical-align:bottom;">
                    {{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}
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
                <strong>{{ $t('Depot:', 'ডিপো:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $depot->name ?? $t('N/A', 'প্রযোজ্য নয়') }}</span><br>
                <strong>{{ $t('Address:', 'ঠিকানা:') }}</strong> {{ $depot->address ?? $t('N/A', 'প্রযোজ্য নয়') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Report Date:', 'রিপোর্ট তারিখ:') }}</strong> {{ $bnNum($reportDate ?? $startDate) }}<br>
                <strong>{{ $t('Generated At:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}<br>
                <strong>{{ $t('Generated By:', 'প্রস্তুতকারী:') }}</strong> {{ $generatedBy ?? (auth()->user()?->name ?? $t('System', 'সিস্টেম')) }}
            </td>
        </tr>
    </table>

    <table class="split-layout">
        <tr>
            <td class="split-col">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th colspan="5" class="section-title text-left">{{ $t('BANK / ONLINE FLOW', 'ব্যাংক / মোবাইল ব্যাংক লেনদেন') }}</th>
                        </tr>
                        <tr>
                            <th class="col-hdr text-center" style="width:7%;">{{ $t('SL', 'ক্রমিক') }}</th>
                            <th class="col-hdr text-left" style="width:24%;">{{ $t('Ref No', 'রেফ নং') }}</th>
                            <th class="col-hdr text-left" style="width:33%;">{{ $t('Particulars', 'বিবরণ') }}</th>
                            <th class="col-hdr text-right" style="width:18%;">{{ $t('In (TK)', 'জমা (৳)') }}</th>
                            <th class="col-hdr text-right" style="width:18%;">{{ $t('Out (TK)', 'খরচ (৳)') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse ($bankRows as $idx => $row)
                            <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                <td class="text-center muted">{{ $bnNum($row['sl']) }}</td>
                                <td class="text-left">{{ $bnNum($row['reference']) }}</td>
                                <td class="text-left">
                                    {{ $row['category'] }}
                                    <span class="method-tag">({{ $tv($row['payment_method']) }})</span>
                                </td>
                                <td class="text-right">{{ $row['income'] > 0 ? $n($row['income'], 2) : '—' }}</td>
                                <td class="text-right">{{ $row['expense'] > 0 ? $n($row['expense'], 2) : '—' }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="5" class="empty-cell">
                                    {{ $t('No bank / online entries for this date.', 'এই তারিখে কোনো ব্যাংক বা মোবাইল ব্যাংক লেনদেন নেই।') }}
                                </td>
                            </tr>
                        @endforelse
                        <tr class="row-subtotal">
                            <td colspan="3" class="text-right">{{ $t('Total Bank / Online:', 'মোট ব্যাংক / অনলাইন:') }}</td>
                            <td class="text-right">{{ $n($bankInflow, 2) }}</td>
                            <td class="text-right">{{ $n($bankOutflow, 2) }}</td>
                        </tr>
                    </tbody>
                </table>

                <table class="summary-table">
                    <tr>
                        <td class="text-left" style="width:58%;">{{ $t('Bank / Online Inflow', 'ব্যাংক / অনলাইন জমা') }}</td>
                        <td class="text-right" style="width:42%;">{{ $n($bankInflow, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    <tr>
                        <td class="text-left">{{ $t('Bank / Online Outflow', 'ব্যাংক / অনলাইন খরচ') }}</td>
                        <td class="text-right">{{ $n($bankOutflow, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    <tr class="summary-closing">
                        <td class="text-left">{{ $t('Bank Balance', 'ব্যাংক ব্যালেন্স') }}</td>
                        <td class="text-right">{{ $n($bankBalance, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                </table>
            </td>

            <td class="split-gap">&nbsp;</td>

            <td class="split-col">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th colspan="5" class="section-title text-left">{{ $t('CASH FLOW', 'ক্যাশ লেনদেন') }}</th>
                        </tr>
                        <tr>
                            <th class="col-hdr text-center" style="width:7%;">{{ $t('SL', 'ক্রমিক') }}</th>
                            <th class="col-hdr text-left" style="width:24%;">{{ $t('Ref No', 'রেফ নং') }}</th>
                            <th class="col-hdr text-left" style="width:33%;">{{ $t('Particulars', 'বিবরণ') }}</th>
                            <th class="col-hdr text-right" style="width:18%;">{{ $t('In (TK)', 'জমা (৳)') }}</th>
                            <th class="col-hdr text-right" style="width:18%;">{{ $t('Out (TK)', 'খরচ (৳)') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse ($cashRows as $idx => $row)
                            <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                                <td class="text-center muted">{{ $bnNum($row['sl']) }}</td>
                                <td class="text-left">{{ $bnNum($row['reference']) }}</td>
                                <td class="text-left">{{ $row['category'] }}</td>
                                <td class="text-right">{{ $row['income'] > 0 ? $n($row['income'], 2) : '—' }}</td>
                                <td class="text-right">{{ $row['expense'] > 0 ? $n($row['expense'], 2) : '—' }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="5" class="empty-cell">
                                    {{ $t('No cash entries for this date.', 'এই তারিখে কোনো ক্যাশ লেনদেন নেই।') }}
                                </td>
                            </tr>
                        @endforelse
                        <tr class="row-subtotal">
                            <td colspan="3" class="text-right">{{ $t('Total Cash:', 'মোট ক্যাশ:') }}</td>
                            <td class="text-right">{{ $n($cashInflow, 2) }}</td>
                            <td class="text-right">{{ $n($cashOutflow, 2) }}</td>
                        </tr>
                    </tbody>
                </table>

                <table class="summary-table">
                    <tr>
                        <td class="text-left" style="width:58%;">{{ $t('Cash Inflow', 'ক্যাশ জমা') }}</td>
                        <td class="text-right" style="width:42%;">{{ $n($cashInflow, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    <tr>
                        <td class="text-left">{{ $t('Cash Outflow', 'ক্যাশ খরচ') }}</td>
                        <td class="text-right">{{ $n($cashOutflow, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                    <tr class="summary-closing">
                        <td class="text-left">{{ $t('Cash-in-Hand', 'হাতে নগদ (Cash-in-Hand)') }}</td>
                        <td class="text-right">{{ $n($cashInHand, 2) }} {{ $t('TK', 'টাকা') }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
