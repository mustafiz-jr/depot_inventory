@php
    $brandColor = '#2E4352';
    $brandDark = '#1F303C';
    $hex = ltrim($brandColor, '#');
    $r = (int) round(hexdec(substr($hex, 0, 2)) * 0.06 + 255 * 0.94);
    $g = (int) round(hexdec(substr($hex, 2, 2)) * 0.06 + 255 * 0.94);
    $b = (int) round(hexdec(substr($hex, 4, 2)) * 0.06 + 255 * 0.94);
    $headerBgTint = sprintf('#%02x%02x%02x', $r, $g, $b);

    $isInitial = ($payment->type === 'initial');
    $invoiceHeading = $t('INVOICE', 'ইনভয়েস');
    $contractSubtitle = $isInitial
        ? $t('Initial Subscription', 'প্রাথমিক সাবস্ক্রিপশন')
        : $t('Contract Renewal', 'চুক্তি নবায়ন পত্র');
    $invoiceNo = $payment->invoice_no ?? ('SUB-' . str_pad($payment->id, 5, '0', STR_PAD_LEFT));
    $methodLabel = $tv($payment->payment_method ?: 'cash');
    // Super Admin subscription/renewal memos always use the Torvexpos website brand logo
    $logoDataUri = $logoDataUri ?? \App\Support\PdfGenerator::resolveBrandLogoDataUri(null, true);
