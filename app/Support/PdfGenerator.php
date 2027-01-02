<?php

namespace App\Support;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;
use Mpdf\Output\Destination;

class PdfGenerator
{
    public const BN_DIGITS = [
        '0' => '০', '1' => '১', '2' => '২', '3' => '৩', '4' => '৪',
        '5' => '৫', '6' => '৬', '7' => '৭', '8' => '৮', '9' => '৯',
    ];

    public const BN_MONTHS = [
        1 => 'জানুয়ারি', 2 => 'ফেব্রুয়ারি', 3 => 'মার্চ', 4 => 'এপ্রিল',
        5 => 'মে', 6 => 'জুন', 7 => 'জুলাই', 8 => 'আগস্ট',
        9 => 'সেপ্টেম্বর', 10 => 'অক্টোবর', 11 => 'নভেম্বর', 12 => 'ডিসেম্বর',
    ];

    public const BN_MONTHS_SHORT = [
        1 => 'জানু', 2 => 'ফেব্রু', 3 => 'মার্চ', 4 => 'এপ্রিল',
        5 => 'মে', 6 => 'জুন', 7 => 'জুলাই', 8 => 'আগস্ট',
        9 => 'সেপ্টে', 10 => 'অক্টো', 11 => 'নভে', 12 => 'ডিসে',
    ];

    public static function resolveLang(?Request $request = null): string
    {
        $request = $request ?? request();
        $raw = $request?->query('lang')
            ?? $request?->header('X-App-Lang')
            ?? $request?->cookie('torvexpos_lang')
            ?? ($_COOKIE['torvexpos_lang'] ?? 'en');

        return strtolower(trim((string) $raw)) === 'bn' ? 'bn' : 'en';
    }

    public static function toBnDigits($value): string
    {
        return strtr((string) $value, self::BN_DIGITS);
    }

    public static function formatNumber($value, int $decimals = 2, bool $isBn = false): string
    {
        $formatted = number_format((float) $value, $decimals);
        return $isBn ? self::toBnDigits($formatted) : $formatted;
    }

    public static function formatDate($date, string $format = 'd-m-Y', bool $isBn = false): string
    {
        if (!$date) {
            return '';
        }
        $c = Carbon::parse($date);
        if (!$isBn) {
            return $c->format($format);
        }

        if ($format === 'd F Y') {
            return self::toBnDigits($c->format('d')) . ' ' . (self::BN_MONTHS[(int) $c->format('n')] ?? '') . ' ' . self::toBnDigits($c->format('Y'));
        }
        if ($format === 'd-M-Y h:i A' || $format === 'd-m-Y h:i A') {
            return self::toBnDigits($c->format('d')) . '-' . (self::BN_MONTHS_SHORT[(int) $c->format('n')] ?? '') . '-' . self::toBnDigits($c->format('Y')) . ' ' . self::toBnDigits($c->format('h:i')) . ' ' . ($c->format('A') === 'AM' ? 'AM' : 'PM');
        }
        if ($format === 'd-M-Y') {
            return self::toBnDigits($c->format('d')) . '-' . (self::BN_MONTHS_SHORT[(int) $c->format('n')] ?? '') . '-' . self::toBnDigits($c->format('Y'));
        }

        return self::toBnDigits($c->format($format));
    }

    public static function formatMonthYear(string $monthStr, bool $isBn = false): string
    {
        $c = Carbon::createFromFormat('Y-m', $monthStr);
        if (!$isBn) {
            return $c->format('F Y');
        }
        return (self::BN_MONTHS[(int) $c->format('n')] ?? $c->format('F')) . ' ' . self::toBnDigits($c->format('Y'));
    }

