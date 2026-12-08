<?php

namespace App\Http\Controllers\Api;

use App\Console\Commands\MovePhotosToStorage;
use App\Http\Controllers\Controller;
use App\Http\Resources\MemberListResource;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Services\MembershipSaleService;
use App\Services\NumberSequence;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class MemberController extends Controller
{
    public function index(Request $request)
    {
        $gymId = CurrentGym::require();
        $branchId = $this->resolveBranchFilter($request);
        $today = now()->toDateString();
        $plus7 = now()->addDays(7)->toDateString();
        $minus7 = now()->subDays(7)->toDateString();
        $minus10 = now()->subDays(10)->toDateString();

        $query = Member::query()
            ->where('members.gym_id', $gymId)
            ->select([
                'members.id',
                'members.gym_id',
                'members.primary_branch_id',
                'members.assigned_trainer_id',
                'members.member_code',
                'members.first_name',
                'members.last_name',
                'members.phone',
                'members.status',
                'members.joined_date',
                'members.photo_path',
                'members.outstanding_balance',
                'members.created_at',
            ])
            ->leftJoin('branches as b', 'b.id', '=', 'members.primary_branch_id')
            ->leftJoin('users as t', 't.id', '=', 'members.assigned_trainer_id')
            ->addSelect([
                'b.name as _branch_name',
                't.name as _trainer_name',
                DB::raw('(SELECT MAX(al.check_in_at) FROM attendance_logs al WHERE al.member_id = members.id) as _last_visit'),
                DB::raw('(SELECT mp.name FROM member_memberships mm LEFT JOIN membership_plans mp ON mp.id = mm.membership_plan_id WHERE mm.member_id = members.id ORDER BY mm.end_date DESC, mm.id DESC LIMIT 1) as _last_plan_name'),
                DB::raw('(SELECT mm.start_date FROM member_memberships mm WHERE mm.member_id = members.id ORDER BY mm.end_date DESC, mm.id DESC LIMIT 1) as _last_plan_start_date'),
                DB::raw('(SELECT mm.end_date FROM member_memberships mm WHERE mm.member_id = members.id ORDER BY mm.end_date DESC, mm.id DESC LIMIT 1) as _last_plan_end_date'),
            ])
            ->with(['currentMembership.plan:id,name', 'nextMembership.plan:id,name']);

        if ($branchId !== null) {
            $query->where('members.primary_branch_id', $branchId);
        }

        if ($request->filled('trainer_id')) {
            $query->where('members.assigned_trainer_id', (int) $request->input('trainer_id'));
        }

        $filter = strtolower(trim((string) $request->query('filter', '')));
        if ($filter !== '' && $filter !== 'all') {
            $this->applyListFilter($query, $filter, $today, $plus7, $minus7, $minus10);
        } else {
            if ($request->filled('status')) {
                $query->where('members.status', $request->input('status'));
            }
            if ($request->filled('has_due') && $request->boolean('has_due')) {
                $query->where('members.outstanding_balance', '>', 0);
            }
        }

        $rawSearch = trim((string) $request->input('search', ''));
        if ($rawSearch !== '') {
            $this->applySearchFilterAndOrder($query, $rawSearch);
        } else {
            $query->orderByDesc('members.created_at')->orderByDesc('members.id');
        }

        $perPage = min(100, max(1, (int) $request->input('per_page', 20)));
        $paginator = $query->paginate($perPage);
        $paginator->setCollection(
            $paginator->getCollection()->map(fn (Member $member) => (new MemberListResource($member))->resolve())
        );

        return response()->json($paginator);
    }

    public function counts(Request $request)
    {
        $gymId = CurrentGym::require();
        $branchId = $this->resolveBranchFilter($request);
        $today = now()->toDateString();
        $plus7 = now()->addDays(7)->toDateString();
        $minus7 = now()->subDays(7)->toDateString();
        $minus10 = now()->subDays(10)->toDateString();

        $cacheKey = self::countsCacheKey($gymId, $branchId, $today);

        $counts = Cache::remember($cacheKey, 60, function () use ($gymId, $branchId, $today, $plus7, $minus7, $minus10) {
            $branchSql = $branchId !== null ? ' AND members.primary_branch_id = ?' : '';
            $bindings = [
                $today, $today, $plus7,
                $today, $today,
                $today, $today, $minus10,
                $minus7,
                $today,
                $gymId,
            ];
            if ($branchId !== null) {
                $bindings[] = $branchId;
            }

            $row = DB::selectOne("
                SELECT
                    COUNT(*) AS all_count,
                    COALESCE(SUM(CASE WHEN members.outstanding_balance > 0 THEN 1 ELSE 0 END), 0) AS due_count,
                    COALESCE(SUM(CASE WHEN EXISTS (
                        SELECT 1 FROM member_memberships mm_e
                        WHERE mm_e.member_id = members.id
                          AND mm_e.status = 'active'
                          AND DATE(mm_e.start_date) <= ?
                          AND DATE(mm_e.end_date) >= ?
                          AND DATE(mm_e.end_date) <= ?
                    ) THEN 1 ELSE 0 END), 0) AS ending_count,
                    COALESCE(SUM(CASE WHEN (
                        members.status = 'expired'
                        OR (
                            members.status NOT IN ('inactive', 'frozen')
                            AND EXISTS (
                                SELECT 1 FROM member_memberships mm_past
                                WHERE mm_past.member_id = members.id
                                  AND mm_past.status IN ('expired', 'active')
                                  AND DATE(mm_past.end_date) < ?
                            )
                            AND NOT EXISTS (
                                SELECT 1 FROM member_memberships mm_cur
                                WHERE mm_cur.member_id = members.id
                                  AND mm_cur.status IN ('active', 'frozen')
                                  AND DATE(mm_cur.end_date) >= ?
                            )
                        )
                    ) THEN 1 ELSE 0 END), 0) AS expired_count,
                    COALESCE(SUM(CASE WHEN (
                        EXISTS (
                            SELECT 1 FROM member_memberships mm_a
                            WHERE mm_a.member_id = members.id
                              AND mm_a.status = 'active'
                              AND DATE(mm_a.start_date) <= ?
                              AND DATE(mm_a.end_date) >= ?
                        )
                        AND COALESCE(
                            (SELECT MAX(DATE(al.check_in_at)) FROM attendance_logs al WHERE al.member_id = members.id),
                            DATE(COALESCE(members.joined_date, members.created_at))
                        ) <= ?
                    ) THEN 1 ELSE 0 END), 0) AS absent_count,
                    COALESCE(SUM(CASE WHEN DATE(COALESCE(members.joined_date, members.created_at)) >= ? THEN 1 ELSE 0 END), 0) AS new_count,
                    COALESCE(SUM(CASE WHEN (
                        members.status = 'frozen'
                        OR EXISTS (
                            SELECT 1 FROM member_memberships mm_f
                            WHERE mm_f.member_id = members.id
                              AND mm_f.status = 'frozen'
                              AND DATE(mm_f.end_date) >= ?
                        )
                    ) THEN 1 ELSE 0 END), 0) AS frozen_count
                FROM members
                WHERE members.gym_id = ?
                  AND members.deleted_at IS NULL{$branchSql}
            ", $bindings);

            return [
                'all' => (int) ($row->all_count ?? 0),
                'due' => (int) ($row->due_count ?? 0),
                'ending' => (int) ($row->ending_count ?? 0),
                'expired' => (int) ($row->expired_count ?? 0),
                'absent' => (int) ($row->absent_count ?? 0),
                'new' => (int) ($row->new_count ?? 0),
                'frozen' => (int) ($row->frozen_count ?? 0),
            ];
        });

        return response()->json($counts);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:150'],
            'gender' => ['nullable', 'in:male,female,other'],
            'dob' => ['nullable', 'date'],
            'address' => ['nullable', 'string'],
            'emergency_contact_name' => ['nullable', 'string', 'max:100'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'blood_group' => ['nullable', 'string', 'max:10'],
            'primary_branch_id' => ['nullable', 'exists:branches,id'],
            'assigned_trainer_id' => ['nullable', 'exists:users,id'],
            'joined_date' => ['nullable', 'date'],
            'photo_data' => ['nullable', 'string'],
            'avatar_url' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'membership_plan_id' => ['nullable', 'exists:membership_plans,id'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'discount_type' => ['nullable', 'in:fixed,percentage,none'],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'discount_amount' => ['nullable', 'numeric', 'min:0'],
            'discount_reason' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
            'payment_due_date' => ['nullable', 'date'],
            'payment_method' => ['nullable', 'in:cash,upi,card,online,bank_transfer,cheque'],
            'reference_id' => ['nullable', 'string', 'max:100'],
            'client_uuid' => ['nullable', 'uuid'],
            'allow_duplicate_phone' => ['nullable', 'boolean'],
            'force' => ['nullable', 'boolean'],
        ]);

        $gymId = CurrentGym::require();
        $clientUuid = !empty($validated['client_uuid']) ? trim((string) $validated['client_uuid']) : null;

        if ($clientUuid !== null) {
            $existing = Member::where('gym_id', $gymId)->where('client_uuid', $clientUuid)->first();
            if ($existing) {
                $existing->load(['primaryBranch', 'activeMembership.plan', 'trainer']);
                $payload = $existing->toArray();
                if ($existing->activeMembership) {
                    $payload['invoice'] = Invoice::where('gym_id', $gymId)
                        ->where('member_membership_id', $existing->activeMembership->id)
                        ->first();
                    $payload['membership'] = $existing->activeMembership;
                }

                return response()->json($payload, 200);
            }
        }

        return DB::transaction(function () use ($validated, $request, $gymId, $clientUuid) {
            $normalizedPhone = MembershipSaleService::assertUniquePhone(
                $gymId,
                $validated['phone'],
                $request->boolean('allow_duplicate_phone')
            );

            $branchId = $validated['primary_branch_id'] ?? CurrentBranch::id();
            if (!$branchId) {
                $branch = Branch::where('is_primary', true)->first() ?? Branch::firstOrFail();
                $branchId = $branch->id;
            }

            $memberCode = NumberSequence::next($gymId, 'member');

            $member = Member::create([
                'gym_id' => $gymId,
                'primary_branch_id' => $branchId,
                'assigned_trainer_id' => $validated['assigned_trainer_id'] ?? null,
                'member_code' => $memberCode,
                'client_uuid' => $clientUuid,
                'first_name' => $validated['first_name'],
                'last_name' => $validated['last_name'] ?? null,
                'email' => $validated['email'] ?? null,
                'phone' => $normalizedPhone,
                'gender' => $validated['gender'] ?? 'other',
                'dob' => $validated['dob'] ?? null,
                'address' => $validated['address'] ?? null,
                'emergency_contact_name' => $validated['emergency_contact_name'] ?? null,
                'emergency_contact_phone' => $validated['emergency_contact_phone'] ?? null,
                'blood_group' => $validated['blood_group'] ?? null,
                'status' => 'active',
                'joined_date' => $validated['joined_date'] ?? now()->toDateString(),
                'photo_data' => $validated['photo_data'] ?? null,
                'avatar_url' => $validated['avatar_url'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'total_fees_billed' => 0,
                'total_fees_paid' => 0,
                'outstanding_balance' => 0,
            ]);

            $saleResult = null;
            if (!empty($validated['membership_plan_id'])) {
                $plan = MembershipPlan::findOrFail($validated['membership_plan_id']);
                $discountType = $validated['discount_type'] ?? (!empty($validated['discount_amount']) ? 'fixed' : 'none');
                $discountVal = isset($validated['discount_value'])
                    ? (float) $validated['discount_value']
                    : (float) ($validated['discount_amount'] ?? 0);

                $saleResult = app(MembershipSaleService::class)->sell([
                    'member' => $member,
                    'plan' => $plan,
                    'actor' => $request->user(),
                    'branch_id' => $branchId,
                    'start_date' => now()->toDateString(),
                    'paid_amount' => (float) ($validated['paid_amount'] ?? 0),
                    'payment_method' => $validated['payment_method'] ?? 'cash',
                    'reference_id' => $validated['reference_id'] ?? null,
                    'discount_type' => $discountType,
                    'discount_value' => $discountVal,
                    'discount_reason' => $validated['discount_reason'] ?? null,
                    'due_date' => $validated['due_date'] ?? $validated['payment_due_date'] ?? null,
                    'notes' => $validated['notes'] ?? null,
                    'client_uuid' => $clientUuid,
                    'source' => 'new_member',
                    'force' => true,
                ]);
            }

            self::forgetCountsCache($gymId, (int) $branchId);

            AuditLog::record('member.registered', [
                'member_id' => $member->id,
                'member_code' => $member->member_code,
                'name' => $member->full_name,
            ], $branchId);

            if ($saleResult) {
                $payload = $saleResult->member->toArray();
                $payload['invoice'] = $saleResult->invoice;
                $payload['membership'] = $saleResult->membership;
                $payload['payment'] = $saleResult->payment;

                return response()->json($payload, 201);
            }

            return response()->json($member->load(['primaryBranch', 'activeMembership.plan', 'trainer']), 201);
        });
    }

    public function show(int $id)
    {
        $member = Member::with([
            'primaryBranch:id,name,code',
            'trainer:id,name,phone,specialization,avatar_url',
            'activeMembership.plan',
            'currentMembership.plan',
        ])->findOrFail($id);

        // "Latest N" lists for one member. Eager loading with take() becomes a
        // ROW_NUMBER() window over the whole table (~25 ms each on MySQL); a plain
        // ORDER BY ... LIMIT on the member's own rows returns the same rows via its index.
        $latest = [
            'memberships' => fn ($q) => $q->with(['plan', 'freezes', 'trainer:id,name'])->latest('id')->take(12),
            'payments' => fn ($q) => $q->with('collector:id,name')->latest('id')->take(30),
            'invoices' => fn ($q) => $q->with('allocations.payment')->latest('id')->take(20),
            'attendance' => fn ($q) => $q->with('branch:id,name')->latest('check_in_at')->latest('id')->take(30),
            'ledger' => fn ($q) => $q->latest('id')->take(50),
            'ptSessions' => fn ($q) => $q->with('trainer:id,name')->orderByDesc('session_date')->orderByDesc('start_time')->take(20),
            'posOrders' => fn ($q) => $q->with(['items.product:id,name,brand,sku', 'refunds'])->latest('order_date')->take(20),
        ];
        foreach ($latest as $relation => $scope) {
            $member->setRelation($relation, $scope($member->{$relation}())->get());
        }

        $paymentsTotal = $member->payments()->count();
        $current = $member->currentMembership;
        $daysLeft = ($current && in_array($current->status, ['active', 'frozen'], true)) ? $current->daysLeft() : 0;

        $payload = $member->toArray();
        $payload['payments_total'] = $paymentsTotal;
        $payload['due_breakdown'] = $member->dueBreakdown();
        $payload['days_left'] = $daysLeft;
        $payload['valid_today'] = (bool) ($current && $current->isValidOn());
        $payload['photo_url'] = !empty($member->photo_path)
            ? Storage::disk('public')->url($member->photo_path)
            : null;

        return response()->json($payload);
    }

    public function update(Request $request, int $id)
    {
        $member = Member::findOrFail($id);

        $validated = $request->validate([
            'first_name' => ['sometimes', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'phone' => ['sometimes', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:150'],
            'gender' => ['nullable', 'in:male,female,other'],
            'dob' => ['nullable', 'date'],
            'address' => ['nullable', 'string'],
            'emergency_contact_name' => ['nullable', 'string', 'max:100'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'blood_group' => ['nullable', 'string', 'max:10'],
            'primary_branch_id' => ['sometimes', 'exists:branches,id'],
            'assigned_trainer_id' => ['nullable', 'exists:users,id'],
            'status' => ['sometimes', 'in:active,inactive,expired,frozen'],
            'photo_data' => ['nullable', 'string'],
            'avatar_url' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'allow_duplicate_phone' => ['nullable', 'boolean'],
        ]);

        if (isset($validated['phone'])) {
            $validated['phone'] = MembershipSaleService::assertUniquePhone(
                CurrentGym::require(),
                $validated['phone'],
                $request->boolean('allow_duplicate_phone'),
                $member->id
            );
        }

        $member->update($validated);
        $member->recalculateBalances();
        self::forgetCountsCache($member->gym_id, $member->primary_branch_id);

        AuditLog::record('member.updated', ['member_id' => $member->id], $member->primary_branch_id);

        return response()->json($member->fresh(['primaryBranch', 'activeMembership.plan', 'trainer']));
    }

    public function updatePhoto(Request $request, int $id)
    {
        $member = Member::findOrFail($id);

        $request->validate([
            'image' => ['required_without:photo_data', 'file', 'mimes:jpeg,jpg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
            'photo_data' => ['required_without:image', 'string'],
        ]);

        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $bytes = file_get_contents($file->getRealPath());
            if ($bytes === false || $bytes === '') {
                return response()->json(['message' => 'Uploaded image could not be read.'], 422);
            }
            $ext = MovePhotosToStorage::sniffExtension($bytes) ?? strtolower($file->guessExtension() ?: $file->extension() ?: 'jpg');
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                return response()->json(['message' => 'Only JPEG, PNG, and WebP images are supported.'], 422);
            }
            $ext = $ext === 'jpeg' ? 'jpg' : $ext;
        } else {
            $decoded = MovePhotosToStorage::decodeBase64Image((string) $request->input('photo_data'));
            if ($decoded === null || strlen($decoded[0]) > 2 * 1024 * 1024) {
                return response()->json(['message' => 'Invalid or oversized image payload (max 2 MB).'], 422);
            }
            [$bytes, $ext] = $decoded;
        }

        [$outBytes, $outExt] = MovePhotosToStorage::optimizeImageBytes($bytes, $ext);
        $hash = substr(sha1($outBytes . microtime(true)), 0, 12);
        $path = "members/{$member->gym_id}/{$member->id}-{$hash}.{$outExt}";

        Storage::disk('public')->put($path, $outBytes);
        if (!empty($member->photo_path) && $member->photo_path !== $path) {
            Storage::disk('public')->delete($member->photo_path);
        }

        $member->photo_path = $path;
        $member->save();

        AuditLog::record('member.photo_updated', ['member_id' => $member->id], $member->primary_branch_id);

        $photoUrl = Storage::disk('public')->url($path);
        $fresh = $member->fresh();
        $memberArr = $fresh->toArray();
        $memberArr['photo_url'] = $photoUrl;

        return response()->json([
            'message' => 'Member photograph updated successfully.',
            'photo_url' => $photoUrl,
            'member' => $memberArr,
        ]);
    }

    public function qrCode(int $id)
    {
        $member = Member::with(['activeMembership.plan', 'primaryBranch'])->findOrFail($id);

        return response()->json([
            'member_id' => $member->id,
            'member_code' => $member->member_code,
            'full_name' => $member->full_name,
            'phone' => $member->phone,
            'branch' => $member->primaryBranch?->name,
            'status' => $member->status,
            'has_active_membership' => (bool) $member->activeMembership,
            'active_plan' => $member->activeMembership?->plan?->name,
            'expires_on' => $member->activeMembership?->end_date?->toDateString(),
            'outstanding_balance' => (float) $member->outstanding_balance,
            'qr_payload' => json_encode([
                'id' => $member->id,
                'code' => $member->member_code,
                'gym_id' => $member->gym_id,
            ]),
        ]);
    }

    public function destroy(int $id)
    {
        $member = Member::findOrFail($id);
        $gymId = $member->gym_id;
        $branchId = $member->primary_branch_id;
        $member->delete();
        self::forgetCountsCache($gymId, $branchId);

        AuditLog::record('member.deleted', ['member_id' => $id, 'name' => $member->full_name], $branchId);

        return response()->json(['message' => 'Member deleted successfully.']);
    }

    private function resolveBranchFilter(Request $request): ?int
    {
        $raw = $request->query('branch_id');
        if ($raw === 'all') {
            return null;
        }
        if ($raw !== null && $raw !== '') {
            return (int) $raw;
        }

        return CurrentBranch::id();
    }

    private function applyListFilter($query, string $filter, string $today, string $plus7, string $minus7, string $minus10): void
    {
        match ($filter) {
            'due' => $query->where('members.outstanding_balance', '>', 0),
            'ending' => $query->whereRaw(
                "EXISTS (SELECT 1 FROM member_memberships mm_e WHERE mm_e.member_id = members.id AND mm_e.status = 'active' AND DATE(mm_e.start_date) <= ? AND DATE(mm_e.end_date) >= ? AND DATE(mm_e.end_date) <= ?)",
                [$today, $today, $plus7]
            ),
            'expired' => $query->whereRaw(
                "(members.status = 'expired' OR (members.status NOT IN ('inactive', 'frozen') AND EXISTS (SELECT 1 FROM member_memberships mm_past WHERE mm_past.member_id = members.id AND mm_past.status IN ('expired', 'active') AND DATE(mm_past.end_date) < ?) AND NOT EXISTS (SELECT 1 FROM member_memberships mm_cur WHERE mm_cur.member_id = members.id AND mm_cur.status IN ('active', 'frozen') AND DATE(mm_cur.end_date) >= ?)))",
                [$today, $today]
            ),
            'absent' => $query->whereRaw(
                "(EXISTS (SELECT 1 FROM member_memberships mm_a WHERE mm_a.member_id = members.id AND mm_a.status = 'active' AND DATE(mm_a.start_date) <= ? AND DATE(mm_a.end_date) >= ?) AND COALESCE((SELECT MAX(DATE(al.check_in_at)) FROM attendance_logs al WHERE al.member_id = members.id), DATE(COALESCE(members.joined_date, members.created_at))) <= ?)",
                [$today, $today, $minus10]
            ),
            'new' => $query->whereRaw(
                'DATE(COALESCE(members.joined_date, members.created_at)) >= ?',
                [$minus7]
            ),
            'frozen' => $query->whereRaw(
                "(members.status = 'frozen' OR EXISTS (SELECT 1 FROM member_memberships mm_f WHERE mm_f.member_id = members.id AND mm_f.status = 'frozen' AND DATE(mm_f.end_date) >= ?))",
                [$today]
            ),
            default => null,
        };
    }

    private function applySearchFilterAndOrder($query, string $rawSearch): void
    {
        $like = '%' . $rawSearch . '%';
        $rawDigits = preg_replace('/\D/', '', $rawSearch) ?? '';
        $digits = strlen($rawDigits) > 10 ? substr($rawDigits, -10) : $rawDigits;
        $normalizedExpr = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(members.phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')";
        $parts = preg_split('/\s+/', $rawSearch, 2) ?: [];

        $query->where(function ($q) use ($like, $digits, $normalizedExpr, $parts) {
            $q->where('members.first_name', 'like', $like)
                ->orWhere('members.last_name', 'like', $like)
                ->orWhere('members.phone', 'like', $like)
                ->orWhere('members.member_code', 'like', $like)
                ->orWhere('members.email', 'like', $like);

            if (count($parts) === 2) {
                $q->orWhere(function ($full) use ($parts) {
                    $full->where('members.first_name', 'like', '%' . $parts[0] . '%')
                        ->where('members.last_name', 'like', '%' . $parts[1] . '%');
                });
            }

            if ($digits !== '') {
                $q->orWhereRaw("{$normalizedExpr} LIKE ?", ['%' . $digits . '%']);
            }
        });

        $cases = ['WHEN LOWER(members.member_code) = LOWER(?) THEN 0'];
        $bindings = [$rawSearch];

        if (strlen($digits) >= 4) {
            $cases[] = "WHEN {$normalizedExpr} LIKE ? THEN 1";
            $bindings[] = '%' . $digits;
        }

        $cases[] = 'WHEN LOWER(members.first_name) LIKE LOWER(?) OR LOWER(COALESCE(members.last_name, \'\')) LIKE LOWER(?) THEN 2';
        $bindings[] = $like;
        $bindings[] = $like;

        $orderSql = 'CASE ' . implode(' ', $cases) . ' ELSE 3 END ASC, members.id DESC';
        $query->orderByRaw($orderSql, $bindings);
    }

    private static function countsCacheKey(int $gymId, ?int $branchId, string $today): string
    {
        return "member_counts:{$gymId}:" . ($branchId ?? 'all') . ":{$today}";
    }

    private static function forgetCountsCache(int $gymId, ?int $branchId): void
    {
        $today = now()->toDateString();
        Cache::forget(self::countsCacheKey($gymId, null, $today));
        if ($branchId !== null) {
            Cache::forget(self::countsCacheKey($gymId, $branchId, $today));
        }
    }
}
