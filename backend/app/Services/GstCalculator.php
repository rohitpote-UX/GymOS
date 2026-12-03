<?php

namespace App\Services;

class GstCalculator
{
    /**
     * Split an amount into intra-state GST components (taxable, CGST, SGST, total).
     *
     * @return array{taxable: float, cgst: float, sgst: float, tax: float, total: float}
     */
    public static function split(float $amount, float $rate, bool $inclusive): array
    {
        $cleanAmount = round(max(0.0, $amount), 2);
        $cleanRate = round(max(0.0, $rate), 4);

        if ($cleanAmount <= 0.005 || $cleanRate <= 0.0001) {
            return [
                'taxable' => $cleanAmount,
                'cgst' => 0.0,
                'sgst' => 0.0,
                'tax' => 0.0,
                'total' => $cleanAmount,
            ];
        }

        if ($inclusive) {
            $total = $cleanAmount;
            $taxable = round($total / (1.0 + ($cleanRate / 100.0)), 2);
            $tax = round($total - $taxable, 2);
        } else {
            $taxable = $cleanAmount;
            $tax = round($taxable * ($cleanRate / 100.0), 2);
            $total = round($taxable + $tax, 2);
        }

        $cgst = round($tax / 2.0, 2);
        $sgst = round($tax - $cgst, 2);

        return [
            'taxable' => $taxable,
            'cgst' => $cgst,
            'sgst' => $sgst,
            'tax' => $tax,
            'total' => $total,
        ];
    }
}