    public static function translateValue(?string $value, bool $isBn = false): string
    {
        if ($value === null || $value === '' || !$isBn) {
            return (string) ($value ?? '');
        }

        $map = [
            'cash' => 'নগদ',
            'hand cash' => 'হ্যান্ড ক্যাশ',
            'bank' => 'ব্যাংক',
            'online' => 'মোবাইল ব্যাংক',
            'online bank' => 'অনলাইন ব্যাংক',
            'mobile bank' => 'মোবাইল ব্যাংক',
            'cheque' => 'চেক',
            'card' => 'কার্ড',
            'discount' => 'কমিশন',
            'gift' => 'উপহার',
            'other' => 'অন্যান্য',
            'bkash' => 'বিকাশ',
            'nagad' => 'নগদ (MFS)',
            'rocket' => 'রকেট',
            'payment' => 'পেমেন্ট',
            'collection' => 'কালেকশন',
            'adjustment' => 'সমন্বয়',
            'sale' => 'বিক্রয়',
            'sales' => 'বিক্রয়',
            'sales return' => 'বিক্রয় ফেরত',
            'sales bonus' => 'বিক্রয় বোনাস',
            'purchase' => 'ক্রয়',
            'purchase return' => 'ক্রয় ফেরত',
            'purchase bonus' => 'ক্রয় বোনাস',
            'return' => 'রিটার্ন',
            'damage' => 'ড্যামেজ',
            'pcs' => 'পিস',
            'pc' => 'পিস',
            'ctn' => 'কার্টন',
            'carton' => 'কার্টন',
            'box' => 'বক্স',
            'bag' => 'বস্তা',
            'kg' => 'কেজি',
            'ltr' => 'লিটার',
            'liter' => 'লিটার',
            'doz' => 'ডজন',
            'dozen' => 'ডজন',
            'customer' => 'কাস্টমার',
            'supplier' => 'সাপ্লায়ার',
            'employee' => 'কর্মচারী',
            'loan' => 'লোন',
            'private investor' => 'প্রাইভেট ইনভেস্টর',
            'bank loan' => 'ব্যাংক লোন',
            'personal' => 'ব্যক্তিগত',
            'n/a' => 'প্রযোজ্য নয়',
            'all' => 'সব',
            'system' => 'সিস্টেম',
            'walk-in' => 'সাধারণ কাস্টমার',
            'income' => 'আয়',
            'expense' => 'ব্যয়',
            'salary' => 'বেতন',
            'advance' => 'অগ্রিম',
            'bonus' => 'বোনাস',
            'ta-da' => 'টিএ-ডিএ',
            'stock-summary' => 'স্টক সামারি',
            'low-stock' => 'লো স্টক',
            'non-moving' => 'নন-মুভিং স্টক',
            'out-of-stock' => 'স্টক শেষ',
            'stock-price-list' => 'স্টক প্রাইস লিস্ট',
            'buy-price' => 'ক্রয় মূল্য তালিকা',
            'sale-price' => 'বিক্রয় মূল্য তালিকা',
            'master-price-list' => 'মাস্টার প্রাইস লিস্ট',
            'profit-margin' => 'লাভের মার্জিন',
            'debit (sale / due)' => 'ডেবিট (বিক্রয় / বাকি)',
            'credit (collection)' => 'ক্রেডিট (কালেকশন)',
            'debit (payment)' => 'ডেবিট (পেমেন্ট)',
            'credit (purchase)' => 'ক্রেডিট (ক্রয়)',
            'debit (salary paid)' => 'ডেবিট (বেতন পরিশোধ)',
            'credit (salary generated)' => 'ক্রেডিট (বেতন ধার্য)',
            'debit (interest)' => 'ডেবিট (সুদ)',
            'credit (payment)' => 'ক্রেডিট (পরিশোধ)',
            'loan payment' => 'লোন পরিশোধ',
            'stock summary report' => 'স্টক সামারি রিপোর্ট',
            'low stock report' => 'লো স্টক রিপোর্ট',
            'non-moving stock report' => 'নন-মুভিং স্টক রিপোর্ট',
            'out of stock report' => 'স্টক শেষ রিপোর্ট',
            'stock price list' => 'স্টক প্রাইস লিস্ট',
            'buy price list' => 'ক্রয় মূল্য তালিকা',
            'sale price list' => 'বিক্রয় মূল্য তালিকা',
            'master price list' => 'মাস্টার প্রাইস লিস্ট',
            'profit margin report' => 'লাভের মার্জিন রিপোর্ট',
        ];

        $lower = strtolower(trim($value));
        if (isset($map[$lower])) {
            return $map[$lower];
        }

        return $value;
    }

