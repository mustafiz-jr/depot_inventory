<?php

namespace Database\Seeders;

use App\Models\Depot;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Supplier;
use App\Models\SupplierLedger;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PurchaseSeeder extends Seeder
{
    public function run(): void
    {
     
        $suppliers = Supplier::all();

        if ($suppliers->isEmpty()) {
            $this->command->error("No suppliers found! Please run DepotSeeder and SupplierSeeder first.");
            return;
        }

        foreach ($suppliers as $supplier) {
            $this->command->info("Processing Supplier: {$supplier->company_name}");

       
            $pcs_list = [12, 24, 36, 48, 60, 72, 96, 100, 120, 144];
            $products = [];

        
            foreach ($pcs_list as $index => $pcs) {
                $baseBuyPriceSmall = rand(10, 50); 
                $baseSalePriceSmall = $baseBuyPriceSmall + 2;

                $buyPriceBig = $baseBuyPriceSmall * $pcs;
                $salePriceBig = $baseSalePriceSmall * $pcs;

                $products[] = Product::create([
                    'depot_id' => $supplier->depot_id,
                    'supplier_id' => $supplier->id,
                    'name' => "Product-{$pcs}-" . Str::random(5),
                    'code' => 'P-' . $supplier->id . '-' . $pcs . '-' . Str::random(3),
                    'pcs_per_carton' => $pcs,
                    'stock_in_pcs' => 0,
                    'buy_price_big_unit' => $buyPriceBig,
                    'buy_price_small_unit' => $baseBuyPriceSmall,
                    'sale_price_big_unit' => $salePriceBig,
                    'sale_price_small_unit' => $baseSalePriceSmall,
                    'big_unit_name' => 'Carton',
                    'small_unit_name' => 'Pcs',
                ]);
            }

        
            $this->createPurchaseForSupplier($supplier, $products);
        }
    }

    private function createPurchaseForSupplier($supplier, $products)
    {
        $datePart = date('dmy');
        $invoiceNo = $datePart . str_pad(rand(1, 999999), 6, '0', STR_PAD_LEFT);
        
        $totalAmount = 0;
        $purchaseData = [];

        foreach ($products as $product) {
            $orderQtyCarton = rand(5, 15);
            $itemTotal = $orderQtyCarton * $product->buy_price_big_unit;

            $purchaseData[] = [
                'product' => $product,
                'qty_carton' => $orderQtyCarton,
                'total_price' => $itemTotal
            ];

            $totalAmount += $itemTotal;
        }

    
        $purchase = Purchase::create([
            'depot_id' => $supplier->depot_id,
            'supplier_id' => $supplier->id,
            'invoice_no' => $invoiceNo,
            'date' => now(),
            'subtotal_amount' => $totalAmount,
            'discount_percent' => 0,
            'discount_amount' => 0,
            'total_amount' => $totalAmount,
            'paid_amount' => 0,
            'due_amount' => $totalAmount,
            'note' => 'Auto generated purchase for initial stock',
            'approved_by' => 'System Admin',
        ]);

    
        foreach ($purchaseData as $data) {
            PurchaseItem::create([
                'purchase_id' => $purchase->id,
                'product_id' => $data['product']->id,
                'quantity' => $data['qty_carton'],
                'free_quantity' => 0,
                'unit_price' => $data['product']->buy_price_big_unit,
                'discount_amount' => 0,
                'net_unit_price' => $data['product']->buy_price_big_unit,
                'total_price' => $data['total_price'],
            ]);

         
            $data['product']->increment('stock_in_pcs', ($data['qty_carton'] * $data['product']->pcs_per_carton));
        }

     
        SupplierLedger::create([
            'depot_id' => $supplier->depot_id,
            'supplier_id' => $supplier->id,
            'type' => 'purchase',
            'reference_no' => $invoiceNo,
            'debit' => 0,
            'credit' => $totalAmount,
        ]);
    }
}