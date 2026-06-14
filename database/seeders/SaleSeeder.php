<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SalesItem;
use App\Models\SalesReturn;
use App\Models\SalesReturnItem;
use App\Models\CustomerLedger;
use Carbon\Carbon;

class SaleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $depots = Depot::all();

        if ($depots->isEmpty()) {
            $this->command->warn('No depots found. Please run UserSeeder first.');
            return;
        }

        // Global counters for invoice numbers (sale and return)
        $globalSaleCounter = 1;
        $globalReturnCounter = 1;

        // Helper: sale invoice no = yymmdd + 6-digit zero‑padded (e.g., 260105000001)
        $getSaleInvoiceNo = function ($date) use (&$globalSaleCounter) {
            $datePart = $date->format('ymd');
            $invoiceNo = $datePart . str_pad($globalSaleCounter, 6, '0', STR_PAD_LEFT);
            $globalSaleCounter++;
            return $invoiceNo;
        };

        // Helper: return invoice no = 6-digit zero‑padded + ddmmyy (e.g., 000001050126)
        $getReturnInvoiceNo = function ($date) use (&$globalReturnCounter) {
            $datePart = $date->format('dmy');
            $returnNo = str_pad($globalReturnCounter, 6, '0', STR_PAD_LEFT) . $datePart;
            $globalReturnCounter++;
            return $returnNo;
        };

        // Months: January to May 2026
        $months = [
            1 => Carbon::create(2026, 1, 1),
            2 => Carbon::create(2026, 2, 1),
            3 => Carbon::create(2026, 3, 1),
            4 => Carbon::create(2026, 4, 1),
            5 => Carbon::create(2026, 5, 1),
        ];

        foreach ($depots as $depot) {
            // Get all customers for this depot
            $customers = Customer::where('depot_id', $depot->id)->get();

            if ($customers->isEmpty()) {
                $this->command->warn("No customers for depot {$depot->id}. Skipping.");
                continue;
            }

            // Get all products for this depot (available for sale)
            $allProducts = Product::where('depot_id', $depot->id)->get();

            if ($allProducts->isEmpty()) {
                $this->command->warn("No products for depot {$depot->id}. Skipping.");
                continue;
            }

            foreach ($customers as $customer) {
                foreach ($months as $monthIndex => $monthStart) {
                    // Sale date: 10th of the month
                    $saleDate = $monthStart->copy()->day(10);
                    // Return date: 25th of the same month
                    $returnDate = $monthStart->copy()->day(25);

                    // Select ~80% of all products for this sale
                    $selectedProducts = $allProducts->random(max(1, (int)($allProducts->count() * 0.8)));

                    $items = [];
                    $saleSubtotal = 0;

                    foreach ($selectedProducts as $product) {
                        // Random cartons 1–10, then convert to pieces
                        $cartons = rand(1, 10);
                        $pieceQty = $cartons * $product->pcs_per_carton;

                        // Use sale price per piece from product
                        $piecePrice = $product->sale_price_small_unit;
                        $totalPrice = $pieceQty * $piecePrice;

                        $items[] = [
                            'product_id'   => $product->id,
                            'piece_qty'    => $pieceQty,
                            'piece_price'  => $piecePrice,
                            'total_price'  => $totalPrice,
                            'cartons'      => $cartons,
                        ];
                        $saleSubtotal += $totalPrice;
                    }

                    // Random discount 0–5%
                    $discountPercent = rand(0, 5);
                    $discountAmount = ($saleSubtotal * $discountPercent) / 100;
                    $totalAmount = $saleSubtotal - $discountAmount;

                    // For simplicity, paid_amount = 0 (customer will pay via separate payments)
                    $paidAmount = 0;
                    $dueAmount = $totalAmount;

                    // Create sale
                    $saleInvoiceNo = $getSaleInvoiceNo($saleDate);
                    $sale = Sale::create([
                        'depot_id'         => $depot->id,
                        'customer_id'      => $customer->id,
                        'invoice_no'       => $saleInvoiceNo,
                        'date'             => $saleDate->toDateString(),
                        'subtotal_amount'  => round($saleSubtotal, 2),
                        'discount_percent' => $discountPercent,
                        'discount_amount'  => round($discountAmount, 2),
                        'total_amount'     => round($totalAmount, 2),
                        'paid_amount'      => $paidAmount,
                        'due_amount'       => round($dueAmount, 2),
                        'note'             => "Auto sale for " . $saleDate->format('F Y'),
                    ]);

                    // Create sale items and update stock
                    foreach ($items as $item) {
                        SalesItem::create([
                            'sale_id'      => $sale->id,
                            'product_id'   => $item['product_id'],
                            'quantity'     => $item['piece_qty'],
                            'free_quantity' => 0,
                            'unit_price'   => $item['piece_price'],
                            'discount_amount' => 0,
                            'net_unit_price' => $item['piece_price'],
                            'total_price'  => $item['total_price'],
                        ]);


                        Product::where('id', $item['product_id'])->decrement('stock_in_pcs', $item['piece_qty']);
                    }

                    CustomerLedger::create([
                        'depot_id'     => $depot->id,
                        'customer_id'  => $customer->id,
                        'type'         => 'Sale',
                        'reference_no' => $saleInvoiceNo,
                        'date'         => $saleDate->toDateString(),
                        'debit'        => round($totalAmount, 2),
                        'credit'       => $paidAmount,
                    ]);


                    $returnItems = [];
                    $returnTotal = 0;

                    foreach ($items as $item) {

                        $returnPieces = max(1, (int)round($item['piece_qty'] * 0.02));
                        if ($returnPieces > $item['piece_qty']) $returnPieces = $item['piece_qty'];

                        $unitPrice = $item['piece_price'];
                        $totalPrice = $returnPieces * $unitPrice;

                        $returnItems[] = [
                            'product_id'   => $item['product_id'],
                            'quantity'     => $returnPieces,
                            'unit_price'   => $unitPrice,
                            'total_price'  => $totalPrice,
                            'sale_item_id' => null,
                        ];
                        $returnTotal += $totalPrice;
                    }

                    if (!empty($returnItems)) {
                        $returnInvoiceNo = $getReturnInvoiceNo($returnDate);
                        $salesReturn = SalesReturn::create([
                            'sale_id'           => $sale->id,
                            'depot_id'          => $depot->id,
                            'customer_id'       => $customer->id,
                            'return_invoice_no' => $returnInvoiceNo,
                            'date'              => $returnDate->toDateString(),
                            'total_amount'      => round($returnTotal, 2),
                            'note'              => "Auto return for sale {$saleInvoiceNo}",
                            'approved_by'       => null,
                        ]);


                        $saleItemsMap = [];
                        foreach ($sale->items as $saleItem) {
                            $saleItemsMap[$saleItem->product_id] = $saleItem->id;
                        }

                        foreach ($returnItems as $retItem) {
                            $saleItemId = $saleItemsMap[$retItem['product_id']] ?? null;
                            if (!$saleItemId) {
                                continue;
                            }
                            SalesReturnItem::create([
                                'sales_return_id' => $salesReturn->id,
                                'sale_item_id'    => $saleItemId,
                                'product_id'      => $retItem['product_id'],
                                'quantity'        => $retItem['quantity'],
                                'unit_price'      => $retItem['unit_price'],
                                'total_price'     => $retItem['total_price'],
                            ]);


                            Product::where('id', $retItem['product_id'])->increment('stock_in_pcs', $retItem['quantity']);
                        }


                        CustomerLedger::create([
                            'depot_id'     => $depot->id,
                            'customer_id'  => $customer->id,
                            'type'         => 'Sales Return',
                            'reference_no' => $returnInvoiceNo,
                            'date'         => $returnDate->toDateString(),
                            'debit'        => 0,
                            'credit'       => round($returnTotal, 2),
                        ]);
                    }
                }
            }
        }

        $this->command->info('Sales and sales returns seeded successfully.');
    }
}