    private const BN_ONES = [
        0 => 'শূন্য', 1 => 'এক', 2 => 'দুই', 3 => 'তিন', 4 => 'চার',
        5 => 'পাঁচ', 6 => 'ছয়', 7 => 'সাত', 8 => 'আট', 9 => 'নয়',
        10 => 'দশ', 11 => 'এগারো', 12 => 'বারো', 13 => 'তেরো', 14 => 'চৌদ্দ',
        15 => 'পনেরো', 16 => 'ষোলো', 17 => 'সতেরো', 18 => 'আঠারো', 19 => 'উনিশ',
        20 => 'বিশ', 21 => 'একুশ', 22 => 'বাইশ', 23 => 'তেইশ', 24 => 'চব্বিশ',
        25 => 'পঁচিশ', 26 => 'ছাব্বিশ', 27 => 'সাতাশ', 28 => 'আটাশ', 29 => 'উনত্রিশ',
        30 => 'ত্রিশ', 31 => 'একত্রিশ', 32 => 'বত্রিশ', 33 => 'তেত্রিশ', 34 => 'চৌত্রিশ',
        35 => 'পঁয়ত্রিশ', 36 => 'ছত্রিশ', 37 => 'সাঁইত্রিশ', 38 => 'আটত্রিশ', 39 => 'উনচল্লিশ',
        40 => 'চল্লিশ', 41 => 'একচল্লিশ', 42 => 'বিয়াল্লিশ', 43 => 'তেতাল্লিশ', 44 => 'চুয়াল্লিশ',
        45 => 'পঁয়তাল্লিশ', 46 => 'ছেচল্লিশ', 47 => 'সাতচল্লিশ', 48 => 'আটচল্লিশ', 49 => 'উনপঞ্চাশ',
        50 => 'পঞ্চাশ', 51 => 'একান্ন', 52 => 'বাহান্ন', 53 => 'তিপ্পান্ন', 54 => 'চুয়ান্ন',
        55 => 'পঞ্চান্ন', 56 => 'ছাপ্পান্ন', 57 => 'সাতান্ন', 58 => 'আটান্ন', 59 => 'উনষাট',
        60 => 'ষাট', 61 => 'একষট্টি', 62 => 'বাষট্টি', 63 => 'তেষট্টি', 64 => 'চৌষট্টি',
        65 => 'পঁয়ষট্টি', 66 => 'ছেষট্টি', 67 => 'সাতষট্টি', 68 => 'আটষট্টি', 69 => 'উনসত্তর',
        70 => 'সত্তর', 71 => 'একাত্তর', 72 => 'বাহাত্তর', 73 => 'তিয়াত্তর', 74 => 'চুয়াত্তর',
        75 => 'পঁচাত্তর', 76 => 'ছিয়াত্তর', 77 => 'সাতাত্তর', 78 => 'আটাত্তর', 79 => 'উনাশি',
        80 => 'আশি', 81 => 'একাশি', 82 => 'বিরাশি', 83 => 'তিরাশি', 84 => 'চুরাশি',
        85 => 'পঁচাশি', 86 => 'ছিয়াশি', 87 => 'সাতাশি', 88 => 'আটাশি', 89 => 'উননব্বই',
        90 => 'নব্বই', 91 => 'একানব্বই', 92 => 'বিরানব্বই', 93 => 'তিরানব্বই', 94 => 'চুরানব্বই',
        95 => 'পঁচানব্বই', 96 => 'ছিয়ানব্বই', 97 => 'সাতানব্বই', 98 => 'আটানব্বই', 99 => 'নিরানব্বই',
    ];

    public static function numberToBanglaWords(int $number): string
    {
        if ($number === 0) {
            return self::BN_ONES[0];
        }

        if ($number < 0) {
            return 'ঋণাত্মক ' . self::numberToBanglaWords(abs($number));
        }

        $parts = [];

        if ($number >= 10000000) {
            $crores = intdiv($number, 10000000);
            $parts[] = self::numberToBanglaWords($crores) . ' কোটি';
            $number %= 10000000;
        }

        if ($number >= 100000) {
            $lakhs = intdiv($number, 100000);
            $parts[] = self::BN_ONES[$lakhs] . ' লক্ষ';
            $number %= 100000;
        }

        if ($number >= 1000) {
            $thousands = intdiv($number, 1000);
            $parts[] = self::BN_ONES[$thousands] . ' হাজার';
            $number %= 1000;
        }

        if ($number >= 100) {
            $hundreds = intdiv($number, 100);
            $parts[] = self::BN_ONES[$hundreds] . ' শত';
            $number %= 100;
        }

        if ($number > 0) {
            $parts[] = self::BN_ONES[$number];
        }

        return implode(' ', $parts);
    }

