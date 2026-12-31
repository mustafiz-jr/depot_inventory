@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? ($loan->depot_id ?? 1);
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

    $isLegacy = ($loan->accrual_mode === 'legacy_total' || empty($loan->accrual_mode));
    $statusLabels = [
        'pending' => $t('Pending', 'অপেক্ষমান'),
        'partial' => $t('Partial', 'আংশিক'),
        'paid' => $t('Paid', 'পরিশোধিত'),
        'overdue' => $t('Overdue', 'মেয়াদোত্তীর্ণ'),
        'waived' => $t('Waived', 'মওকুফ'),
        'superseded' => $t('Superseded', 'প্রতিস্থাপিত'),
    ];
    $chunks = count($schedules) > 0 ? array_chunk($schedules, 40) : [[]];
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Loan Payment Schedule', 'লোন কিস্তির তালিকা') }} — {{ $loanCodeDisplay }}</title>
    <style>
        @page {
            header: pageHeader;
            footer: pageFooter;
            margin-top: 26mm;
            margin-bottom: 20mm;
            margin-left: 8mm;
            margin-right: 8mm;
            margin-header: 6mm;
            margin-footer: 6mm;
        }
        body { margin: 0; padding: 0; font-size: 9pt; color: #1f2937; line-height: 1.35; }
        table { border-collapse: collapse; }
        .hdr-table { width: 100%; }
        .company-name { font-size: 20px; font-weight: bold; color: {{ $selectedColor }}; text-align: center; }
        .report-title { font-size: 13px; font-weight: bold; color: #334155; text-align: center; margin-top: 2px; }
        .hdr-rule-main { border-bottom: 2px solid {{ $selectedColor }}; height: 5px; font-size: 1pt; line-height: 1pt; }
        table.meta-table { width: 100%; margin-bottom: 8px; font-size: 8.3pt; }
        table.meta-table td { padding: 2px 4px; vertical-align: top; color: #334155; }
        table.kpi-table { width: 100%; margin-bottom: 10px; }
        table.kpi-table td {
            width: 25%;
            border: 0.6px solid #cbd5e1;
            background-color: #f8fafc;
            padding: 6px 8px;
            text-align: center;
        }
        table.data-table { width: 100%; font-size: 7.7pt; }
        table.data-table thead th {
            background-color: {{ $headerBgTint }};
            color: {{ $selectedColor }};
            font-weight: bold;
            padding: 5.5px 4px;
            border: 0.5px solid #cbd5e1;
            border-bottom: 0.8px solid {{ $selectedColor }};
            text-align: center;
        }
        table.data-table tbody td {
            border: 0.5px solid #e2e8f0;
            padding: 4.8px 4px;
            vertical-align: middle;
        }
        .row-alt td { background-color: #f8fafc; }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
    </style>
</head>
<body>
    <htmlpageheader name="pageHeader">
        <table class="hdr-table">
            <tr>
                <td style="width:15%;">&nbsp;</td>
                <td style="width:70%; text-align:center;">
                    <div class="company-name">{{ $depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                    <div class="report-title">{{ $t('EMI / Payment Schedule', 'ইএমআই / কিস্তি তালিকা') }} — {{ $loanCodeDisplay }}</div>
                </td>
                <td style="width:15%; text-align:right;">
                    @if(!empty($logoDataUri))
                        <img src="{{ $logoDataUri }}" alt="Logo" style="width:52px; height:52px;" />
                    @endif
                </td>
            </tr>
        </table>
        <div class="hdr-rule-main">&nbsp;</div>
    </htmlpageheader>

    <htmlpagefooter name="pageFooter">
        <table style="width:100%; font-size:8pt; color:#64748b;">
            <tr>
                <td style="text-align:left;">{{ $t('Page', 'পৃষ্ঠা') }} {PAGENO} / {nbpg}</td>
                <td style="text-align:right;">{{ $t('Printed At:', 'প্রিন্ট:') }} {{ $d(now(), 'd-M-Y h:i A') }}</td>
            </tr>
        </table>
    </htmlpagefooter>

    <table class="meta-table">
        <tr>
            <td style="width:50%;">
                <strong>{{ $t('Loan Code:', 'লোন কোড:') }}</strong> {{ $loanCodeDisplay }}
                @if($isLegacy)
                    <span style="font-size:7pt; color:#64748b; border:0.4px solid #cbd5e1; padding:0 3px;">{{ $t('Old Mode', 'পুরোনো মোড') }}</span>
                @endif
                <br>
                <strong>{{ $t('Lender:', 'ঋণদাতা:') }}</strong> {{ $loan->lender_name }} ({{ $loan->lender_type === 'bank' ? $t('Bank', 'ব্যাংক') : $t('Private Investor', 'প্রাইভেট ইনভেস্টর') }})<br>
                <strong>{{ $t('Phone:', 'ফোন:') }}</strong> {{ $bnNum($loan->lender_phone ?? 'N/A') }}
                @if(!empty($parentLoanCode))
                    <br><strong>{{ $t('Renewed From:', 'পূর্ববর্তী লোন:') }}</strong> {{ $parentLoanCode }}
                @endif
            </td>
            <td style="width:50%; text-align:right;">
                <strong>{{ $t('Rate & Mode:', 'সুদের হার ও নিয়ম:') }}</strong>
                {{ $n($loan->annual_interest_rate, 2) }}% / {{ ($loan->rate_period ?: 'annual') === 'monthly' ? $t('Monthly', 'মাসিক') : $t('Annual', 'বার্ষিক') }}
                · {{ $loan->lender_type === 'private_investor' ? $t('Full-Month Non-Compounding', 'পূর্ণ-মাস সরল সুদ') : ucfirst($loan->interest_type ?: 'reducing') }}<br>
                <strong>{{ $t('Trigger / Due Day:', 'ট্রিগার / দেয়ার দিন:') }}</strong>
                {{ $loan->accrual_trigger === 'auto_on_due_day' ? $t('Auto on Due Date', 'নির্ধারিত দিনে অটো') : $t('Manual Review', 'ম্যানুয়াল কনফার্ম') }}
                · {{ $t('Day', 'তারিখ') }} {{ $bnNum($loan->due_day ?? '—') }}<br>
                <strong>{{ $t('Status:', 'অবস্থা:') }}</strong> {{ ucfirst($loan->status) }}
                @if(!empty($loan->closure_type)) ({{ str_replace('_', ' ', ucfirst($loan->closure_type)) }}) @endif
            </td>
        </tr>
    </table>

    <table class="kpi-table">
        <tr>
            <td>
                <div style="font-size:7.3pt; color:#64748b;">{{ $t('Opening + Top-Up Principal', 'আসল + টপ-আপ') }}</div>
                <div style="font-size:10.5pt; font-weight:bold; color:#0f172a;">{{ $n($openingTopUp, 2) }} {{ $t('TK', 'টাকা') }}</div>
            </td>
            <td>
                <div style="font-size:7.3pt; color:#64748b;">{{ $t('Total Expected Interest', 'মোট প্রত্যাশিত সুদ') }}</div>
                <div style="font-size:10.5pt; font-weight:bold; color:#b45309;">{{ $n($totalExpectedInterest, 2) }} {{ $t('TK', 'টাকা') }}</div>
            </td>
            <td>
                <div style="font-size:7.3pt; color:#64748b;">{{ $t('Total Paid', 'মোট পরিশোধিত') }}</div>
                <div style="font-size:10.5pt; font-weight:bold; color:#0f766e;">{{ $n($totalPaid, 2) }} {{ $t('TK', 'টাকা') }}</div>
            </td>
            <td>
                <div style="font-size:7.3pt; color:#64748b;">{{ $t('Current Balance', 'বর্তমান ব্যালেন্স') }}</div>
                <div style="font-size:10.5pt; font-weight:bold; color:{{ $displayBalance < 0 ? '#991b1b' : '#0f766e' }};">
                    {{ $n($displayBalance, 2) }} {{ $t('TK', 'টাকা') }}
                </div>
            </td>
        </tr>
    </table>

    @if($isLegacy && count($schedules) === 0)
        <div style="border:0.8px solid #cbd5e1; background-color:#f8fafc; padding:18px; text-align:center; color:#475569; font-size:9.2pt;">
            <strong>{{ $t('No Installment Schedule (Old Mode Loan)', 'কোনো কিস্তি তালিকা নেই (পুরোনো মোডের লোন)') }}</strong><br>
            {{ $t('This loan operates in legacy_total mode without pre-generated schedules. Use “Renew” from Loan List to upgrade it to Monthly Tracked mode with full EMI tracking.', 'এই লোনটি পুরোনো ফরম্যাটে চলছে তাই কিস্তির শিডিউল নেই। নতুন মাসিক ট্র্যাকিং সিস্টেমে নিতে লোন তালিকা থেকে “রিনিউ” ব্যবহার করুন।') }}
        </div>
    @else
        @foreach($chunks as $chunkIdx => $chunk)
            @if($chunkIdx > 0)<div class="page-break-chunk" style="page-break-before: always;"></div>@endif
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width:5%;">{{ $t('Inst #', 'নং') }}</th>
                        <th style="width:9.5%;">{{ $t('Due Date', 'তারিখ') }}</th>
                        <th style="width:7.5%;">{{ $t('Month', 'মাস') }}</th>
                        <th style="width:11%;" class="text-right">{{ $t('Opening P.', 'প্রা. আসল') }}</th>
                        <th style="width:10%;" class="text-right">{{ $t('Principal', 'আসল') }}</th>
                        <th style="width:9%;" class="text-right">{{ $t('Interest', 'সুদ') }}</th>
                        <th style="width:8%;" class="text-right">{{ $t('Charge', 'চার্জ') }}</th>
                        <th style="width:11%;" class="text-right">{{ $t('Expected', 'প্রত্যাশিত') }}</th>
                        <th style="width:10%;" class="text-right">{{ $t('Paid', 'পরিশোধ') }}</th>
                        <th style="width:9.5%;">{{ $t('Paid Date', 'পরিশোধ তারিখ') }}</th>
                        <th style="width:9.5%;">{{ $t('Status', 'অবস্থা') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($chunk as $idx => $s)
                        @php
                            $stKey = $s['status'] ?? 'pending';
                            $stColor = match($stKey) {
                                'paid' => '#0f766e',
                                'overdue' => '#991b1b',
                                'partial' => '#b45309',
                                'waived' => '#0369a1',
                                default => '#475569',
                            };
                        @endphp
                        <tr class="{{ $idx % 2 === 1 ? 'row-alt' : '' }}">
                            <td class="text-center">{{ $bnNum($s['installment_no']) }}</td>
                            <td class="text-center">{{ $d($s['due_date'], 'd-m-Y') }}</td>
                            <td class="text-center">{{ $bnNum($s['accrual_month']) }}</td>
                            <td class="text-right">{{ $n($s['opening_principal'], 2) }}</td>
                            <td class="text-right">{{ $n($s['expected_principal'], 2) }}</td>
                            <td class="text-right">{{ $n($s['expected_interest'], 2) }}</td>
                            <td class="text-right">{{ $n($s['expected_charge'], 2) }}</td>
                            <td class="text-right" style="font-weight:bold;">{{ $n($s['expected_total'], 2) }}</td>
                            <td class="text-right" style="color:#0f766e;">{{ $n($s['paid_total'], 2) }}</td>
                            <td class="text-center">{{ !empty($s['paid_at']) ? $d($s['paid_at'], 'd-m-Y') : '—' }}</td>
                            <td class="text-center" style="font-weight:bold; color:{{ $stColor }};">{{ $statusLabels[$stKey] ?? ucfirst($stKey) }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="11" class="text-center" style="padding:12px; color:#64748b;">
                                {{ $t('No schedule rows found.', 'কোনো কিস্তি পাওয়া যায়নি।') }}
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        @endforeach

        @if(!empty($supersededCount) && $supersededCount > 0 && empty($includeSuperseded))
            <p style="font-size:7.2pt; color:#64748b; margin-top:6px;">
                * {{ $t("{$supersededCount} superseded schedule row(s) are hidden. Add ?include_superseded=1 to include history.", "{$supersededCount}টি প্রতিস্থাপিত কিস্তি লুকানো আছে। দেখতে ?include_superseded=1 ব্যবহার করুন।") }}
            </p>
        @endif
    @endif
</body>
</html>
