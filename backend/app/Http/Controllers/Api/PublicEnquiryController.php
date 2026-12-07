<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\Lead;
use App\Models\MembershipPlan;
use App\Services\MembershipSaleService;
use App\Support\CurrentGym;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public "Enquiry form" opened from the gym's QR poster or a shared link.
 * Gym and branch come only from the URL (slug + branch code), never from the body.
 * Rate-limited per IP like self check-in; a hidden "website" field traps bots.
 */
class PublicEnquiryController extends Controller
{
    private const GOALS = ['weight_loss', 'muscle_gain', 'general_fitness', 'bodybuilding', 'personal_training', 'other'];

    public function info(string $gymSlug, string $branchCode): JsonResponse
    {
        [$gym, $branch] = $this->resolve($gymSlug, $branchCode);
        if (!$gym) {
            return response()->json(['message' => 'This enquiry link is not valid.'], 404);
        }

        $plans = CurrentGym::run($gym->id, fn () => MembershipPlan::query()
            ->where('is_active', true)
            ->orderBy('price')
            ->limit(6)
            ->get(['id', 'name', 'duration_days', 'price']));

        return response()->json([
            'gym' => ['name' => $gym->name, 'logo_url' => $gym->logo_url ?? null],
            'branch' => ['name' => $branch->name, 'city' => $branch->city ?? null],
            'plans' => $plans,
        ]);
    }

    public function submit(Request $request, string $gymSlug, string $branchCode): JsonResponse
    {
        [$gym, $branch] = $this->resolve($gymSlug, $branchCode);
        if (!$gym) {
            return response()->json(['message' => 'This enquiry link is not valid.'], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'max:20'],
            'fitness_goal' => ['nullable', 'in:' . implode(',', self::GOALS)],
            'preferred_time' => ['nullable', 'in:morning,afternoon,evening'],
            'message' => ['nullable', 'string', 'max:300'],
            'website' => ['nullable', 'string', 'max:0'], // honeypot: real people never fill it
        ]);

        $phone = MembershipSaleService::normalizePhone($validated['phone']);
        if (!preg_match('/^[6-9]\d{9}$/', $phone)) {
            return response()->json(['message' => 'Please enter a 10-digit mobile number.', 'errors' => ['phone' => ['Please enter a 10-digit mobile number.']]], 422);
        }

        return CurrentGym::run($gym->id, function () use ($gym, $branch, $validated, $phone) {
            $notes = trim(implode("\n", array_filter([
                'From enquiry form (QR / link).',
                !empty($validated['preferred_time']) ? 'Best time: ' . $validated['preferred_time'] : null,
                $validated['message'] ?? null,
            ])));

            // Same person again? Bring their open enquiry back to the top instead of a duplicate.
            $existing = LeadController::duplicateFor($gym->id, $phone);
            if ($existing && $existing['kind'] === 'lead') {
                $lead = Lead::find($existing['id']);
                $lead?->update([
                    'followup_date' => now()->toDateString(),
                    'notes' => trim(($lead->notes ? $lead->notes . "\n" : '') . $notes),
                ]);
            } else {
                // A member asking again still becomes an enquiry (e.g. for PT); staff see the member hint.
                $lead = Lead::create([
                    'gym_id' => $gym->id,
                    'branch_id' => $branch->id,
                    'name' => trim($validated['name']),
                    'phone' => $phone,
                    'gender' => 'other',
                    'source' => 'website',
                    'fitness_goal' => $validated['fitness_goal'] ?? 'general_fitness',
                    'status' => 'new',
                    'followup_date' => now()->toDateString(),
                    'notes' => $notes,
                ]);
                AuditLog::record('lead.public_enquiry', ['lead_id' => $lead->id], $branch->id);
            }

            // Same answer either way: never reveal whether this phone is known.
            return response()->json(['ok' => true, 'message' => 'Thank you. The gym will call you soon.'], 201);
        });
    }

    /** @return array{0: ?Gym, 1: ?Branch} */
    private function resolve(string $gymSlug, string $branchCode): array
    {
        $gym = Gym::withoutGlobalScopes()->where('slug', $gymSlug)->first();
        if (!$gym || in_array($gym->status, ['suspended', 'cancelled'], true)) {
            return [null, null];
        }
        $branch = Branch::withoutGlobalScopes()
            ->where('gym_id', $gym->id)
            ->where('is_active', true)
            ->whereRaw('UPPER(code) = ?', [strtoupper(trim($branchCode))])
            ->first();

        return $branch ? [$gym, $branch] : [null, null];
    }
}