    public static function amountInWords(float $amount, bool $isBn = false): string
    {
        if ($isBn) {
            $isNegative = $amount < 0;
            $rounded = round(abs($amount), 2);
            $taka = (int) floor($rounded);
            $paisa = (int) round(($rounded - $taka) * 100);

            if ($paisa >= 100) {
                $taka++;
                $paisa = 0;
            }

            $prefix = $isNegative ? 'ঋণাত্মক ' : '';
            $text = $prefix . self::numberToBanglaWords($taka) . ' টাকা';

            if ($paisa > 0) {
                $text .= ' ' . self::numberToBanglaWords($paisa) . ' পয়সা';
            }

            return $text . ' মাত্র।';
        }

        if (class_exists(\NumberFormatter::class)) {
            $formatter = new \NumberFormatter('en', \NumberFormatter::SPELLOUT);
            return ucwords((string) $formatter->format($amount)) . ' Taka Only.';
        }

        return number_format($amount, 2) . ' Taka Only.';
    }

    private static function fetchDepotLogoPath(int $depotId): ?string
    {
        if ($depotId <= 0) {
            return null;
        }

        try {
            if (!\Illuminate\Support\Facades\Schema::hasColumn('depots', 'logo')) {
                return null;
            }
            return \App\Models\Depot::where('id', $depotId)->value('logo');
        } catch (\Throwable) {
            return null;
        }
    }

    private static function optimizeLogoBytesForPdf(string $fullPath, string $ext, string $rawBytes): ?string
    {
        $mimeMap = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'gif' => 'image/gif',
        ];

        // Keep already-compact non-webp logos untouched
        if ($ext !== 'webp' && strlen($rawBytes) <= 102400) {
            $info = @getimagesize($fullPath);
            if ($info && ($info[0] ?? 0) <= 400 && ($info[1] ?? 0) <= 400) {
                return isset($mimeMap[$ext])
                    ? 'data:' . $mimeMap[$ext] . ';base64,' . base64_encode($rawBytes)
                    : null;
            }
        }

        // Downscale oversized logos (e.g. 2331x1792 PNGs) to max 300px to avoid mPDF memory/PCRE bloat
        if (function_exists('imagepng')) {
            $src = match ($ext) {
                'png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($fullPath) : false,
                'jpg', 'jpeg' => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($fullPath) : false,
                'gif' => function_exists('imagecreatefromgif') ? @imagecreatefromgif($fullPath) : false,
                'webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($fullPath) : false,
                default => false,
            };

            if ($src !== false) {
                $origW = imagesx($src);
                $origH = imagesy($src);
                $maxDim = 300;
                if ($origW > 0 && $origH > 0) {
                    $scale = min(1.0, $maxDim / max($origW, $origH));
                    $newW = max(1, (int) round($origW * $scale));
                    $newH = max(1, (int) round($origH * $scale));

                    $dst = imagecreatetruecolor($newW, $newH);
                    imagealphablending($dst, false);
                    imagesavealpha($dst, true);
                    $transparent = imagecolorallocatealpha($dst, 255, 255, 255, 127);
                    imagefilledrectangle($dst, 0, 0, $newW, $newH, $transparent);
                    imagecopyresampled($dst, $src, 0, 0, 0, 0, $newW, $newH, $origW, $origH);

                    ob_start();
                    $ok = imagepng($dst, null, 6);
                    $pngBytes = ob_get_clean();

                    imagedestroy($dst);
                    imagedestroy($src);

                    if ($ok && is_string($pngBytes) && $pngBytes !== '') {
                        return 'data:image/png;base64,' . base64_encode($pngBytes);
                    }
                } else {
                    imagedestroy($src);
                }
            }
        }

