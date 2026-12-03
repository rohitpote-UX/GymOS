<?php

namespace App\Console\Commands;

use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Services\NumberSequence;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class BackfillInvoicesCommand extends Command
{
    protected $signature = 'gym:backfill-invoices {--gym= : Specific Gym ID to backfill} {--apply : Apply changes (dry run by default)}';

    protected $description = 'Backfill missing Opening balance invoices for legacy memberships without invoices (dry run by default)';

    public function handle(): int
    {
        $apply = (bool) $this->option('apply');
        $gymOption = $this->option('gym');

        $gymQuery = Gym::withoutGlobalScopes();
        if ($gymOption !== null && $gymOption !== '') {
            $gymQuery->where('id', (int) $gymOption);
        }

        $gyms = $gymQuery->orderBy('id')->get();
        $totalCandidates = 0;
        $totalCreated = 0;

        foreach ($gyms as $gym) {
            $gymCandidates = 0;
            $gymCreated = 0;

            CurrentGym::run($gym, function () use ($gym, $apply, &$gymCandidates, &$gymCreated) {
                $affectedMemberIds = [];

                MemberMembership::where('gym_id', $gym->id)
                    ->where('status', '!=', 'cancelled')
                    ->whereDoesntHave('invoices')
                    ->orderBy('id')
                    ->chunkById(100, function ($memberships) use ($gym, $apply, &$gymCandidates, &$gymCreated, &$affectedMemberIds) {
                        foreach ($memberships as $m) {
                            $gymCandidates++;

                            if (!$apply) {
                                continue;
                            }

                            DB::transaction(function () use ($gym, $m, &$gymCreated, &$affectedMemberIds) {
                                // Re-check inside lock to remain idempotent
                                $alreadyHasInvoice = Invoice::where('gym_id', $gym->id)
                                    ->where('member_membership_id', $m->id)
                                    ->exists();
                                if ($alreadyHasInvoice) {
                                    return;
                                }

                                $subtotal = round((float) $m->total_price, 2);
                                $discount = round((float) $m->discount_amount, 2);
                                $total = round((float) $m->final_price, 2);
                                $paid = round((float) $m->price_paid, 2);
                                $balance = round((float) $m->balance_due, 2);

                                $status = 'unpaid';
                                if ($balance <= 0.005) {
                                    $status = 'paid';
                                    $balance = 0.0;
                                } elseif ($paid > 0.005) {
                                    $status = 'partially_paid';
                                }

                                $dueDate = $m->start_date
                                    ? Carbon::parse($m->start_date)->addDays(14)->toDateString()
                                    : now()->toDateString();

                                if ($balance > 0.005 && Carbon::parse($dueDate)->isPast() && !Carbon::parse($dueDate)->isToday()) {
                                    $status = 'overdue';
                                }

                                $invoice = Invoice::create([
                                    'gym_id' => $gym->id,
                                    'branch_id' => $m->branch_id,
                                    'member_id' => $m->member_id,
                                    'member_membership_id' => $m->id,
                                    'invoice_number' => NumberSequence::next($gym->id, 'invoice'),
                                    'invoice_date' => $m->start_date ? $m->start_date->toDateString() : now()->toDateString(),
                                    'due_date' => $dueDate,
                                    'subtotal' => $subtotal,
                                    'discount_type' => $discount > 0.005 ? 'fixed' : 'none',
                                    'discount_value' => $discount,
                                    'discount_amount' => $discount,
                                    'taxable_amount' => $total,
                                    'tax_rate' => 0,
                                    'tax_amount' => 0,
                                    'total_amount' => $total,
                                    'paid_amount' => $paid,
                                    'balance_due' => $balance,
                                    'status' => $status,
                                    'notes' => 'Opening balance',
                                ]);

                                $payments = Payment::where('gym_id', $gym->id)
                                    ->where('member_membership_id', $m->id)
                                    ->where('type', 'payment')
                                    ->where('status', 'completed')
                                    ->get();

                                foreach ($payments as $payment) {
                                    if (!$payment->invoice_id) {
                                        $payment->update(['invoice_id' => $invoice->id]);
                                    }
                                    $allocExists = PaymentAllocation::where('gym_id', $gym->id)
                                        ->where('payment_id', $payment->id)
                                        ->where('invoice_id', $invoice->id)
                                        ->exists();
                                    if (!$allocExists) {
                                        PaymentAllocation::create([
                                            'gym_id' => $gym->id,
                                            'payment_id' => $payment->id,
                                            'invoice_id' => $invoice->id,
                                            'amount' => $payment->amount,
                                            'allocated_at' => $payment->payment_date ? Carbon::parse($payment->payment_date) : now(),
                                        ]);
                                    }
                                }

                                $affectedMemberIds[$m->member_id] = true;
                                $gymCreated++;
                            });
                        }
                    });

                if ($apply && !empty($affectedMemberIds)) {
                    Member::where('gym_id', $gym->id)
                        ->whereIn('id', array_keys($affectedMemberIds))
                        ->chunkById(100, function ($members) {
                            foreach ($members as $member) {
                                $member->recalculateBalances();
                            }
                        });
                }
            });

            $totalCandidates += $gymCandidates;
            $totalCreated += $gymCreated;

            if ($apply) {
                $this->line("Gym #{$gym->id} ({$gym->name}): found {$gymCandidates} membership(s) without invoices, created {$gymCreated}.");
            } else {
                $this->line("[DRY RUN] Gym #{$gym->id} ({$gym->name}): {$gymCandidates} membership(s) need Opening balance invoices.");
            }
        }

        if ($apply) {
            $this->info("Applied: created {$totalCreated} Opening balance invoice(s) out of {$totalCandidates} candidate(s).");
        } else {
            $this->info("Dry run complete: {$totalCandidates} candidate(s) found across {$gyms->count()} gym(s). Re-run with --apply to write.");
        }

        return self::SUCCESS;
    }
}
