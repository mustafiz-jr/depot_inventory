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

    $isCustomer = ($kind ?? 'customer') === 'customer';
    $reportTitle = $isCustomer
        ? $t('Customer List', 'কাস্টমার তালিকা')
        : $t('Supplier List', 'সাপ্লায়ার তালিকা');
    $orgColLabel = $isCustomer
        ? $t('Organization Name', 'প্রতিষ্ঠানের নাম')
        : $t('Company Name', 'কোম্পানির নাম');
    $personColLabel = $isCustomer
        ? $t('Owner Name', 'মালিকের নাম')
        : $t('Agent Name', 'এজেন্টের নাম');
    $countLabel = $isCustomer
        ? $t('Total Customers:', 'মোট কাস্টমার:')
        : $t('Total Suppliers:', 'মোট সাপ্লায়ার:');
    $emptyMsg = $isCustomer
        ? $t('No customers found.', 'কোনো কাস্টমার পাওয়া যায়নি।')
        : $t('No suppliers found.', 'কোনো সাপ্লায়ার পাওয়া যায়নি।');

    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;

    $chunks = array_chunk($parties->all(), 100);
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $reportTitle }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 30mm;
            margin-bottom: 24mm;
            margin-left: 12mm;
            margin-right: 12mm;
            margin-header: 9mm;
            margin-footer: 8mm;
        }
        body {
            margin: 0;
            padding: 0;
            font-size: 11px;
            line-height: 1.38;
            color: #1f2937;
        }
        table { border-collapse: collapse; }
        .muted { color: #64748b; }
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }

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

        .info-table { width: 100%; margin-bottom: 10px; font-size: 12px; }
        .info-table td { border: none; padding: 2px 0; vertical-align: top; color: #334155; }

        table.data-table { width: 100%; border-collapse: collapse; font-size: 8.8pt; table-layout: fixed; }
        table.data-table thead { display: table-header-group; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 6px 6px;
            border-top: 0.6px solid #cbd5e1;
            border-bottom: 0.8px solid {{ $selectedColor }};
            border-left: 0.5px solid #cbd5e1;
            border-right: 0.5px solid #cbd5e1;
            vertical-align: middle;
        }
        table.data-table tbody td {
            border-bottom: 0.5px solid #cbd5e1;
            border-left: 0.5px solid #e2e8f0;
            border-right: 0.5px solid #e2e8f0;
            padding: 5.5px 6px;
            vertical-align: top;
            color: #1f2937;
            word-wrap: break-word;
        }
        .row-alt td { background-color: #f8fafc; }
        .sub-note { font-size: 7.8pt; color: #64748b; margin-top: 1px; }

        .sig-table { width: 100%; }
    </style>
</head>
<body>
    <htmlpageheader name="pageHeader">
        <table class="hdr-table">
            <tr>
                <td style="width:15%; border:none;">&nbsp;</td>
                <td style="width:70%; vertical-align:middle; text-align:center; border:none;">
                    <div class="company-name">{{ $depot->name ?? $t('All Depots', 'সকল ডিপো') }}</div>
                    <div class="report-title">{{ $reportTitle }}</div>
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
                <td style="width:25%; border:none; border-top:0.8px solid #475569; padding:4px 0 0 0; text-align:right; vertical-align:top; font-weight:bold; font-size:11px; color:#1e293b;">
                    {{ $t('Authorized Signature', 'অনুমোদিত স্বাক্ষর') }}
                </td>
            </tr>
        </table>
    </htmlpagefooter>

    <table class="info-table">
        <tr>
            <td style="width:55%; text-align:left;">
                <strong>{{ $countLabel }}</strong> {{ $bnNum($parties->count()) }}
                @if(!empty($search))
                    <br><strong>{{ $t('Filter:', 'ফিল্টার:') }}</strong> {{ $search }}
                @endif
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Generated:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}<br>
                <strong>{{ $t('By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
            </td>
        </tr>
    </table>

    @if($parties->count() === 0)
        <p class="muted" style="margin:12px 0; font-style:italic; text-align:center;">{{ $emptyMsg }}</p>
    @else
        @php $sl = 1; @endphp
        @foreach($chunks as $chunk)
            <div class="page-break-chunk">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th style="width:6%;" class="text-center">{{ $t('SL', 'ক্রমিক') }}</th>
                            <th style="width:25%;" class="text-left">{{ $orgColLabel }}</th>
                            <th style="width:20%;" class="text-left">{{ $personColLabel }}</th>
                            <th style="width:22%;" class="text-left">{{ $t('Contact', 'যোগাযোগ') }}</th>
                            <th style="width:27%;" class="text-left">{{ $t('Address', 'ঠিকানা') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($chunk as $party)
                            @php
                                $orgName = $isCustomer ? ($party->organization_name ?? '') : ($party->company_name ?? '');
                                $personName = $isCustomer ? ($party->owner_name ?? '') : ($party->agent_name ?? '');
                                $phone = trim((string) ($party->phone ?? ''));
                                $email = trim((string) ($party->email ?? ''));
                                $address = trim((string) ($party->address ?? ''));
                            @endphp
                            <tr class="{{ $sl % 2 === 0 ? 'row-alt' : '' }}">
                                <td class="text-center muted">{{ $bnNum($sl) }}</td>
                                <td class="text-left">
                                    <strong>{{ $orgName ?: '—' }}</strong>
                                    @if(!empty($showDepotColumn) && !empty($party->depot?->name))
                                        <div class="sub-note">{{ $party->depot->name }}</div>
                                    @endif
                                </td>
                                <td class="text-left">{{ $personName ?: '—' }}</td>
                                <td class="text-left">
                                    {{ $phone !== '' ? $bnNum($phone) : '—' }}
                                    @if($email !== '')
                                        <div class="sub-note">{{ $email }}</div>
                                    @endif
                                </td>
                                <td class="text-left">{{ $address !== '' ? $address : '—' }}</td>
                            </tr>
                            @php $sl++; @endphp
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endforeach
    @endif
</body>
</html>
