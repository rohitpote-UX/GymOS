<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceLog;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Member;
use App\Services\VisitorPassService;
use App\Support\CurrentGym;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SelfCheckInController extends Controller
{
    protected VisitorPassService $visitorPassService;

    public function __construct(VisitorPassService $visitorPassService)
    {
        $this->visitorPassService = $visitorPassService;
    }

    /**
     * Public endpoint: Resolve check-in facility by gym slug & branch code
     * e.g. /checkin/{gym_slug}/{branch_code}
     */
    public function resolveBySlug(Request $request, string $gymSlug, string $branchCode): JsonResponse
    {
        // 1. Locate gym by exact slug only
        $gym = Gym::withoutGlobalScopes()
            ->where('slug', $gymSlug)
            ->first();

        if (!$gym) {
            return response()->json([
                'valid' => false,
                'message' => 'Gym facility not found.',
            ], 404);
        }

        if (in_array($gym->status, ['suspended', 'cancelled'])) {
            return response()->json([
                'valid' => false,
                'message' => 'Gym facility operations are currently paused.',
            ], 403);
        }

        // 2. Locate branch by exact code (case-insensitive) only — never guess or fall back
        $cleanBranchCode = strtoupper(trim($branchCode));
        $branch = $cleanBranchCode !== ''
            ? Branch::withoutGlobalScopes()
                ->where('gym_id', $gym->id)
                ->whereRaw('UPPER(code) = ?', [$cleanBranchCode])
                ->first()
            : null;

        if (!$branch) {
            return response()->json([
                'valid' => false,
                'message' => 'Gym branch could not be identified.',
            ], 404);
        }

        // 3. Find or auto-provision active GymQrCode for this branch
        $qr = GymQrCode::withoutGlobalScopes()
            ->where('gym_id', $gym->id)
            ->where('branch_id', $branch->id)
            ->where('is_active', true)
            ->latest('id')
            ->first();

        if (!$qr) {
            $qr = GymQrCode::createUnique(
                gymId: $gym->id,
                branchId: $branch->id,
                userId: null,
                attributes: ['name' => "{$branch->name} Primary QR"]
            );
        }

        // Increment scan count for analytics
        $qr->increment('scan_count');
        $qr->update(['last_scanned_at' => now()]);

        // Pricing & settings for visitor pass and dues policy
        $pricing = $this->visitorPassService->getPassPricing($branch);
        $gymSettings = $gym->settings ?? [];
        $duesPolicy = $gymSettings['dues_policy'] ?? 'allow_with_warning'; // 'allow_with_warning' | 'block_until_paid'

        return response()->json([
            'valid' => true,
            'token' => $qr->token,
            'qr_code' => $qr->code,
            'gym' => [
                'id' => $gym->id,
                'name' => $gym->name,
                'slug' => $gym->slug,
                'logo_url' => $gym->logo_url,
                'phone' => $gym->phone,
            ],
            'branch' => [
                'id' => $branch->id,
                'name' => $branch->name,
                'code' => $branch->code,
                'address' => $branch->address,
                'city' => $branch->city,
                'phone' => $branch->phone,
            ],
            'visitor_pass' => $pricing,
            'settings' => [
                'dues_policy' => $duesPolicy,
                'require_location' => (bool) $qr->require_location,
                'radius_meters' => (int) $qr->radius_meters,
            ],
        ]);
    }

    /**
     * Public endpoint: Validate QR token and get safe gym & branch info
     */
    public function info(Request $request, string $token): JsonResponse
    {
        $qr = GymQrCode::withoutGlobalScopes()
            ->where('token', $token)
            ->first();

        if (!$qr) {
            return response()->json([
                'valid' => false,
                'message' => 'Invalid or unrecognized QR code.',
            ], 404);
        }

        if (!$qr->is_active) {
            return response()->json([
                'valid' => false,
                'message' => 'This QR Code has been deactivated or revoked by gym management.',
            ], 410);
        }

        return CurrentGym::run($qr->gym_id, function () use ($qr) {
            $qr->load(['gym:id,name,slug,logo_url,phone,status,settings', 'branch:id,name,code,address,city,phone,visitor_pass_enabled,one_day_pass_price,one_day_pass_gst_rate,visitor_access_hours']);

            if ($qr->gym && in_array($qr->gym->status, ['suspended', 'cancelled'])) {
                return response()->json([
                    'valid' => false,
                    'message' => 'Gym facility operations are currently paused.',
                ], 403);
            }

            // Increment scan count for analytics
            $qr->increment('scan_count');
            $qr->update(['last_scanned_at' => now()]);

            $branch = $qr->branch;
            $pricing = $branch ? $this->visitorPassService->getPassPricing($branch) : [
                'enabled' => false,
                'base_price' => 200,
                'gst_rate' => 18,
                'gst_amount' => 36,
                'total_amount' => 236,
                'currency' => 'INR',
                'access_hours' => '06:00 AM - 10:00 PM',
            ];

            $gymSettings = $qr->gym?->settings ?? [];
            $duesPolicy = $gymSettings['dues_policy'] ?? 'allow_with_warning';

            return response()->json([
                'valid' => true,
                'token' => $qr->token,
                'qr_code' => $qr->code,
                'gym' => [
                    'id' => $qr->gym?->id,
                    'name' => $qr->gym?->name ?? 'GymOS',
                    'slug' => $qr->gym?->slug,
                    'logo_url' => $qr->gym?->logo_url,
                    'phone' => $qr->gym?->phone,
                ],
                'branch' => [
                    'id' => $qr->branch?->id,
                    'name' => $qr->branch?->name ?? 'Branch',
                    'code' => $qr->branch?->code,
                    'address' => $qr->branch?->address,
                    'city' => $qr->branch?->city,
                    'phone' => $qr->branch?->phone,
                ],
                'visitor_pass' => $pricing,
                'settings' => [
                    'dues_policy' => $duesPolicy,
                    'require_location' => (bool) $qr->require_location,
                    'radius_meters' => (int) $qr->radius_meters,
                    'require_staff_confirmation' => (bool) $qr->require_staff_confirmation,
                ],
            ]);
        });
    }

    /**
     * Verify member identity by phone or authenticated session
     */
    public function verifyMember(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'phone' => ['nullable', 'string', 'max:50'],
            'member_code' => ['nullable', 'string', 'max:40'],
        ]);

        $qr = GymQrCode::withoutGlobalScopes()
            ->where('token', $validated['token'])
            ->where('is_active', true)
            ->first();

        if (!$qr) {
            return response()->json([
                'message' => 'Invalid or revoked QR code.',
            ], 404);
        }

        return CurrentGym::run($qr->gym_id, function () use ($request, $qr, $validated) {
            $qr->load(['gym', 'branch']);

            $relations = ['activeMembership.plan', 'currentMembership.plan', 'nextMembership.plan', 'primaryBranch'];
            $authUser = $request->user();
            $member = null;

            if ($authUser && $authUser->role === 'member' && $authUser->gym_id === $qr->gym_id) {
                $member = Member::with($relations)
                    ->where('gym_id', $qr->gym_id)
                    ->where(function ($q) use ($authUser) {
                        $q->where('phone', $authUser->phone)->orWhere('email', $authUser->email);
                    })
                    ->first();
            }

            if (!$member) {
                $rawInput = trim((string) ($validated['member_code'] ?? $validated['phone'] ?? ''));
                if ($rawInput === '') {
                    return response()->json([
                        'message' => 'Enter your 10-digit mobile number or Member ID.',
                    ], 422);
                }

                $phone10 = $this->extractIndianPhone10($rawInput);

                if ($phone10 !== null) {
                    $matches = Member::with($relations)
                        ->where('gym_id', $qr->gym_id)
                        ->whereIn(
                            DB::raw("REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')"),
                            [$phone10, "91{$phone10}", "0{$phone10}"]
                        )
                        ->get();

                    if ($matches->count() > 1) {
                        return response()->json([
                            'message' => 'Multiple members use this number. Please enter your Member ID.',
                        ], 422);
                    }

                    $member = $matches->first();
                } elseif ($this->looksLikeMemberCode($rawInput)) {
                    $member = Member::with($relations)
                        ->where('gym_id', $qr->gym_id)
                        ->whereRaw('LOWER(member_code) = ?', [strtolower($rawInput)])
                        ->first();
                } else {
                    return response()->json([
                        'message' => 'Enter your 10-digit mobile number or Member ID.',
                    ], 422);
                }
            }

            // Do not reveal whether an unknown number exists vs is inactive
            if (!$member || $member->status === 'inactive') {
                return response()->json([
                    'message' => 'We could not check you in. Please see the front desk.',
                ], 422);
            }

            $activeMembership = $member->activeMembership;

            if (!$activeMembership || !$activeMembership->isValidOn()) {
                $current = $member->currentMembership;
                if ($current && $current->status === 'frozen') {
                    $until = $current->freeze_end_date?->toDateString();

                    return response()->json([
                        'message' => $until
                            ? "Your membership is on hold until {$until}."
                            : 'Your membership is on hold. Please see the front desk.',
                    ], 422);
                }

                $next = $member->nextMembership;
                if ($next) {
                    return response()->json([
                        'message' => "Your membership starts on {$next->start_date->toDateString()}. Please see the front desk.",
                    ], 422);
                }

                $latest = $member->memberships()->orderByDesc('end_date')->first();
                if ($latest && $latest->status === 'frozen') {
                    $until = $latest->freeze_end_date?->toDateString();

                    return response()->json([
                        'message' => $until
                            ? "Your membership is on hold until {$until}."
                            : 'Your membership is on hold. Please see the front desk.',
                    ], 422);
                }

                if ($latest && $latest->end_date && $latest->end_date->toDateString() < now()->toDateString()) {
                    return response()->json([
                        'message' => "Your membership expired on {$latest->end_date->toDateString()}. Please see the front desk.",
                    ], 422);
                }

                return response()->json([
                    'message' => 'We could not check you in. Please see the front desk.',
                ], 422);
            }

            $gymSettings = $qr->gym?->settings ?? [];
            $duesPolicy = $gymSettings['dues_policy'] ?? 'allow_with_warning';
            $outstanding = (float) ($member->outstanding_balance ?? 0);

            if ($duesPolicy === 'block_until_paid' && $outstanding > 0) {
                return response()->json([
                    'message' => "Please pay your pending dues of ₹{$outstanding} at the front desk.",
                    'dues_blocked' => true,
                    'outstanding_balance' => $outstanding,
                ], 422);
            }

            $alreadyCheckedIn = AttendanceLog::where('member_id', $member->id)
                ->whereDate('check_in_at', now()->toDateString())
                ->whereNull('check_out_at')
                ->first();

            if ($alreadyCheckedIn) {
                return response()->json([
                    'already_checked_in' => true,
                    'message' => "You have already checked in today at {$alreadyCheckedIn->check_in_at->format('h:i A')}.",
                    'check_in_time' => $alreadyCheckedIn->check_in_at->format('h:i A'),
                    'member' => [
                        'first_name' => $member->first_name,
                        'name' => $member->first_name,
                        'member_code' => $member->member_code,
                        'plan_name' => $activeMembership->plan?->name ?? 'Active Plan',
                    ],
                ], 200);
            }

            // Signed confirmation token valid for 15 minutes
            $timestamp = time();
            $payload = "{$member->id}|{$qr->id}|{$qr->branch_id}|{$timestamp}";
            $signature = hash_hmac('sha256', $payload, config('app.key'));
            $confirmationToken = base64_encode("{$payload}|{$signature}");

            $daysLeft = $activeMembership->daysLeft();
            $lastDay = $daysLeft === 0;

            return response()->json([
                'success' => true,
                'last_day' => $lastDay,
                'message' => $lastDay
                    ? 'Today is the last day of your membership.'
                    : 'Verified. Tap confirm to check in.',
                'member' => [
                    'first_name' => $member->first_name,
                    'name' => $member->first_name,
                    'member_code' => $member->member_code,
                    'phone' => $this->maskPhone($member->phone),
                    'plan_name' => $activeMembership->plan?->name ?? 'Standard Membership',
                    'end_date' => $activeMembership->end_date?->toDateString(),
                    'days_left' => $daysLeft,
                    'days_remaining' => $daysLeft,
                    'last_day' => $lastDay,
                    'outstanding_balance' => $outstanding,
                    'dues_warning' => ($duesPolicy === 'allow_with_warning' && $outstanding > 0)
                        ? "Notice: You have pending dues of ₹{$outstanding}. Please pay at the front desk."
                        : null,
                ],
                'confirmation_token' => $confirmationToken,
            ]);
        });
    }

    /**
     * Confirm attendance check-in after member verification
     */
    public function confirm(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'confirmation_token' => ['required', 'string'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $qr = GymQrCode::withoutGlobalScopes()
            ->where('token', $validated['token'])
            ->where('is_active', true)
            ->first();

        if (!$qr) {
            return response()->json([
                'message' => 'Invalid or revoked QR code.',
            ], 404);
        }

        return CurrentGym::run($qr->gym_id, function () use ($request, $qr, $validated) {
            $qr->load(['branch', 'gym']);

            // Decode and verify confirmation token
            $decoded = base64_decode($validated['confirmation_token'], true);
            if (!$decoded) {
                return response()->json(['message' => 'Invalid confirmation token.'], 403);
            }

            $parts = explode('|', $decoded);
            if (count($parts) !== 5) {
                return response()->json(['message' => 'Malformed confirmation token.'], 403);
            }

            [$memberId, $qrId, $branchId, $timestamp, $signature] = $parts;

            // Verify HMAC
            $expectedPayload = "{$memberId}|{$qrId}|{$branchId}|{$timestamp}";
            $expectedSignature = hash_hmac('sha256', $expectedPayload, config('app.key'));

            if (!hash_equals($expectedSignature, $signature)) {
                return response()->json(['message' => 'Confirmation token signature is invalid or tampered.'], 403);
            }

            // Expiration check (15 minutes)
            if (time() - (int) $timestamp > 900) {
                return response()->json(['message' => 'Confirmation session expired. Please verify your number again.'], 422);
            }

            // Validate QR match
            if ((int) $qrId !== $qr->id || (int) $branchId !== $qr->branch_id) {
                return response()->json(['message' => 'QR token and confirmation context mismatch.'], 403);
            }

            $member = Member::with('activeMembership.plan')->where('gym_id', $qr->gym_id)->findOrFail((int) $memberId);
            $activeMembership = $member->activeMembership;
            if ($member->status === 'inactive' || !$activeMembership || !$activeMembership->isValidOn()) {
                return response()->json(['message' => 'We could not check you in. Please see the front desk.'], 422);
            }

            // Verify Geolocation if QR requires location
            if ($qr->require_location && $qr->latitude !== null && $qr->longitude !== null) {
                $userLat = $validated['latitude'] ?? null;
                $userLon = $validated['longitude'] ?? null;

                if ($userLat === null || $userLon === null) {
                    return response()->json([
                        'message' => 'Gym policy requires GPS location verification. Please allow location permissions to check in.',
                    ], 422);
                }

                $distance = $qr->distanceMeters((float) $userLat, (float) $userLon);
                if ($distance !== null && $distance > $qr->radius_meters) {
                    return response()->json([
                        'message' => "Location verification failed: You are {$distance}m away from the gym entrance (maximum allowed: {$qr->radius_meters}m).",
                    ], 422);
                }
            }

            return DB::transaction(function () use ($qr, $member, $activeMembership, $validated, $request) {
                // Re-check duplicate check-in today inside transaction
                $alreadyCheckedIn = AttendanceLog::where('member_id', $member->id)
                    ->whereDate('check_in_at', now()->toDateString())
                    ->whereNull('check_out_at')
                    ->lockForUpdate()
                    ->first();

                if ($alreadyCheckedIn) {
                    return response()->json([
                        'already_checked_in' => true,
                        'message' => "You are already checked in today at {$alreadyCheckedIn->check_in_at->format('h:i A')}.",
                        'check_in_time' => $alreadyCheckedIn->check_in_at->format('h:i A'),
                        'branch_name' => $qr->branch?->name,
                    ], 200);
                }

                $log = AttendanceLog::create([
                    'gym_id' => $qr->gym_id,
                    'branch_id' => $qr->branch_id,
                    'member_id' => $member->id,
                    'person_type' => 'member',
                    'gym_qr_code_id' => $qr->id,
                    'qr_reference' => $qr->code,
                    'check_in_at' => now(),
                    'method' => 'qr_self_check_in',
                    'latitude' => $validated['latitude'] ?? null,
                    'longitude' => $validated['longitude'] ?? null,
                    'verified_by_user_id' => null,
                ]);

                AuditLog::create([
                    'gym_id' => $qr->gym_id,
                    'branch_id' => $qr->branch_id,
                    'event' => 'member.self_check_in',
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'payload' => [
                        'member_id' => $member->id,
                        'member_code' => $member->member_code,
                        'qr_id' => $qr->id,
                        'log_id' => $log->id,
                    ],
                ]);

                return response()->json([
                    'success' => true,
                    'message' => "Welcome, {$member->first_name}! Your attendance has been marked successfully.",
                    'check_in_time' => $log->check_in_at->format('h:i A'),
                    'check_in_date' => $log->check_in_at->toDateString(),
                    'branch_name' => $qr->branch?->name,
                    'first_name' => $member->first_name,
                    'member_name' => $member->first_name,
                    'member_code' => $member->member_code,
                    'plan_name' => $activeMembership->plan?->name ?? 'Standard Membership',
                    'log_id' => $log->id,
                ], 201);
            });
        });
    }

    /**
     * Public endpoint: Initialize 1-Day Visitor Pass order
     */
    public function visitorOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['nullable', 'string'],
            'gym_slug' => ['nullable', 'string'],
            'branch_code' => ['nullable', 'string'],
            'full_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:150'],
            'gender' => ['nullable', 'string', 'in:male,female,other'],
            'emergency_contact' => ['nullable', 'string', 'max:20'],
        ]);

        $branch = null;

        if (!empty($validated['token'])) {
            $qr = GymQrCode::withoutGlobalScopes()
                ->where('token', $validated['token'])
                ->where('is_active', true)
                ->first();

            if ($qr) {
                $branch = Branch::withoutGlobalScopes()->where('id', $qr->branch_id)->first();
            }
        }

        if (!$branch && !empty($validated['gym_slug']) && !empty($validated['branch_code'])) {
            $gym = Gym::withoutGlobalScopes()->where('slug', $validated['gym_slug'])->first();
            if ($gym) {
                $branch = Branch::withoutGlobalScopes()
                    ->where('gym_id', $gym->id)
                    ->where(function ($q) use ($validated) {
                        $q->where('code', $validated['branch_code'])
                          ->orWhere('id', is_numeric($validated['branch_code']) ? (int)$validated['branch_code'] : 0);
                    })
                    ->first();
            }
        }

        if (!$branch) {
            return response()->json([
                'message' => 'Unable to determine facility branch for visitor pass order.',
            ], 404);
        }

        $gym = Gym::withoutGlobalScopes()->findOrFail($branch->gym_id);
        $gateway = app(\App\Services\PaymentGatewayResolver::class)->forGym($gym);
        if (!$gateway) {
            return response()->json([
                'code' => 'online_pay_off',
                'message' => 'Online payment is not available at this gym. Please pay at the counter.',
            ], 422);
        }

        try {
            $pass = $this->visitorPassService->createPendingPass($branch, $validated);

            $payload = [
                'success' => true,
                'pass_code' => $pass->pass_code,
                'pass_id' => $pass->id,
                'order_id' => $pass->razorpay_order_id,
                'razorpay_key_id' => $gateway->keyId(),
                'amount_paise' => (int) round($pass->total_amount * 100),
                'pricing' => [
                    'base_price' => $pass->base_amount,
                    'gst_rate' => $pass->gst_rate,
                    'gst_amount' => $pass->gst_amount,
                    'total_amount' => $pass->total_amount,
                    'currency' => $pass->currency,
                ],
                'visitor' => [
                    'full_name' => $pass->full_name,
                    'phone' => $pass->phone,
                    'email' => $pass->email,
                ],
                'gym_name' => $branch->gym?->name ?? 'Gym Facility',
                'branch_name' => $branch->name,
            ];

            if ($gateway->isFake()) {
                $payload['fake'] = true;
            }

            return response()->json($payload, 201);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Public endpoint: Verify visitor payment & activate 1-day pass
     */
    public function visitorVerifyPayment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pass_code' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        try {
            $result = $this->visitorPassService->verifyAndConfirmPayment(
                passCode: $validated['pass_code'],
                orderId: $validated['razorpay_order_id'],
                paymentId: $validated['razorpay_payment_id'],
                signature: $validated['razorpay_signature']
            );

            return response()->json($result);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Razorpay Server-to-Server Webhook (legacy route delegates to unified RazorpayWebhookController)
     */
    public function razorpayWebhook(Request $request): JsonResponse
    {
        return app(RazorpayWebhookController::class)->visitorPass($request);
    }

    /**
     * Authenticated Staff/Turnstile Endpoint: Scan Member Pass QR
     */
    public function scanMemberPass(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pass_payload' => ['required', 'string'],
            'branch_id' => ['nullable', 'integer'],
            'override' => ['nullable', 'boolean'],
            'reason_note' => ['nullable', 'string', 'max:255'],
        ]);

        $gymId = CurrentGym::require();
        $payloadRaw = trim($validated['pass_payload']);

        // Check if JSON payload (from new rich pass QR)
        $memberCode = $payloadRaw;
        if (str_starts_with($payloadRaw, '{') && str_ends_with($payloadRaw, '}')) {
            $decoded = json_decode($payloadRaw, true);
            if (isset($decoded['code'])) {
                $memberCode = $decoded['code'];
            }
        } elseif (str_starts_with($payloadRaw, 'MEM:')) {
            $memberCode = substr($payloadRaw, 4);
        }

        $member = Member::with(['activeMembership.plan', 'primaryBranch'])
            ->where('gym_id', $gymId)
            ->where(function ($q) use ($memberCode) {
                $q->where('member_code', $memberCode)
                  ->orWhere('phone', $memberCode)
                  ->orWhere('id', is_numeric($memberCode) ? (int)$memberCode : 0);
            })
            ->first();

        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Unrecognized member QR pass.',
            ], 404);
        }

        $eligibility = $member->attendanceEligibility();
        $isOverride = false;
        $reasonNote = trim((string) ($validated['reason_note'] ?? ''));

        if (!$eligibility['valid']) {
            if (!$request->boolean('override') || $reasonNote === '') {
                return response()->json([
                    'success' => false,
                    'reason' => $eligibility['reason'],
                    'first_name' => $member->first_name,
                    'message' => ($request->boolean('override') && $reasonNote === '')
                        ? 'Please provide reason_note to override check-in.'
                        : $eligibility['message'],
                    'member' => $member,
                ], 422);
            }
            $isOverride = true;
        }

        $branchId = $validated['branch_id'] ?? $member->primary_branch_id;

        // Check duplicate check-in today
        $already = AttendanceLog::where('member_id', $member->id)
            ->whereDate('check_in_at', now()->toDateString())
            ->whereNull('check_out_at')
            ->first();

        if ($already) {
            return response()->json([
                'success' => true,
                'already_checked_in' => true,
                'message' => "{$member->full_name} already checked in at {$already->check_in_at->format('h:i A')}.",
                'member' => $member,
            ]);
        }

        $log = AttendanceLog::create([
            'gym_id' => $gymId,
            'branch_id' => $branchId,
            'member_id' => $member->id,
            'person_type' => 'member',
            'check_in_at' => now(),
            'method' => 'turnstile_qr',
            'qr_reference' => $member->member_code,
            'verified_by_user_id' => $request->user()?->id,
            'notes' => $isOverride
                ? "Override ({$eligibility['reason']}): {$reasonNote}"
                : 'Scanner check-in by staff',
        ]);

        if ($isOverride) {
            AuditLog::record('attendance.override', [
                'member_id' => $member->id,
                'branch_id' => $branchId,
                'reason' => $eligibility['reason'],
                'reason_note' => $reasonNote,
                'log_id' => $log->id,
            ], $branchId);
        }

        return response()->json([
            'success' => true,
            'message' => "Check-in recorded for {$member->full_name}.",
            'log' => $log,
            'member' => $member,
        ], 201);
    }

    private function extractIndianPhone10(string $input): ?string
    {
        $collapsed = preg_replace('/[\s\-()]+/', '', $input);
        if ($collapsed === null || $collapsed === '') {
            return null;
        }

        if (preg_match('/^(?:\+?91|0)?(\d{10})$/', $collapsed, $m)) {
            return $m[1];
        }

        return null;
    }

    private function looksLikeMemberCode(string $input): bool
    {
        if (!preg_match('/^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/', $input)) {
            return false;
        }

        return str_contains($input, '-') || (preg_match('/[A-Za-z]/', $input) === 1 && preg_match('/\d/', $input) === 1);
    }

    private function maskPhone(?string $phone): string
    {
        $digits = preg_replace('/[^0-9]/', '', (string) $phone);
        if (strlen($digits) >= 10) {
            $d10 = substr($digits, -10);

            return substr($d10, 0, 2) . '•••••' . substr($d10, -3);
        }
        if (strlen($digits) >= 4) {
            return substr($digits, 0, 2) . '•••••' . substr($digits, -2);
        }

        return '•••••';
    }
}