        return isset($mimeMap[$ext])
            ? 'data:' . $mimeMap[$ext] . ';base64,' . base64_encode($rawBytes)
            : null;
    }

    /**
     * Resolve base64 logo data URI for PDF templates.
     * - When $useWebsiteLogo is true (e.g. Super Admin subscription/renewal memos),
     *   always return the Torvexpos website brand logo.
     * - Otherwise return the specified depot's uploaded brand logo (validated strictly
     *   inside public/uploads/depot-logos), falling back to the website brand logo.
     */
    public static function resolveBrandLogoDataUri($depot = null, bool $useWebsiteLogo = false): ?string
    {
        if (!$useWebsiteLogo) {
            $logoRel = null;

            if (is_int($depot) || (is_string($depot) && ctype_digit($depot))) {
                $logoRel = self::fetchDepotLogoPath((int) $depot);
            } elseif (is_object($depot)) {
                $hasLogoProp = ($depot instanceof \Illuminate\Database\Eloquent\Model)
                    ? array_key_exists('logo', $depot->getAttributes())
                    : property_exists($depot, 'logo');

                if ($hasLogoProp) {
                    $logoRel = $depot->logo;
                } elseif (isset($depot->id) && (int) $depot->id > 0) {
                    $logoRel = self::fetchDepotLogoPath((int) $depot->id);
                }
            } elseif (is_array($depot)) {
                if (array_key_exists('logo', $depot)) {
                    $logoRel = $depot['logo'];
                } elseif (isset($depot['id']) && (int) $depot['id'] > 0) {
                    $logoRel = self::fetchDepotLogoPath((int) $depot['id']);
                }
            }

            if (is_string($logoRel) && trim($logoRel) !== '') {
                $normalized = ltrim(str_replace('\\', '/', trim($logoRel)), '/');
                if (
                    str_starts_with($normalized, 'uploads/depot-logos/') &&
                    !str_contains($normalized, '..') &&
                    !str_contains($normalized, "\0")
                ) {
                    $baseDir = realpath(public_path('uploads/depot-logos'));
                    $fullPath = realpath(public_path($normalized));
                    if (
                        $baseDir !== false &&
                        $fullPath !== false &&
                        str_starts_with($fullPath, $baseDir . DIRECTORY_SEPARATOR) &&
                        is_file($fullPath)
                    ) {
                        $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
                        $rawBytes = @file_get_contents($fullPath);
                        if ($rawBytes !== false && $rawBytes !== '') {
                            $optimized = self::optimizeLogoBytesForPdf($fullPath, $ext, $rawBytes);
                            if ($optimized !== null) {
                                return $optimized;
                            }
                        }
                    }
                }
            }
        }

        $websiteLogoPath = public_path('favicon/android-chrome-192x192.png');
        if (is_file($websiteLogoPath)) {
            $bytes = @file_get_contents($websiteLogoPath);
            if ($bytes !== false && $bytes !== '') {
                return 'data:image/png;base64,' . base64_encode($bytes);
            }
        }

        return null;
    }

    public static function makeMpdf(
        string $format = 'A4',
        string $orientation = 'P',
        string $lang = 'en',
        array $margins = []
    ): Mpdf {
        $tempDir = storage_path('app/mpdf-temp');
        if (!is_dir($tempDir)) {
            @mkdir($tempDir, 0775, true);
        }

        $defaultConfig = (new ConfigVariables())->getDefaults();
        $fontDirs = $defaultConfig['fontDir'];

        $defaultFontConfig = (new FontVariables())->getDefaults();
        $fontData = $defaultFontConfig['fontdata'];

        $customFontDir = public_path('fonts');
        if (is_dir($customFontDir)) {
            $fontDirs[] = $customFontDir;
        }

        if (is_file($customFontDir . DIRECTORY_SEPARATOR . 'kalpurush.ttf')) {
            $fontData['kalpurush'] = [
                'R' => 'kalpurush.ttf',
                'B' => 'kalpurush.ttf',
                'I' => 'kalpurush.ttf',
                'BI' => 'kalpurush.ttf',
                'useOTL' => 0xFF,
                'useKashida' => 75,
            ];
            // mPDF's LanguageToFont maps 'bn'/'ben' to 'freeserif' when autoLangToFont=true.
            // FreeSerifBold lacks Bengali glyphs (rendering bold Bengali as tofu boxes).
            // Route 'freeserif' to Kalpurush so both Regular and Bold Bengali render cleanly
            // in Bengali PDFs and mixed-language English PDFs without modifying vendor files.
            $fontData['freeserif'] = $fontData['kalpurush'];
        }

        if (is_file($customFontDir . DIRECTORY_SEPARATOR . 'arial.ttf')) {
            $fontData['arial'] = [
                'R' => 'arial.ttf',
                'B' => is_file($customFontDir . DIRECTORY_SEPARATOR . 'arialbd.ttf') ? 'arialbd.ttf' : 'arial.ttf',
                'I' => is_file($customFontDir . DIRECTORY_SEPARATOR . 'ariali.ttf') ? 'ariali.ttf' : 'arial.ttf',
                'BI' => is_file($customFontDir . DIRECTORY_SEPARATOR . 'arialbi.ttf') ? 'arialbi.ttf' : 'arial.ttf',
            ];
        }

        if (is_file($customFontDir . DIRECTORY_SEPARATOR . 'segoesc.ttf')) {
            $fontData['segoesc'] = [
                'R' => 'segoesc.ttf',
                'B' => is_file($customFontDir . DIRECTORY_SEPARATOR . 'segoescb.ttf') ? 'segoescb.ttf' : 'segoesc.ttf',
                'I' => 'segoesc.ttf',
                'BI' => is_file($customFontDir . DIRECTORY_SEPARATOR . 'segoescb.ttf') ? 'segoescb.ttf' : 'segoesc.ttf',
            ];
        }

        $isBn = $lang === 'bn';
        $hasKalpurush = isset($fontData['kalpurush']);
        $hasArial = isset($fontData['arial']);

        $pageFormat = strtoupper($orientation) === 'L' ? "{$format}-L" : $format;

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => $pageFormat,
            'tempDir' => $tempDir,
            'fontDir' => $fontDirs,
            'fontdata' => $fontData,
            'default_font' => ($isBn && $hasKalpurush) ? 'kalpurush' : ($hasArial ? 'arial' : 'dejavusans'),
            'backupSubsFont' => ['dejavusans'],
            'useSubstitutions' => true,
            'margin_top' => $margins['top'] ?? 32,
            'margin_right' => $margins['right'] ?? 10,
            'margin_bottom' => $margins['bottom'] ?? 28,
            'margin_left' => $margins['left'] ?? 10,
            'margin_header' => $margins['header'] ?? 7,
            'margin_footer' => $margins['footer'] ?? 7,
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
            'baseScript' => 1,
            'autoArabic' => false,
            'autoVietnamese' => false,
            // Block SSRF and local file:// stream reads inside mPDF HTML rendering
            'whitelistStreamWrappers' => [],
        ]);

        $mpdf->SetDisplayMode('fullpage');
        return $mpdf;
    }

    public static function stream(
        string $view,
        array $data = [],
        string $filename = 'document.pdf',
        string $format = 'A4',
        string $orientation = 'P',
        array $margins = [],
        ?string $watermarkText = null,
        float $watermarkAlpha = 0.08,
        ?string $langOverride = null,
        ?string $watermarkImage = null
    ): Response {
        $lang = $langOverride ? (strtolower($langOverride) === 'bn' ? 'bn' : 'en') : self::resolveLang();
        $isBn = $lang === 'bn';

        $shared = [
            'pdfLang' => $lang,
            'isBn' => $isBn,
            't' => fn(string $en, string $bn) => $isBn ? $bn : $en,
            'n' => fn($value, int $decimals = 2) => self::formatNumber($value, $decimals, $isBn),
            'bnNum' => fn($value) => $isBn ? self::toBnDigits($value) : (string) $value,
            'd' => fn($date, string $fmt = 'd-m-Y') => self::formatDate($date, $fmt, $isBn),
            'tv' => fn(?string $val) => self::translateValue($val, $isBn),
            'words' => fn(float $amt) => self::amountInWords($amt, $isBn),
        ];

        $html = view($view, array_merge($shared, $data))->render();

        $mpdf = self::makeMpdf($format, $orientation, $lang, $margins);

        if ($watermarkImage !== null && is_file($watermarkImage)) {
            $mpdf->SetWatermarkImage($watermarkImage, $watermarkAlpha, [110, 110], 'P');
            $mpdf->showWatermarkImage = true;
        } elseif ($watermarkText !== null && trim($watermarkText) !== '') {
            $mpdf->SetWatermarkText($watermarkText, $watermarkAlpha);
            $mpdf->showWatermarkText = true;
            $mpdf->watermarkTextAlpha = $watermarkAlpha;
            $mpdf->watermark_font = is_file(public_path('fonts/kalpurush.ttf')) ? 'kalpurush' : 'dejavusans';
        }

        // Ensure large multi-month/yearly PDFs never hit PHP's default 1M pcre.backtrack_limit.
        if ((int) ini_get('pcre.backtrack_limit') < 10000000) {
            @ini_set('pcre.backtrack_limit', '10000000');
        }

        // Write HTML safely in chunks if huge (prevents pcre.backtrack_limit errors on big ledgers)
        if (strlen($html) > 400000 && str_contains($html, '<div class="page-break-chunk"')) {
            $parts = preg_split('/(?=<div class="page-break-chunk")/', $html);
            foreach ($parts as $part) {
                if ($part !== '') {
                    $mpdf->WriteHTML($part);
                }
            }
        } else {
            $mpdf->WriteHTML($html);
        }

        $safeFilename = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?: 'document.pdf';
        $pdfBytes = $mpdf->Output($safeFilename, Destination::STRING_RETURN);

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $safeFilename . '"',
            'Cache-Control' => 'private, max-age=0, must-revalidate',
        ]);
    }
}
