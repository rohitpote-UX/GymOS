<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\User;
use App\Services\MembershipSaleService;
use App\Services\NumberSequence;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Register import: rows pasted from Excel / CSV become members with an opening-balance membership.
 * Dry run by default; idempotent by phone; the whole batch can be undone for 24 h if nobody touched it.
 * Each row answers with codes (not sentences) so the app can explain them in en/hi/mr.
 */
class MemberImportController extends Controller
{
    private const MAX_ROWS = 500;

    public function __construct(protected MembershipSaleService $sales)
    {
    }

    /** POST /member-imports/preview — check rows, change nothing. */
    public function preview(Request $request): JsonResponse
    {
        $this->authorizeImport($request->user());
        [$rows, $planMap] = $this->validated($request);

        return response()->json($this->check($rows, $planMap));
    }

    /** POST /member-imports — import the rows that pass; skip the rest. */
    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();
        $this->authorizeImport($actor);
        [$rows, $planMap] = $this->validated($request);

        return response()->json($this->runRows($rows, $planMap, $actor), 201);
    }

    /**
     * POST /member-imports/sample — a few practice members so a new owner can try the app.
     * They never get messages and can be removed in one tap at any time.
     */
    public function sample(Request $request): JsonResponse
    {
        $actor = $request->user();
        $this->authorizeImport($actor);
        $gymId = CurrentGym::id();

        $live = DB::table('member_import_batches')->where('gym_id', $gymId)->where('kind', 'sample')->where('status', 'done')->first();
        if ($live) {
            return response()->json(['batch_id' => $live->id, 'created' => 0, 'already' => true]);
        }

        $plan = MembershipPlan::where('gym_id', $gymId)->where('is_active', true)->orderBy('duration_days')->first();
        $planName = $plan?->name ?? '';
        $price = (float) ($plan?->price ?? 0);
        $days = (int) ($plan?->duration_days ?? 30);
        $d = fn (int $offset) => now()->addDays($offset)->toDateString();
        $people = [
            ['Sample Ramesh', -5, $price, 0],
            ['Sample Sunita', -20, $price, 0],
            ['Sample Vikram', 3 - $days, $price, 0],
            ['Sample Pooja', -10, round($price / 2), round($price / 2)],
            ['Sample Arjun', -$days - 10, $price, 0],
            ['Sample Kavita', -2, 0, $price],
        ];
        $rows = [];
        foreach ($people as $i => [$name, $offset, $paid, $due]) {
            $rows[] = [
                'name' => $name, 'phone' => (string) (9999900001 + $i), 'plan' => $planName,
                'start' => $plan ? $d($offset) : '', 'end' => '', 'paid' => $plan ? (string) $paid : '', 'due' => $plan ? (string) $due : '',
            ];
        }

        $result = $this->runRows($rows, [], $actor, 'sample');
        $gym = CurrentGym::get();
        $gym->settings = array_merge($gym->settings ?: [], ['sample_batch_id' => $result['batch_id']]);
        $gym->save();

        return response()->json(['batch_id' => $result['batch_id'], 'created' => $result['created']], 201);
    }

    /** Import the rows that pass the check, as one undoable batch. */
    private function runRows(array $rows, array $planMap, User $actor, string $kind = 'register'): array
    {
        $gymId = CurrentGym::id();
        $branchId = $this->branchId($gymId);
        $result = $this->check($rows, $planMap);
        $sample = $kind === 'sample';

        $batchId = DB::table('member_import_batches')->insertGetId([
            'gym_id' => $gymId,
            'branch_id' => $branchId,
            'user_id' => $actor->id,
            'kind' => $kind,
            'rows_total' => count($rows),
            'status' => 'done',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $created = 0;
        foreach ($result['rows'] as $i => $row) {
            if ($row['status'] !== 'ok') {
                continue;
            }
            try {
                DB::transaction(function () use ($row, $gymId, $branchId, $actor, $batchId, $sample) {
                    $member = Member::create([
                        'gym_id' => $gymId,
                        'primary_branch_id' => $branchId,
                        'member_code' => NumberSequence::next($gymId, 'member'),
                        'first_name' => $row['first_name'],
                        'last_name' => $row['last_name'],
                        'phone' => $row['phone'],
                        'gender' => 'other',
                        'status' => 'active',
                        'joined_date' => $row['start'] ?? now()->toDateString(),
                        'notes' => $sample ? 'Sample member - remove any time' : 'Imported from register',
                        'total_fees_billed' => 0,
                        'total_fees_paid' => 0,
                        'outstanding_balance' => 0,
                    ]);
                    $member->forceFill(array_filter([
                        'import_batch_id' => $batchId,
                        'do_not_message' => $sample ? true : null, // practice numbers must never get WhatsApp/SMS
                    ], fn ($v) => $v !== null))->saveQuietly();

                    if ($row['plan_id']) {
                        $this->sales->sell([
                            'member' => $member,
                            'plan' => MembershipPlan::where('gym_id', $gymId)->findOrFail($row['plan_id']),
                            'actor' => $actor,
                            'branch_id' => $branchId,
                            'start_date' => $row['start'],
                            'end_date' => $row['end'],
                            'paid_amount' => $row['paid'],
                            'opening' => true,
                            'opening_fee' => $row['fee'],
                            'notes' => 'Opening balance (register import)',
                            'source' => 'import',
                        ]);
                    }
                });
                $created++;
            } catch (\Throwable $e) {
                $result['rows'][$i]['status'] = 'error';
                $result['rows'][$i]['errors'][] = 'save_failed';
                report($e);
            }
        }

        DB::table('member_import_batches')->where('id', $batchId)->update([
            'created_count' => $created,
            'skipped_count' => count($rows) - $created,
            'updated_at' => now(),
        ]);
        AuditLog::record($sample ? 'members.sample_added' : 'members.imported', ['batch_id' => $batchId, 'created' => $created, 'rows' => count($rows)], $branchId);

        $result['batch_id'] = $batchId;
        $result['created'] = $created;

        return $result;
    }

    /** GET /member-imports — recent runs, with whether undo is still possible. */
    public function index(Request $request): JsonResponse
    {
        $this->authorizeImport($request->user());
        $batches = DB::table('member_import_batches')
            ->where('gym_id', CurrentGym::id())
            ->orderByDesc('id')
            ->limit(10)
            ->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'kind' => $b->kind ?? 'register',
                'rows_total' => $b->rows_total,
                'created_count' => $b->created_count,
                'skipped_count' => $b->skipped_count,
                'status' => $b->status,
                'created_at' => $b->created_at,
                'can_undo' => $b->status === 'done' && $b->created_count > 0 && (($b->kind ?? 'register') === 'sample' || Carbon::parse($b->created_at)->gt(now()->subDay())),
            ]);

        return response()->json(['batches' => $batches]);
    }

    /** POST /member-imports/{id}/undo — remove every member of the run, only if none was touched since. */
    public function undo(Request $request, int $id): JsonResponse
    {
        $this->authorizeImport($request->user());
        $gymId = CurrentGym::id();
        $batch = DB::table('member_import_batches')->where('gym_id', $gymId)->where('id', $id)->first();
        abort_if(!$batch, 404);

        // Practice (sample) members can be removed any time, even after the owner tried things on them.
        $sample = ($batch->kind ?? 'register') === 'sample';
        if ($batch->status !== 'done' || (!$sample && Carbon::parse($batch->created_at)->lte(now()->subDay()))) {
            return response()->json(['code' => 'undo_expired', 'message' => 'This import can no longer be undone.'], 422);
        }

        $memberIds = Member::withTrashed()->where('gym_id', $gymId)->where('import_batch_id', $id)->pluck('id');
        $touched = $sample ? [] : $this->touchedMembers($gymId, $memberIds->all());
        if ($touched) {
            return response()->json([
                'code' => 'undo_touched',
                'message' => 'Some imported members were used after the import.',
                'members' => $touched,
            ], 422);
        }

        DB::transaction(function () use ($gymId, $memberIds, $id) {
            $ids = $memberIds->all();
            $paymentIds = DB::table('payments')->where('gym_id', $gymId)->whereIn('member_id', $ids)->pluck('id');
            DB::table('payment_allocations')->whereIn('payment_id', $paymentIds)->delete();
            DB::table('payments')->whereIn('id', $paymentIds)->delete();
            DB::table('member_ledgers')->where('gym_id', $gymId)->whereIn('member_id', $ids)->delete();
            DB::table('discount_audits')->whereIn('invoice_id', Invoice::withTrashed()->where('gym_id', $gymId)->whereIn('member_id', $ids)->pluck('id'))->delete();
            Invoice::withTrashed()->where('gym_id', $gymId)->whereIn('member_id', $ids)->forceDelete();
            DB::table('member_memberships')->where('gym_id', $gymId)->whereIn('member_id', $ids)->delete();
            Member::withTrashed()->where('gym_id', $gymId)->whereIn('id', $ids)->forceDelete();
            DB::table('member_import_batches')->where('id', $id)->update(['status' => 'undone', 'undone_at' => now(), 'updated_at' => now()]);
        });
        if ($sample) {
            $gym = CurrentGym::get();
            $settings = $gym->settings ?: [];
            unset($settings['sample_batch_id']);
            $gym->settings = $settings;
            $gym->save();
        }
        AuditLog::record('members.import_undone', ['batch_id' => $id, 'removed' => $memberIds->count()]);

        return response()->json(['removed' => $memberIds->count()]);
    }

    // ------------------------------------------------------------------

    private function authorizeImport(?User $user): void
    {
        $ok = $user && ($user->isOwner() || $user->isSuperAdmin() || $user->role === User::ROLE_BRANCH_MANAGER);
        abort_unless($ok, 403, 'Only the owner or a manager can import members.');
    }

    /** @return array{0: array<int, array<string, mixed>>, 1: array<string, int>} */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:' . self::MAX_ROWS],
            'rows.*' => ['array'],
            'rows.*.name' => ['nullable', 'string', 'max:150'],
            'rows.*.phone' => ['nullable', 'string', 'max:40'],
            'rows.*.plan' => ['nullable', 'string', 'max:120'],
            'rows.*.start' => ['nullable', 'string', 'max:40'],
            'rows.*.end' => ['nullable', 'string', 'max:40'],
            'rows.*.paid' => ['nullable', 'string', 'max:40'],
            'rows.*.due' => ['nullable', 'string', 'max:40'],
            'plan_map' => ['nullable', 'array'],
            'plan_map.*' => ['integer'],
        ]);
        $map = [];
        foreach ($data['plan_map'] ?? [] as $raw => $planId) {
            $map[mb_strtolower(trim((string) $raw))] = (int) $planId;
        }

        return [$data['rows'], $map];
    }

    /** Check every row; same result for preview and import. */
    private function check(array $rows, array $planMap): array
    {
        $gymId = CurrentGym::id();
        $plans = MembershipPlan::where('gym_id', $gymId)->where('is_active', true)->get(['id', 'name', 'price', 'duration_days']);
        $byName = [];
        foreach ($plans as $p) {
            $byName[mb_strtolower(trim($p->name))] = $p;
        }
        foreach ($planMap as $raw => $planId) {
            if ($p = $plans->firstWhere('id', $planId)) {
                $byName[$raw] = $p;
            }
        }

        $existing = $this->existingPhones($gymId, $rows);
        $seen = [];
        $out = [];
        $unknownPlans = [];
        $counts = ['ok' => 0, 'skip' => 0, 'error' => 0];

        foreach ($rows as $i => $raw) {
            $errors = [];
            $warnings = [];
            $name = trim(preg_replace('/\s+/', ' ', (string) ($raw['name'] ?? '')));
            $phone = MembershipSaleService::normalizePhone($raw['phone'] ?? '');
            [$first, $last] = array_pad(explode(' ', $name, 2), 2, null);

            if ($name === '') {
                $errors[] = 'name_missing';
            }
            if (!preg_match('/^[6-9]\d{9}$/', $phone)) {
                $errors[] = 'phone_bad';
            }

            $start = $this->date($raw['start'] ?? null);
            $end = $this->date($raw['end'] ?? null);
            if ($start === false || $end === false) {
                $errors[] = 'date_bad';
                $start = $start ?: null;
                $end = $end ?: null;
            }
            if ($start && $end && $end < $start) {
                $errors[] = 'end_before_start';
            }

            $planRaw = trim((string) ($raw['plan'] ?? ''));
            $plan = $planRaw !== '' ? ($byName[mb_strtolower($planRaw)] ?? null) : null;
            if ($planRaw !== '' && !$plan) {
                $errors[] = 'plan_unknown';
                $unknownPlans[mb_strtolower($planRaw)] = $planRaw;
            }
            if ($planRaw === '' && $start && $end && $plans->isNotEmpty()) {
                $days = Carbon::parse($start)->diffInDays(Carbon::parse($end)) + 1;
                $plan = $plans->sortBy(fn ($p) => abs($p->duration_days - $days))->first();
                $warnings[] = 'plan_guessed';
            }
            if ($planRaw === '' && !$plan && ($start || $end)) {
                $errors[] = 'plan_missing';
            }
            if ($plan && !$start) {
                $start = $end
                    ? Carbon::parse($end)->subDays(max(0, $plan->duration_days - 1))->toDateString()
                    : now()->toDateString();
                if (!$end) {
                    $warnings[] = 'start_today';
                }
            }

            $paid = $this->money($raw['paid'] ?? null);
            $due = $this->money($raw['due'] ?? null);
            if ($paid === false || $due === false) {
                $errors[] = 'amount_bad';
                $paid = $due = null;
            }
            $fee = null;
            if ($plan) {
                $price = round((float) $plan->price, 2);
                if ($paid !== null && $due !== null) {
                    $fee = $paid + $due;
                } elseif ($paid !== null) {
                    $fee = max($price, $paid);
                    $due = round($fee - $paid, 2);
                } elseif ($due !== null) {
                    $fee = max($price, $due);
                    $paid = round($fee - $due, 2);
                } else {
                    $fee = $price;
                    $paid = $price;
                    $due = 0.0;
                    $warnings[] = 'money_assumed_paid';
                }
            }

            $status = 'ok';
            if ($errors) {
                $status = 'error';
            } elseif (isset($existing[$phone])) {
                $status = 'skip';
                $errors[] = 'already_member';
            } elseif (isset($seen[$phone])) {
                $status = 'skip';
                $errors[] = 'repeat_in_file';
            }
            if ($phone !== '') {
                $seen[$phone] = true;
            }
            $counts[$status]++;

            $out[] = [
                'row' => $i + 1,
                'status' => $status,
                'errors' => $errors,
                'warnings' => $warnings,
                'first_name' => $first ?: '',
                'last_name' => $last,
                'name' => $name,
                'phone' => $phone,
                'plan_id' => $plan?->id,
                'plan_name' => $plan?->name,
                'start' => $start,
                'end' => $end ?: ($plan && $start ? Carbon::parse($start)->addDays($plan->duration_days - 1)->toDateString() : null),
                'fee' => $fee,
                'paid' => $paid ?? 0.0,
                'due' => $due ?? 0.0,
            ];
        }

        return [
            'rows' => $out,
            'counts' => $counts,
            'unknown_plans' => array_values($unknownPlans),
            'plans' => $plans->map(fn ($p) => ['id' => $p->id, 'name' => $p->name, 'price' => (float) $p->price, 'duration_days' => $p->duration_days])->values(),
        ];
    }

    /** Phones (last 10 digits) already belonging to members of this gym. */
    private function existingPhones(int $gymId, array $rows): array
    {
        $phones = array_values(array_filter(array_map(fn ($r) => MembershipSaleService::normalizePhone($r['phone'] ?? ''), $rows)));
        if (!$phones) {
            return [];
        }
        $variants = [];
        foreach ($phones as $p) {
            array_push($variants, $p, "91{$p}", "0{$p}");
        }
        $found = [];
        foreach (array_chunk($variants, 900) as $chunk) {
            Member::where('gym_id', $gymId)
                ->whereIn(DB::raw("REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')"), $chunk)
                ->pluck('phone')
                ->each(function ($ph) use (&$found) {
                    $found[MembershipSaleService::normalizePhone($ph)] = true;
                });
        }

        return $found;
    }

    /** Members of the batch that were used after the import (visits, real payments, renewals, edits). */
    private function touchedMembers(int $gymId, array $ids): array
    {
        if (!$ids) {
            return [];
        }
        $touched = collect()
            ->merge(DB::table('attendance_logs')->where('gym_id', $gymId)->whereIn('member_id', $ids)->pluck('member_id'))
            ->merge(DB::table('payments')->where('gym_id', $gymId)->whereIn('member_id', $ids)->where('payment_method', '!=', 'opening_balance')->pluck('member_id'))
            ->merge(DB::table('member_memberships')->where('gym_id', $gymId)->whereIn('member_id', $ids)->groupBy('member_id')->havingRaw('COUNT(*) > 1')->pluck('member_id'))
            ->merge(DB::table('pos_orders')->where('gym_id', $gymId)->whereIn('member_id', $ids)->pluck('member_id'))
            ->unique()
            ->values();

        return Member::withTrashed()->whereIn('id', $touched)->get(['id', 'first_name', 'last_name'])
            ->map(fn ($m) => ['id' => $m->id, 'name' => trim($m->first_name . ' ' . $m->last_name)])
            ->all();
    }

    private function branchId(int $gymId): int
    {
        $id = CurrentBranch::id()
            ?: Branch::where('gym_id', $gymId)->where('is_primary', true)->value('id')
            ?: Branch::where('gym_id', $gymId)->value('id');
        abort_if(!$id, 422, 'Add a branch first.');

        return (int) $id;
    }

    /** Day-first Indian dates, ISO dates, and Excel serial numbers. null = empty, false = unreadable. */
    private function date(?string $raw): string|false|null
    {
        $s = trim((string) $raw);
        if ($s === '') {
            return null;
        }
        if (preg_match('/^\d{5}(\.\d+)?$/', $s)) {
            $n = (int) $s;
            return $n > 20000 && $n < 80000 ? Carbon::create(1899, 12, 30)->addDays($n)->toDateString() : false;
        }
        $s = str_replace(['.', '\\'], '/', $s);
        $s = preg_replace('/\s+/', ' ', $s);
        foreach (['Y-m-d', 'd/m/Y', 'd-m-Y', 'd/m/y', 'd-m-y', 'Y/m/d', 'd M Y', 'd-M-Y', 'd-M-y', 'd M y'] as $f) {
            $d = \DateTime::createFromFormat('!' . $f, $s);
            $err = \DateTime::getLastErrors();
            $clean = !$err || ($err['warning_count'] === 0 && $err['error_count'] === 0);
            if ($d && $clean && (int) $d->format('Y') > 1990 && (int) $d->format('Y') < 2100) {
                return $d->format('Y-m-d');
            }
        }

        return false;
    }

    /** "₹1,500", "1500/-", "1500.00" → 1500.0; null = empty; false = unreadable. */
    private function money(?string $raw): float|false|null
    {
        $s = trim((string) $raw);
        if ($s === '' || $s === '-') {
            return null;
        }
        $s = preg_replace('/(rs\.?|inr|₹|\/-|,|\s)/iu', '', $s);
        if (!is_numeric($s) || (float) $s < 0) {
            return false;
        }

        return round((float) $s, 2);
    }
}
