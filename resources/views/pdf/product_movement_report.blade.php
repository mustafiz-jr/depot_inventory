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
    <title>{{ $t('Product Movement Ledger', 'প্রোডাক্ট মুভমেন্ট লেজার') }}</title>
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

        .opening-line {
            margin-bottom: 8px;
            font-weight: bold;
            font-size: 9pt;
            color: {{ $selectedColor }};
        }

        table.data-table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 8.5pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 5.5px 3px;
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
            padding: 5px 3px;
            text-align: center;
            vertical-align: middle;
            color: #1f2937;
        }
        .row-alt td { background-color: #f8fafc; }

        .summary-table { width: 66%; margin-left: auto; border: 0.6px solid #cbd5e1; font-size: 8.8pt; margin-top: 14px; }
        .summary-table td { border-bottom: 0.5px solid #e2e8f0; padding: 5px 8px; color: #334155; }
        .summary-subtotal td { background-color: #f1f5f9; font-weight: bold; color: #0f172a; }
        .summary-closing td {
            background-color: #f8fafc;
            border-top: 0.5px solid {{ $selectedColor }};
            border-bottom: 0.5px solid {{ $selectedColor }};
            font-weight: bold;
            font-size: 9.2pt;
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
                    <div class="report-title">{{ $t('Product Movement Ledger', 'প্রোডাক্ট মুভমেন্ট লেজার') }}</div>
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
                <strong>{{ $t('Product:', 'প্রোডাক্ট:') }}</strong> <span style="color:#0f172a; font-weight:bold;">{{ $product->name }}</span> ({{ $bnNum($product->code) }})<br>
                <strong>{{ $t('Supplier:', 'সাপ্লায়ার:') }}</strong> {{ $supplier->company_name ?? ($product->supplier->company_name ?? $t('N/A', 'প্রযোজ্য নয়')) }}<br>
                <strong>{{ $t('Unit:', 'ইউনিট:') }}</strong> {{ $bnNum(1) }} {{ $t('Carton', 'কার্টন') }} = {{ $n($pcs_per_carton, 2) }} {{ $t('Pcs', 'পিস') }}
            </td>
            <td style="width:45%; text-align:right;">
                <strong>{{ $t('Period:', 'সময়কাল:') }}</strong>
                {{ $start_date ? $d($start_date, 'd-m-Y') : $t('All', 'সব') }} {{ $t('to', 'থেকে') }}
                {{ $end_date ? $d($end_date, 'd-m-Y') : $t('All', 'সব') }}<br>
                <strong>{{ $t('Generated:', 'তৈরির সময়:') }}</strong> {{ $d(now(), 'd-m-Y h:i A') }}<br>
                <strong>{{ $t('By:', 'প্রস্তুতকারী:') }}</strong> {{ auth()->user()?->depot?->owner_name ?? ($depot->owner_name ?? $t('System', 'সিস্টেম')) }}
            </td>
        </tr>
    </table>

    @if ($transactions->isEmpty())
        <div style="text-align:center; margin-top:40px; border:1px dashed #cbd5e1; padding:18px;">
            <span style="font-style:italic; color:#64748b;">
                {{ $t('No movements found for selected criteria.', 'নির্বাচিত শর্তে কোনো মুভমেন্ট পাওয়া যায়নি।') }}
            </span>
        </div>
    @else
        <div class="opening-line">
            {{ $t('Opening Stock (before', 'প্রারম্ভিক স্টক (পূর্ব পর্যন্ত:') }}
            {{ $start_date ? $d($start_date, 'd-m-Y') : $t('start', 'শুরু') }}) :
            {{ $n($opening_stock_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} /
            {{ $n($opening_stock_pcs, 2) }} {{ $t('Pcs', 'পিস') }}
        </div>

        <table class="data-table">
            <thead>
                <tr>
                    <th style="width:4%;">{{ $t('#', 'ক্র') }}</th>
                    <th style="width:10%;">{{ $t('Date', 'তারিখ') }}</th>
                    <th style="width:15%;" class="text-left">{{ $t('Transaction Type', 'লেনদেনের ধরন') }}</th>
                    <th style="width:12%;" class="text-left">{{ $t('Invoice No.', 'চালান নং') }}</th>
                    <th style="width:25%;" class="text-left">{{ $t('Party', 'পার্টি') }}</th>
                    <th style="width:8%;" class="text-right">{{ $t('Ctn', 'কার্টন') }}</th>
                    <th style="width:8%;" class="text-right">{{ $t('Pcs', 'পিস') }}</th>
                    <th style="width:8%;" class="text-right">{{ $t('Unit Price', 'একক দর') }}</th>
                    <th style="width:10%;" class="text-right">{{ $t('Total Value', 'মোট মূল্য') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($transactions as $index => $tx)
                    @php
                        $displayCtn = $tx->qty_in_pcs > 0 ? $tx->qty_in_ctn : ($tx->qty_out_pcs > 0 ? $tx->qty_out_ctn : 0);
                        $displayPcs = $tx->qty_in_pcs > 0 ? $tx->qty_in_pcs : ($tx->qty_out_pcs > 0 ? $tx->qty_out_pcs : 0);
                    @endphp
                    <tr class="{{ $index % 2 === 1 ? 'row-alt' : '' }}">
                        <td class="text-center muted">{{ $bnNum($index + 1) }}</td>
                        <td class="text-center">{{ $d($tx->date, 'd-m-Y') }}</td>
                        <td class="text-left">{{ $tv($tx->type) }}</td>
                        <td class="text-left">{{ $bnNum($tx->invoice_no) }}</td>
                        <td class="text-left">{{ $tx->party }}</td>
                        <td class="text-right">{{ $n($displayCtn, 2) }}</td>
                        <td class="text-right">{{ $n($displayPcs, 2) }}</td>
                        <td class="text-right">{{ $n($tx->unit_price, 2) }}</td>
                        <td class="text-right">{{ $n($tx->total_value, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="muted" style="font-size:8.2pt; margin-top:4px; font-style:italic;">
            * {{ $bnNum(1) }} {{ $t('Carton', 'কার্টন') }} = {{ $n($pcs_per_carton, 2) }} {{ $t('Pieces', 'পিস') }}
        </div>

        <table class="summary-table">
            <tr>
                <td class="text-left" style="width:48%;"><strong>{{ $t('Purchase Volume', 'ক্রয় পরিমাণ') }}</strong></td>
                <td class="text-right" style="width:52%;">{{ $n($total_purchase_qty_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_purchase_qty_pcs, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($total_purchase_value, 2) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Purchase Bonus (Free Received)', 'ক্রয় বোনাস (প্রাপ্ত ফ্রি)') }}</td>
                <td class="text-right">+ {{ $n($total_purchase_bonus_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_purchase_bonus_pcs, 2) }} {{ $t('Pcs', 'পিস') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Purchase Return (Outward)', 'ক্রয় ফেরত (প্রদান)') }}</td>
                <td class="text-right">- {{ $n($total_purchase_return_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_purchase_return_pcs, 2) }} {{ $t('Pcs', 'পিস') }}</td>
            </tr>
            <tr>
                <td class="text-left"><strong>{{ $t('Sales Volume', 'বিক্রয় পরিমাণ') }}</strong></td>
                <td class="text-right">{{ $n($total_sales_qty_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_sales_qty_pcs, 2) }} {{ $t('Pcs', 'পিস') }} | {{ $t('Value:', 'মূল্য:') }} {{ $n($total_sales_value, 2) }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Sales Bonus (Free Given)', 'বিক্রয় বোনাস (প্রদত্ত ফ্রি)') }}</td>
                <td class="text-right">- {{ $n($total_sales_bonus_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_sales_bonus_pcs, 2) }} {{ $t('Pcs', 'পিস') }}</td>
            </tr>
            <tr>
                <td class="text-left">{{ $t('Sales Return (Inward)', 'বিক্রয় ফেরত (প্রাপ্ত)') }}</td>
                <td class="text-right">+ {{ $n($total_sales_return_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($total_sales_return_pcs, 2) }} {{ $t('Pcs', 'পিস') }}</td>
            </tr>
            <tr class="summary-subtotal">
                <td class="text-left">{{ $t('Net Dynamic Change (In - Out)', 'নিট পরিবর্তন (আগত - নির্গত)') }}</td>
                <td class="text-right">
                    {{ $n($total_purchase_qty_pcs + $total_purchase_bonus_pcs + $total_sales_return_pcs - ($total_purchase_return_pcs + $total_sales_qty_pcs + $total_sales_bonus_pcs), 2) }} {{ $t('Pcs', 'পিস') }}
                </td>
            </tr>
            <tr class="summary-closing">
                <td class="text-left">{{ $t('Closing Stock (as of', 'সর্বশেষ স্টক (তারিখ:') }} {{ $end_date ? $d($end_date, 'd-m-Y') : $t('end', 'শেষ') }})</td>
                <td class="text-right">{{ $n($closing_stock_ctn, 2) }} {{ $t('Ctn', 'কার্টন') }} / {{ $n($closing_stock_pcs, 2) }} {{ $t('Pcs', 'পিস') }}</td>
            </tr>
        </table>
    @endif
</body>
</html>
