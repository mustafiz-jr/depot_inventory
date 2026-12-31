@php
    $colors = [
        '#019185', '#92400E', '#9D174D', '#C2410C', '#6D28D9', '#1D4ED8', '#166534', '#52525B',
        '#5B21B6', '#4D7C0F', '#991B1B', '#155E75', '#4338CA', '#A16207', '#0F766E', '#7E22CE',
        '#4F46E5', '#4B5563', '#15803D', '#B45309', '#0369A1', '#6B21A8', '#B91C1C', '#581C87',
        '#0891B2', '#65A30D', '#92400E', '#2563EB', '#166534',
    ];
    $depotId = $depot->id ?? ($loan->depot_id ?? 1);
    $selectedColor = $colors[max(0, $depotId - 1) % count($colors)];
    $logoPath = public_path('favicon/android-chrome-192x192.png');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;

    $closureType = $loan->closure_type ?: 'paid_off';
    $closureBadge = match($closureType) {
        'early_settled' => $t('Early Settled', 'আগাম নিষ্পত্তি'),
        'renewed' => $t('Closed via Renewal', 'নবায়নের মাধ্যমে বন্ধ'),
        default => $t('Paid Off', 'সম্পূর্ণ পরিশোধিত'),
    };
    $badgeColor = $closureType === 'renewed' ? '#0369a1' : '#0f766e';
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Loan Closure Certificate', 'লোন নিষ্পত্তি সনদপত্র') }} — {{ $certNo }}</title>
    <style>
        @page {
            margin: 16mm 14mm 16mm 14mm;
        }
        body { font-size: 10pt; color: #1f2937; line-height: 1.5; margin: 0; padding: 0; }
        table { border-collapse: collapse; width: 100%; }
        .cert-frame {
            border: 2px solid {{ $selectedColor }};
            padding: 18px 20px;
        }
        .company-name { font-size: 21px; font-weight: bold; color: {{ $selectedColor }}; text-align: center; }
        .cert-title { font-size: 15px; font-weight: bold; color: #0f172a; text-align: center; margin-top: 6px; letter-spacing: 0.4px; }
        .badge {
            display: inline-block;
            padding: 3px 10px;
            border: 1px solid {{ $badgeColor }};
            color: {{ $badgeColor }};
            font-weight: bold;
            font-size: 9pt;
            margin-top: 6px;
        }
        .section-title {
            font-size: 9.5pt;
            font-weight: bold;
            color: {{ $selectedColor }};
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 3px;
            margin: 14px 0 6px 0;
        }
        table.kv td { padding: 4px 6px; border: 0.5px solid #e2e8f0; font-size: 9.3pt; }
        table.kv td.k { width: 42%; background-color: #f8fafc; font-weight: bold; color: #334155; }
        table.kv td.v { width: 58%; color: #0f172a; }
        .statement-box {
            border: 0.8px solid {{ $badgeColor }};
            background-color: #f8fafc;
            padding: 10px 12px;
            margin-top: 12px;
            font-size: 9.5pt;
            color: #1e293b;
        }
        .sig-row td { width: 45%; text-align: center; padding-top: 44px; font-size: 9pt; }
        .sig-line { border-top: 1px solid #475569; padding-top: 4px; font-weight: bold; color: #1e293b; }
    </style>
</head>
<body>
    <div class="cert-frame">
        <table>
            <tr>
                <td style="width:15%;">&nbsp;</td>
                <td style="width:70%; text-align:center;">
                    <div class="company-name">{{ $depot->name ?? $t('Company Name', 'প্রতিষ্ঠানের নাম') }}</div>
                    <div style="font-size:8.5pt; color:#64748b;">{{ $depot->address ?? '' }} {{ !empty($depot->phone) ? ' | ' . $bnNum($depot->phone) : '' }}</div>
                    <div class="cert-title">{{ $t('LOAN CLOSURE CERTIFICATE', 'লোন নিষ্পত্তি সনদপত্র') }}</div>
                    <div class="badge">{{ $closureBadge }}</div>
                </td>
                <td style="width:15%; text-align:right; vertical-align:top;">
                    @if(!empty($logoDataUri))
                        <img src="{{ $logoDataUri }}" alt="Logo" style="width:54px; height:54px;" />
                    @endif
                </td>
            </tr>
        </table>

        <table style="margin-top:12px; font-size:8.8pt; color:#334155;">
            <tr>
                <td style="text-align:left;"><strong>{{ $t('Certificate No:', 'সনদ নং:') }}</strong> {{ $certNo }}</td>
                <td style="text-align:right;"><strong>{{ $t('Closed Date:', 'বন্ধের তারিখ:') }}</strong> {{ $d($closedDate, 'd-M-Y') }}</td>
            </tr>
        </table>

        <div class="statement-box">
            @if($closureType === 'renewed')
                {{ $t(
                    "This certifies that loan account {$loanCodeDisplay} with {$loan->lender_name} was closed on " . $d($closedDate, 'd-M-Y') . " via renewal/refinance into new loan account " . ($childLoanCode ?: 'N/A') . ", rolling over a remaining balance of " . $n($renewalRolloverAmount, 2) . " TK. This account was NOT settled in cash as paid off; its obligation continues under the renewed loan.",
                    "এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {$loan->lender_name}-এর সাথে লোন হিসাব {$loanCodeDisplay} গত " . $d($closedDate, 'd-M-Y') . " তারিখে নবায়ন/রিফাইন্যান্সের মাধ্যমে নতুন লোন " . ($childLoanCode ?: 'প্রযোজ্য নয়') . "-এ স্থানান্তর করে বন্ধ করা হয়েছে (স্থানান্তরিত স্থিতি: " . $n($renewalRolloverAmount, 2) . " টাকা)। এই হিসাবটি নগদ পরিশোধ হিসেবে বন্ধ হয়নি।"
                ) }}
            @else
                {{ $t(
                    "This certifies that loan account {$loanCodeDisplay} with {$loan->lender_name} has been fully settled and closed on " . $d($closedDate, 'd-M-Y') . " with zero remaining balance.",
                    "এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {$loan->lender_name}-এর সাথে লোন হিসাব {$loanCodeDisplay} গত " . $d($closedDate, 'd-M-Y') . " তারিখে সম্পূর্ণভাবে নিষ্পত্তি ও বন্ধ করা হয়েছে এবং বর্তমান স্থিতি শূন্য (০.০০) টাকা।"
                ) }}
            @endif
        </div>

        <div class="section-title">{{ $t('1. Loan Identity & Terms', '১. লোনের পরিচয় ও শর্তাবলি') }}</div>
        <table class="kv">
            <tr><td class="k">{{ $t('Loan Code', 'লোন কোড') }}</td><td class="v">{{ $loanCodeDisplay }}</td></tr>
            <tr><td class="k">{{ $t('Lender Name & Phone', 'ঋণদাতার নাম ও ফোন') }}</td><td class="v">{{ $loan->lender_name }} {{ !empty($loan->lender_phone) ? '(' . $bnNum($loan->lender_phone) . ')' : '' }}</td></tr>
            <tr><td class="k">{{ $t('Lender Type', 'ঋণদাতার ধরন') }}</td><td class="v">{{ $loan->lender_type === 'bank' ? $t('Bank Loan', 'ব্যাংক লোন') : $t('Private Investor', 'প্রাইভেট ইনভেস্টর') }}</td></tr>
            <tr><td class="k">{{ $t('Start Date', 'শুরুর তারিখ') }}</td><td class="v">{{ $d($loan->start_date, 'd-M-Y') }}</td></tr>
            <tr><td class="k">{{ $t('Interest Rate', 'সুদের হার') }}</td><td class="v">{{ $n($loan->annual_interest_rate, 2) }}% / {{ ($loan->rate_period ?: 'annual') === 'monthly' ? $t('Monthly', 'মাসিক') : $t('Annual', 'বার্ষিক') }}</td></tr>
            <tr><td class="k">{{ $t('Opening + Top-Up Principal', 'আসল + টপ-আপ') }}</td><td class="v">{{ $n($openingTopUp, 2) }} {{ $t('TK', 'টাকা') }}</td></tr>
        </table>

        <div class="section-title">{{ $t('2. Financial Reconciliation Summary', '২. আর্থিক সমন্বয় সারসংক্ষেপ') }}</div>
        <table class="kv">
            <tr><td class="k">{{ $t('Total Principal Repaid', 'মোট আসল পরিশোধিত') }}</td><td class="v" style="text-align:right;">{{ $n($totalPrincipalPaid, 2) }} {{ $t('TK', 'টাকা') }}</td></tr>
            <tr><td class="k">{{ $t('Total Interest Paid', 'মোট সুদ পরিশোধিত') }}</td><td class="v" style="text-align:right;">{{ $n($totalInterestPaid, 2) }} {{ $t('TK', 'টাকা') }}</td></tr>
            <tr><td class="k">{{ $t('Charges & Settlement Fees Paid', 'চার্জ ও ক্লোজিং ফি') }}</td><td class="v" style="text-align:right;">{{ $n($totalChargesAndFees, 2) }} {{ $t('TK', 'টাকা') }}</td></tr>
            <tr><td class="k">{{ $t('Interest Rebate / Waiver', 'সুদ ছাড় / মওকুফ') }}</td><td class="v" style="text-align:right;">{{ $n($settlementRebate, 2) }} {{ $t('TK', 'টাকা') }}</td></tr>
            @if($closureType === 'renewed')
                <tr><td class="k">{{ $t('Rolled Over to New Loan', 'নতুন লোনে স্থানান্তরিত') }}</td><td class="v" style="text-align:right; color:#0369a1; font-weight:bold;">{{ $n($renewalRolloverAmount, 2) }} {{ $t('TK', 'টাকা') }} ({{ $childLoanCode ?: 'N/A' }})</td></tr>
            @endif
            <tr>
                <td class="k" style="color:{{ $selectedColor }};">{{ $t('Final Closing Balance', 'চূড়ান্ত সমাপনী স্থিতি') }}</td>
                <td class="v" style="text-align:right; font-weight:bold; color:#0f766e;">{{ $n(0, 2) }} {{ $t('TK', 'টাকা') }}</td>
            </tr>
        </table>

        @if(!empty($loan->renewal_note) || !empty($loan->note))
            <p style="font-size:8.4pt; color:#475569; margin-top:10px;">
                <strong>{{ $t('Remarks:', 'মন্তব্য:') }}</strong> {{ $loan->renewal_note ?: $loan->note }}
            </p>
        @endif

        <table class="sig-row">
            <tr>
                <td><div class="sig-line">{{ $t('Depot Authorized Signatory', 'ডিপোর অনুমোদিত স্বাক্ষর') }}</div></td>
                <td style="width:10%;">&nbsp;</td>
                <td><div class="sig-line">{{ $t('Lender Acknowledgment', 'ঋণদাতার স্বীকৃতি স্বাক্ষর') }}</div></td>
            </tr>
        </table>

        <div style="margin-top:18px; font-size:7.6pt; color:#64748b; text-align:center; border-top:0.5px solid #e2e8f0; padding-top:6px;">
            {{ $t('Issued at:', 'ইস্যুর সময়:') }} {{ $d(now(), 'd-M-Y h:i A') }}
            &nbsp;|&nbsp;
            {{ $t('Generated by:', 'প্রস্তুতকারী:') }} {{ auth()->user()?->name ?? $t('System', 'সিস্টেম') }}
        </div>
    </div>
</body>
</html>
