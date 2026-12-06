<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureGymAccess;
use App\Models\AuditLog;
use App\Models\Gym;
use App\Models\Member;
use App\Models\User;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MemberAccessController extends Controller
{
    /**
     * Staff creates or refreshes a 48-hour single-use onboarding link for a member.
     */
    public function sendAccess(Request $request, int $id): JsonResponse
    {
        $gym = CurrentGym::get();
        if (!$gym) {
            abort(403, 'Gym context required.');
        }

        $validated = $request->validate([
            'language' => ['nullable', 'in:en,hi,mr'],
        ]);

        $member = Member::findOrFail($id);

        $digits = preg_replace('/\D/', '', (string) $member->phone);
        if (strlen($digits) < 10) {
            return response()->json([
                'message' => 'Member needs a 10-digit mobile number before sending app access.',
            ], 422);
        }
        $normalizedPhone = substr($digits, -10);

        $gymSettings = $gym->settings ?? [];
        $defaultLang = in_array($gymSettings['receipt_language'] ?? null, ['en', 'hi', 'mr'], true)
            ? $gymSettings['receipt_language']
            : ($request->user()->language ?: 'en');
        $lang = $validated['language'] ?? $defaultLang;
        if (!in_array($lang, ['en', 'hi', 'mr'], true)) {
            $lang = 'en';
        }

        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $tokenHash = hash('sha256', $token);
        $expiresAt = now()->addHours(48);

        $memberUser = DB::transaction(function () use ($member, $gym, $normalizedPhone, $lang, $tokenHash, $expiresAt, $request) {
            $user = User::withTrashed()
                ->where('gym_id', $gym->id)
                ->where('role', User::ROLE_MEMBER)
                ->where('member_id', $member->id)
                ->first();

            if ($user && $user->trashed()) {
                $user->restore();
            }

            if (!$user) {
                $baseEmail = "m{$member->id}.g{$gym->id}@member.local";
                $email = User::withTrashed()->where('email', $baseEmail)->exists()
                    ? "m{$member->id}.g{$gym->id}." . Str::lower(Str::random(4)) . '@member.local'
                    : $baseEmail;

                $user = User::create([
                    'gym_id' => $gym->id,
                    'primary_branch_id' => $member->primary_branch_id,
                    'member_id' => $member->id,
                    'name' => $member->full_name,
                    'email' => $email,
                    'phone' => $normalizedPhone,
                    'password' => Str::random(40),
                    'role' => User::ROLE_MEMBER,
                    'language' => $lang,
                    'must_set_pin' => true,
                    'is_active' => true,
                ]);
            } else {
                $user->update([
                    'primary_branch_id' => $member->primary_branch_id,
                    'name' => $member->full_name,
                    'phone' => $normalizedPhone,
                    'language' => $lang,
                    'must_set_pin' => true,
                    'is_active' => true,
                ]);
            }

            // Expire all previous unused access links for this member
            DB::table('member_access_links')
                ->where('gym_id', $gym->id)
                ->where('member_id', $member->id)
                ->whereNull('used_at')
                ->where('expires_at', '>', now())
                ->update([
                    'expires_at' => now()->subSecond(),
                    'updated_at' => now(),
                ]);

            DB::table('member_access_links')->insert([
                'gym_id' => $gym->id,
                'member_id' => $member->id,
                'user_id' => $user->id,
                'token_hash' => $tokenHash,
                'expires_at' => $expiresAt,
                'created_by_user_id' => $request->user()->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $user;
        });

        $appUrl = rtrim((string) config('app.url'), '/');
        $url = "{$appUrl}/m/{$token}";
        $message = $this->buildAccessMessage($gym->name, $member->first_name, $url, $lang);

        AuditLog::record('member.app_access_sent', [
            'member_id' => $member->id,
            'user_id' => $memberUser->id,
            'language' => $lang,
        ], $member->primary_branch_id);

        return response()->json([
            'url' => $url,
            'expires_at' => $expiresAt->toIso8601String(),
            'message' => $message,
        ], 201);
    }

    /**
     * Public validation of a member onboarding access link.
     */
    public function showToken(string $token): JsonResponse
    {
        $resolved = $this->resolveValidLink($token);
        if (!$resolved) {
            return response()->json([
                'message' => 'This link has expired. Ask the gym to send a new one.',
            ], 410);
        }

        ['gym' => $gym, 'member' => $member] = $resolved;

        return response()->json([
            'gym_name' => $gym->name,
            'gym_phone' => $gym->phone,
            'first_name' => $member->first_name,
            'needs_pin' => true,
        ]);
    }

    /**
     * Public completion of member onboarding: set 4-6 digit PIN and issue 90-day Sanctum token.
     */
    public function consumeToken(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'pin' => ['required', 'string', 'regex:/^\d{4,6}$/', 'confirmed'],
        ], [
            'pin.regex' => 'Enter a 4 to 6 digit PIN.',
        ]);

        if ($this->isWeakPin($validated['pin'])) {
            throw ValidationException::withMessages([
                'pin' => ['Choose a stronger PIN (avoid 0000, 1111, or 1234).'],
            ]);
        }

        $tokenHash = hash('sha256', $token);

        $result = DB::transaction(function () use ($tokenHash, $validated) {
            $link = DB::table('member_access_links')
                ->where('token_hash', $tokenHash)
                ->lockForUpdate()
                ->first();

            if (!$link || $link->used_at !== null || Carbon::parse($link->expires_at)->isPast()) {
                return null;
            }

            $gym = Gym::find($link->gym_id);
            if (!$gym || $gym->status === Gym::STATUS_SUSPENDED || $gym->trashed()) {
                return null;
            }

            return CurrentGym::run($gym, function () use ($link, $validated) {
                $user = User::where('gym_id', $link->gym_id)
                    ->where('id', $link->user_id)
                    ->where('role', User::ROLE_MEMBER)
                    ->first();

                $member = Member::where('gym_id', $link->gym_id)
                    ->where('id', $link->member_id)
                    ->first();

                if (!$user || !$member) {
                    return null;
                }

                $user->pin_hash = Hash::make($validated['pin']);
                $user->must_set_pin = false;
                $user->is_active = true;
                $user->save();

                DB::table('member_access_links')
                    ->where('id', $link->id)
                    ->update(['used_at' => now(), 'updated_at' => now()]);

                $authToken = $user->createToken('gym-pwa', ['*'], now()->addDays(90))->plainTextToken;

                return [
                    'token' => $authToken,
                    'user' => AuthController::presentUser($user),
                ];
            });
        });

        if (!$result) {
            return response()->json([
                'message' => 'This link has expired. Ask the gym to send a new one.',
            ], 410);
        }

        return response()->json($result);
    }

    /**
     * Member login via 10-digit mobile + 4-6 digit PIN with multi-gym/family chooser & 5-try lockout.
     */
    public function memberLogin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string'],
            'pin' => ['required', 'string', 'regex:/^\d{4,6}$/'],
            'choice_id' => ['nullable', 'string'],
        ], [
            'pin.regex' => 'Enter your 4 to 6 digit PIN.',
        ]);

        $digits = preg_replace('/\D/', '', $validated['phone']);
        if (strlen($digits) < 10) {
            return response()->json(['message' => 'Mobile number or PIN is wrong.'], 422);
        }
        $last10 = substr($digits, -10);
        $rateKey = "member-pin:{$last10}";

        if (RateLimiter::tooManyAttempts($rateKey, 5)) {
            return response()->json([
                'message' => 'Too many tries. Wait 15 minutes or ask the gym to send a new link.',
            ], 429);
        }

        $candidates = User::with('gym')
            ->where('role', User::ROLE_MEMBER)
            ->where('is_active', true)
            ->whereNotNull('pin_hash')
            ->where(function ($q) use ($last10) {
                $q->where('phone', $last10)
                  ->orWhere('phone', 'like', "%{$last10}");
            })
            ->get()
            ->filter(function (User $u) use ($last10) {
                $uDigits = preg_replace('/\D/', '', (string) $u->phone);
                return strlen($uDigits) >= 10 && substr($uDigits, -10) === $last10;
            });

        $matched = $candidates->filter(function (User $u) use ($validated) {
            if (!Hash::check($validated['pin'], (string) $u->pin_hash)) {
                return false;
            }
            $block = EnsureGymAccess::blockReason($u);
            return $block === null;
        })->values();

        if ($matched->isEmpty()) {
            RateLimiter::hit($rateKey, 15 * 60);
            if (RateLimiter::tooManyAttempts($rateKey, 5)) {
                return response()->json([
                    'message' => 'Too many tries. Wait 15 minutes or ask the gym to send a new link.',
                ], 429);
            }

            return response()->json(['message' => 'Mobile number or PIN is wrong.'], 422);
        }

        // Handle signed profile chooser when 2+ member profiles share phone + PIN
        if ($matched->count() > 1) {
            if (!empty($validated['choice_id'])) {
                $chosenUserId = $this->decodeChoiceId($validated['choice_id'], $last10);
                if (!$chosenUserId) {
                    return response()->json(['message' => 'Selected profile is invalid or expired.'], 422);
                }

                $chosen = $matched->firstWhere('id', $chosenUserId);
                if (!$chosen) {
                    return response()->json(['message' => 'Selected profile is invalid or expired.'], 422);
                }

                RateLimiter::clear($rateKey);
                $token = $chosen->createToken('gym-pwa', ['*'], now()->addDays(90))->plainTextToken;
                return response()->json([
                    'token' => $token,
                    'user' => AuthController::presentUser($chosen),
                ]);
            }

            $choices = $matched->map(function (User $u) use ($last10) {
                $firstName = $u->gym
                    ? CurrentGym::run($u->gym, fn () => Member::where('id', $u->member_id)->value('first_name'))
                    : null;
                return [
                    'choice_id' => $this->encodeChoiceId($u->id, $last10),
                    'gym_name' => $u->gym?->name ?? 'Gym',
                    'first_name' => $firstName ?: explode(' ', trim($u->name))[0],
                ];
            })->all();

            return response()->json(['choose' => $choices]);
        }

        /** @var User $user */
        $user = $matched->first();
        RateLimiter::clear($rateKey);
        $token = $user->createToken('gym-pwa', ['*'], now()->addDays(90))->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => AuthController::presentUser($user),
        ]);
    }

    /**
     * Resolve an unused, unexpired token and load gym + member inside CurrentGym::run.
     *
     * @return array{link: object, gym: Gym, member: Member}|null
     */
    protected function resolveValidLink(string $token): ?array
    {
        $link = DB::table('member_access_links')
            ->where('token_hash', hash('sha256', $token))
            ->first();

        if (!$link || $link->used_at !== null || Carbon::parse($link->expires_at)->isPast()) {
            return null;
        }

        $gym = Gym::find($link->gym_id);
        if (!$gym || $gym->status === Gym::STATUS_SUSPENDED || $gym->trashed()) {
            return null;
        }

        $member = CurrentGym::run($gym, fn () => Member::where('gym_id', $gym->id)->find($link->member_id));
        if (!$member) {
            return null;
        }

        return ['link' => $link, 'gym' => $gym, 'member' => $member];
    }

    protected function isWeakPin(string $pin): bool
    {
        if (preg_match('/^(\d)\1+$/', $pin) === 1) {
            return true;
        }

        $len = strlen($pin);
        $asc = true;
        $desc = true;
        for ($i = 1; $i < $len; $i++) {
            $prev = (int) $pin[$i - 1];
            $curr = (int) $pin[$i];
            if ($curr !== ($prev + 1) % 10) {
                $asc = false;
            }
            if ($curr !== ($prev + 9) % 10) {
                $desc = false;
            }
        }

        return $asc || $desc;
    }

    protected function encodeChoiceId(int $userId, string $last10): string
    {
        return Crypt::encryptString(json_encode([
            'uid' => $userId,
            'phone' => $last10,
            'exp' => now()->addMinutes(5)->timestamp,
        ]));
    }

    protected function decodeChoiceId(string $choiceId, string $last10): ?int
    {
        try {
            $payload = json_decode(Crypt::decryptString($choiceId), true);
            if (!is_array($payload)) {
                return null;
            }
            if (($payload['phone'] ?? '') !== $last10) {
                return null;
            }
            if (($payload['exp'] ?? 0) < now()->timestamp) {
                return null;
            }
            return isset($payload['uid']) ? (int) $payload['uid'] : null;
        } catch (\Throwable) {
            return null;
        }
    }

    protected function buildAccessMessage(string $gymName, string $firstName, string $url, string $lang): string
    {
        if ($lang === 'hi') {
            return "नमस्ते {$firstName}! *{$gymName}* ऐप में आपका स्वागत है।\n\n"
                . "अपना 4 अंकों का पिन सेट करने और वर्कआउट, पास और फीस देखने के लिए इस लिंक पर टैप करें:\n"
                . "{$url}\n\n"
                . "(यह लिंक 48 घंटे के लिए वैध है।)";
        }

        if ($lang === 'mr') {
            return "नमस्कार {$firstName}! *{$gymName}* ॲपमध्ये तुमचे स्वागत आहे.\n\n"
                . "तुमचा 4 अंकी पिन सेट करण्यासाठी आणि वर्कआउट, पास व फी पाहण्यासाठी या लिंकवर टॅप करा:\n"
                . "{$url}\n\n"
                . "(ही लिंक 48 तासांसाठी वैध आहे.)";
        }

        return "Hi {$firstName}! Welcome to *{$gymName}*.\n\n"
            . "Tap this link to set a 4-digit PIN and open your gym app (workouts, pass, fees):\n"
            . "{$url}\n\n"
            . "(Link valid for 48 hours.)";
    }
}