@endphp
<!DOCTYPE html>
<html lang="{{ $pdfLang ?? 'en' }}">
<head>
    <meta charset="UTF-8">
    <title>{{ $t('Invoice', 'ইনভয়েস') }} - {{ $invoiceNo }}</title>
    <style>
        @page {
            footer: memoFooter;
            margin-top: 18mm;
            margin-bottom: 28mm;
            margin-left: 17mm;
            margin-right: 17mm;
            margin-footer: 8mm;
        }
        body {
            font-size: 10pt;
            color: #10202C;
            margin: 0;
            padding: 0;
            line-height: 1.45;
        }
        table { border-collapse: collapse; }
        .top-header { width: 100%; margin-bottom: 22px; }
        .invoice-title {
            font-size: 32pt;
            font-weight: bold;
            color: #0F2933;
            letter-spacing: {{ $isBn ? '0.5px' : '2.5px' }};
            line-height: 1.05;
            margin: 0;
        }
        .contract-tag {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 16pt;
            @else
                font-style: italic;
                font-size: 15.5pt;
            @endif
            font-weight: bold;
            margin-top: 4px;
        }
        .logo-box { text-align: right; vertical-align: top; }
        .logo-img { width: 65px; height: 65px; }
        .logo-brand { font-size: 9pt; font-weight: bold; color: {{ $brandColor }}; margin-top: 3px; letter-spacing: 0.4px; }
        .meta-section { width: 100%; margin-bottom: 22px; }
        .section-heading { font-size: 9.5pt; font-weight: bold; color: {{ $brandDark }}; margin-bottom: 5px; }
        .client-name { font-size: 11.5pt; font-weight: bold; color: #10202C; margin-bottom: 2px; }
        .client-line { font-size: 9.8pt; color: #10202C; margin-bottom: 2px; }
        .invoice-meta { text-align: right; vertical-align: middle; font-size: 10pt; color: #10202C; }
        .invoice-meta-no { font-weight: bold; color: {{ $brandDark }}; font-size: 10.5pt; margin-bottom: 3px; }
        .items-table { width: 100%; margin-bottom: 22px; border: 1px solid {{ $brandColor }}; }
        .items-table th {
            background-color: {{ $headerBgTint }};
            color: {{ $brandColor }};
            font-size: 9.5pt;
            font-weight: bold;
            padding: 9px 8px;
            text-align: center;
            border: 1px solid {{ $brandColor }};
        }
        .items-table td {
            border: 1px solid {{ $brandColor }};
            padding: 9px 8px;
            font-size: 9.5pt;
            color: #10202C;
            vertical-align: middle;
        }
        .spacer-row td { height: 28px; padding: 0; }
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .summary-section { width: 100%; margin-top: 8px; }
        .payment-line { font-size: 9.6pt; color: #10202C; margin-bottom: 3px; }
        .note-line {
            margin-top: 8px;
            padding-left: 8px;
            border-left: 2.5px solid {{ $brandColor }};
            font-size: 9.2pt;
            color: #526A7B;
        }
        .totals-table { width: 100%; }
        .totals-table td { padding: 4px 0; font-size: 10pt; color: #526A7B; }
        .grand-total td {
            border-top: 1.5px solid {{ $brandColor }};
            padding-top: 8px;
            font-size: 12pt;
            font-weight: bold;
            color: {{ $brandDark }};
        }
        .thank-you {
            @if(!$isBn)
                font-family: segoesc, cursive;
                font-size: 22pt;
            @else
                font-style: italic;
                font-size: 21pt;
            @endif
            font-weight: bold;
            color: {{ $brandColor }};
            text-align: right;
            margin-top: 18px;
        }
        .sig-table { width: 100%; }
        .sig-box {
            width: 36%;
            border-top: 1px solid {{ $brandColor }};
            padding-top: 5px;
            text-align: center;
            font-size: 9pt;
            color: #526A7B;
        }
        .sig-name { color: #10202C; font-weight: bold; font-size: 9.5pt; margin-top: 2px; }
        .footer-note { text-align: center; font-size: 8.2pt; color: #6C8292; margin-top: 10px; }
    </style>
</head>
<body>
    <htmlpagefooter name="memoFooter">
        <table class="sig-table">
            <tr>
                <td class="sig-box">
                    {{ $t('Client Signature', 'গ্রাহকের স্বাক্ষর') }}
                    <div class="sig-name">{{ $depot->owner_name ?: $depot->name }}</div>
                </td>
                <td style="width:28%; border:none;"></td>
                <td class="sig-box">
                    {{ $t('Authorized By', 'অনুমোদিত স্বাক্ষর') }}
                    <div class="sig-name">{{ $approvedBy ?: 'Torvexpos Admin' }}</div>
                </td>
            </tr>
        </table>
        <div class="footer-note">
            {{ $t('Depot auto-locks at 12:00 AM after expiry date unless renewed.', 'মেয়াদ শেষের পর নবায়ন না করলে রাত ১২:০০ টায় ডিপো অটো-লক হয়ে যাবে।') }}
        </div>
    </htmlpagefooter>

    <table class="top-header">
        <tr>
            <td style="vertical-align:top; border:none;">
                <div class="invoice-title">{{ $invoiceHeading }}</div>
                @php
                    $subtitleWords = preg_split('/\s+/', trim($contractSubtitle));
                    $gradPalette = ['#1F303C', '#2E4352', '#3C6B79', '#459A8B'];
                @endphp
                <div class="contract-tag">
                    @foreach($subtitleWords as $wIdx => $word)
                        <span style="color: {{ $gradPalette[$wIdx % count($gradPalette)] }};">{{ $word }}</span>@if(!$loop->last) @endif
                    @endforeach
                </div>
            </td>
            <td class="logo-box" style="border:none;">
                @if(!empty($logoDataUri))
                    <img src="{{ $logoDataUri }}" alt="Torvexpos" class="logo-img" />
                @endif
               
            </td>
        </tr>
    </table>

    <table class="meta-section">
        <tr>
            <td style="width:60%; vertical-align:top; border:none;">
                <div class="section-heading">{{ $t('BILLED TO:', 'গ্রাহকের তথ্য:') }}</div>
                <div class="client-name">{{ $depot->name }}</div>
                @if($depot->owner_name)
                    <div class="client-line">{{ $depot->owner_name }}</div>
                @endif
                @if($depot->phone)
                    <div class="client-line">{{ $bnNum($depot->phone) }}</div>
                @endif
                @if($depot->address)
                    <div class="client-line">{{ $depot->address }}</div>
                @endif
            </td>
            <td class="invoice-meta" style="width:40%; border:none;">
                <div class="invoice-meta-no">{{ $t('Invoice No,', 'ইনভয়েস নং,') }} #{{ $bnNum($invoiceNo) }}</div>
                <div>{{ $d($payment->payment_date, 'd F Y') }}</div>
            </td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width:22%;">{{ $t('Item', 'প্যাকেজ') }}</th>
                <th style="width:34%;">{{ $t('Description', 'বিবরণ') }}</th>
                <th style="width:15%;">{{ $t('Duration', 'সময়কাল') }}</th>
                <th style="width:14%;">{{ $t('Rate', 'মাসিক রেট') }}</th>
                <th style="width:15%;">{{ $t('Total', 'মোট') }}</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="text-left"><strong>{{ $packageName }}</strong></td>
                <td class="text-left">
                    {{ $isInitial
                        ? $t('Depot Opening Subscription Fee', 'ডিপো ওপেনিং সাবস্ক্রিপশন ফি')
                        : $t('Depot Contract Renewal Fee', 'ডিপো চুক্তি নবায়ন সাবস্ক্রিপশন ফি') }}
                </td>
                <td class="text-center">
                    {{ $n($payment->months_covered, 2) }} {{ $t('mo', 'মাস') }}
                    <div style="font-size:8.2pt; color:#526A7B;">
                        ({{ $bnNum((int) $payment->days_covered) }} {{ $t('days', 'দিন') }})
                    </div>
                </td>
                <td class="text-right">৳{{ $n($monthlyRate, 2) }}</td>
                <td class="text-right"><strong>৳{{ $n($payment->amount, 2) }}</strong></td>
            </tr>
            <tr>
                <td class="text-left" style="color:#526A7B;">{{ $t('Contract Period', 'চুক্তির মেয়াদ') }}</td>
                <td colspan="4" class="text-left">
                    {{ $t('Previous Expiry:', 'পূর্ববর্তী মেয়াদ:') }}
                    <strong>{{ $payment->previous_expiry_date ? $d($payment->previous_expiry_date, 'd F Y') : $t('— (New Contract)', '— (নতুন চুক্তি)') }}</strong>
                    &nbsp;&rarr;&nbsp;
                    {{ $t('New Expiry:', 'নতুন মেয়াদ শেষ:') }}
                    <strong style="color:#15803D;">{{ $d($payment->new_expiry_date, 'd F Y') }}</strong>
                    <span style="font-size:8.5pt; color:#526A7B;">
                        {{ $t('(valid until 11:59 PM)', '(রাত ১১:৫৯ পর্যন্ত বৈধ)') }}
                    </span>
                </td>
            </tr>
       
        </tbody>
    </table>

    <table class="summary-section">
        <tr>
            <td style="width:55%; vertical-align:top; padding-right:16px; border:none;">
                <div class="section-heading">{{ $t('Payment Info:', 'পেমেন্টের তথ্য:') }}</div>
                <div class="payment-line">{{ $t('Platform:', 'সফটওয়্যার:') }} <strong>Torvexpos Multi-Depot ERP</strong></div>
                <div class="payment-line">{{ $t('Method:', 'পেমেন্ট পদ্ধতি:') }} {{ $methodLabel }}</div>
                <div class="payment-line">{{ $t('Paid Date:', 'পেমেন্ট তারিখ:') }} {{ $d($payment->payment_date, 'd F Y') }}</div>
                <div class="payment-line">{{ $t('Expires On:', 'মেয়াদ উত্তীর্ণ:') }} {{ $d($payment->new_expiry_date, 'd F Y') }}</div>
                @if($payment->note)
                    <table style="width:100%; margin-top:8px; border-collapse:collapse;">
                        <tr>
                            <td style="border:none; border-left:2.5px solid #3B6E8C; padding:2px 0 2px 8px; font-size:9.2pt; color:#526A7B;">
                                <strong>{{ $t('Note:', 'নোট:') }}</strong> {{ $payment->note }}
                            </td>
                        </tr>
                    </table>
                @endif
            </td>
            <td style="width:45%; vertical-align:top; border:none;">
                <table class="totals-table">
                    <tr>
                        <td class="text-left" style="border:none;">{{ $t('Sub Total:', 'সাব টোটাল:') }}</td>
                        <td class="text-right" style="border:none;">৳{{ $n($payment->amount, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="text-left" style="border:none;">{{ $t('Tax / Fee (0%):', 'ভ্যাট / চার্জ:') }}</td>
                        <td class="text-right" style="border:none;">৳{{ $n(0, 2) }}</td>
                    </tr>
                    <tr class="grand-total">
                        <td class="text-left">{{ $t('Total:', 'মোট পরিশোধ:') }}</td>
                        <td class="text-right">৳{{ $n($payment->amount, 2) }}</td>
                    </tr>
                </table>
                <div class="thank-you">{{ $t('Thank You', 'ধন্যবাদ') }}</div>
            </td>
        </tr>
    </table>
</body>
</html>
