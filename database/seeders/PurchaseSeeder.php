<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Depot;
use App\Models\Supplier;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use Illuminate\Support\Facades\DB;

class PurchaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {

            $depot = Depot::first();
            $supplier = Supplier::first();

            $products = Product::where('depot_id', $depot->id)
                ->where('supplier_id', $supplier->id)
                ->get();


            /* =========================
               Purchase 1 (50 products)
            ========================= */

            $purchase1 = Purchase::create([
                'depot_id' => $depot->id,
                'supplier_id' => $supplier->id,
                'invoice_no' => $this->generateInvoiceNo(),
                'date' => now(),
                'approved_by' => 'Md Roshid'
            ]);

            $subtotal = 0;

            foreach ($products->take(50) as $product) {

                $qty = rand(10, 100);
                $price = $product->buy_price_small_unit;
                $total = $qty * $price;

                PurchaseItem::create([
                    'purchase_id' => $purchase1->id,
                    'product_id' => $product->id,
                    'quantity' => $qty,
                    'free_quantity' => rand(0, 5),
                    'unit_price' => $price,
                    'discount_amount' => 0,
                    'net_unit_price' => $price,
                    'total_price' => $total
                ]);

                $subtotal += $total;
            }

            $purchase1->update([
                'subtotal_amount' => $subtotal,
                'total_amount' => $subtotal,
                'due_amount' => $subtotal
            ]);


            /* =========================
               Purchase 2 (10 products)
            ========================= */

            $purchase2 = Purchase::create([
                'depot_id' => $depot->id,
                'supplier_id' => $supplier->id,
                'invoice_no' => $this->generateInvoiceNo(),
                'date' => now(),
                'approved_by' => 'Md Zobbar'
            ]);

            $subtotal = 0;

            foreach ($products->take(10) as $product) {

                $qty = rand(5, 50);
                $price = $product->buy_price_small_unit;
                $total = $qty * $price;

                PurchaseItem::create([
                    'purchase_id' => $purchase2->id,
                    'product_id' => $product->id,
                    'quantity' => $qty,
                    'free_quantity' => rand(0, 3),
                    'unit_price' => $price,
                    'discount_amount' => 0,
                    'net_unit_price' => $price,
                    'total_price' => $total
                ]);

                $subtotal += $total;
            }

            $purchase2->update([
                'subtotal_amount' => $subtotal,
                'total_amount' => $subtotal,
                'due_amount' => $subtotal
            ]);
        });
    }


    private function generateInvoiceNo()
    {
        $datePart = date('dmy');

        $lastInvoice = Purchase::where('invoice_no', 'like', $datePart . '%')
            ->orderBy('invoice_no', 'desc')
            ->lockForUpdate()
            ->first();

        $serialNumber = $lastInvoice
            ? (intval(substr($lastInvoice->invoice_no, -4)) + 1)
            : 1;

        return $datePart . str_pad($serialNumber, 4, '0', STR_PAD_LEFT);
    }
}
