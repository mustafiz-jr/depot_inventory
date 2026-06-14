<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Supplier;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\PurchaseReturnItem;
use App\Models\SupplierLedger;
use Carbon\Carbon;

class PurchaseSeeder extends Seeder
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

        // Global counters for invoice numbers and reference numbers
        $globalInvoiceCounter = 1;
        $globalReturnCounter = 1;

        // Helper to generate purchase invoice no: ddmmyy + 6-digit zero-padded
        $getInvoiceNo = function ($date) use (&$globalInvoiceCounter) {
            $datePart = $date->format('dmy');
            $invoiceNo = $datePart . str_pad($globalInvoiceCounter, 6, '0', STR_PAD_LEFT);
            $globalInvoiceCounter++;
            return $invoiceNo;
        };

        // Helper to generate return invoice no: 6-digit zero-padded + ddmmyy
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
            // Get all suppliers for this depot
            $suppliers = Supplier::where('depot_id', $depot->id)->get();

            if ($suppliers->isEmpty()) {
                $this->command->warn("No suppliers for depot {$depot->id}. Skipping.");
                continue;
            }

            foreach ($suppliers as $supplier) {
                // Get all products for this supplier
                $products = Product::where('supplier_id', $supplier->id)
                    ->where('depot_id', $depot->id)
                    ->get();

                if ($products->isEmpty()) {
                    $this->command->warn("No products for supplier {$supplier->id}. Skipping.");
                    continue;
                }

                // For each month, create a purchase and a return
                foreach ($months as $month => $monthStart) {
                    // Purchase date: 5th of the month
                    $purchaseDate = $monthStart->copy()->day(5);
                    // Return date: 20th of the same month
                    $returnDate = $monthStart->copy()->day(20);

                    // Select ~80% of products for this purchase
                    $selectedProducts = $products->random(max(1, (int)($products->count() * 0.8)));

                    $items = [];
                    $purchaseSubtotal = 0;
                    $purchaseDiscount = 0;
                    $purchaseTotal = 0;

                    foreach ($selectedProducts as $product) {
                        // Random quantity between 1 and 10 cartons
                        $quantity = rand(1, 10);
                        $unitPrice = $product->buy_price_big_unit; // price per carton
                        $totalPrice = $quantity * $unitPrice;
                        $items[] = [
                            'product_id' => $product->id,
                            'quantity'   => $quantity,
                            'unit_price' => $unitPrice,
                            'total_price' => $totalPrice,
                        ];
                        $purchaseSubtotal += $totalPrice;
                    }

                    // Apply random discount 0-5%
                    $discountPercent = rand(0, 5);
                    $discountAmount = ($purchaseSubtotal * $discountPercent) / 100;
                    $purchaseTotal = $purchaseSubtotal - $discountAmount;

                    // Create purchase
                    $invoiceNo = $getInvoiceNo($purchaseDate);
                    $purchase = Purchase::create([
                        'depot_id'         => $depot->id,
                        'supplier_id'      => $supplier->id,
                        'invoice_no'       => $invoiceNo,
                        'date'             => $purchaseDate->toDateString(),
                        'subtotal_amount'  => round($purchaseSubtotal, 2),
                        'discount_percent' => $discountPercent,
                        'discount_amount'  => round($discountAmount, 2),
                        'total_amount'     => round($purchaseTotal, 2),
                        'paid_amount'      => 0,
                        'due_amount'       => round($purchaseTotal, 2),
                        'note'             => "Auto purchase for " . $purchaseDate->format('F Y'),
                        'approved_by'      => null,
                    ]);

                    // Create purchase items and update stock
                    foreach ($items as $item) {
                        PurchaseItem::create([
                            'purchase_id'     => $purchase->id,
                            'product_id'      => $item['product_id'],
                            'quantity'        => $item['quantity'],
                            'free_quantity'   => 0,
                            'unit_price'      => $item['unit_price'],
                            'discount_amount' => 0,
                            'net_unit_price'  => $item['unit_price'],
                            'total_price'     => $item['total_price'],
                        ]);

                        // Increase stock
                        Product::where('id', $item['product_id'])->increment('stock_in_pcs', $item['quantity'] * $product->pcs_per_carton);
                    }

                    // Supplier ledger entry for purchase (credit)
                    SupplierLedger::create([
                        'depot_id'     => $depot->id,
                        'supplier_id'  => $supplier->id,
                        'type'         => 'purchase',
                        'reference_no' => $invoiceNo,
                        'debit'        => 0,
                        'credit'       => round($purchaseTotal, 2),
                    ]);

                    // -------------------------
                    // Create Purchase Return (~2% of purchased quantity)
                    // -------------------------
                    $returnItems = [];
                    $returnTotal = 0;

                    foreach ($items as $item) {
                        $product = Product::find($item['product_id']);
                        // 2% of quantity, minimum 1 if quantity >= 1
                        $returnQty = max(1, (int)round($item['quantity'] * 0.02));
                        if ($returnQty > $item['quantity']) $returnQty = $item['quantity'];

                        $unitPrice = $item['unit_price']; // price per carton
                        $totalPrice = $returnQty * $unitPrice;
                        $returnItems[] = [
                            'product_id' => $item['product_id'],
                            'quantity'   => $returnQty,
                            'unit_price' => $unitPrice,
                            'total_price' => $totalPrice,
                        ];
                        $returnTotal += $totalPrice;
                    }

                    if (!empty($returnItems)) {
                        $returnInvoiceNo = $getReturnInvoiceNo($returnDate);
                        $purchaseReturn = PurchaseReturn::create([
                            'depot_id'          => $depot->id,
                            'supplier_id'       => $supplier->id,
                            'return_invoice_no' => $returnInvoiceNo,
                            'date'              => $returnDate->toDateString(),
                            'total_amount'      => round($returnTotal, 2),
                            'note'              => "Auto return for purchase {$invoiceNo}",
                            'returned_by'       => null,
                        ]);

                        foreach ($returnItems as $retItem) {
                            PurchaseReturnItem::create([
                                'purchase_return_id' => $purchaseReturn->id,
                                'product_id'         => $retItem['product_id'],
                                'quantity'           => $retItem['quantity'],
                                'unit_price'         => $retItem['unit_price'],
                                'total_price'        => $retItem['total_price'],
                            ]);

                            // Decrease stock
                            $product = Product::find($retItem['product_id']);
                            Product::where('id', $retItem['product_id'])->decrement('stock_in_pcs', $retItem['quantity'] * $product->pcs_per_carton);
                        }

                        // Supplier ledger entry for return (debit)
                        SupplierLedger::create([
                            'depot_id'     => $depot->id,
                            'supplier_id'  => $supplier->id,
                            'type'         => 'return',
                            'reference_no' => $returnInvoiceNo,
                            'debit'        => round($returnTotal, 2),
                            'credit'       => 0,
                        ]);
                    }
                }
            }
        }

        $this->command->info('Purchases and purchase returns seeded successfully.');
    }
}
