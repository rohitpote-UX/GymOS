<?php

namespace App\Support;

use App\Models\Member;

/**
 * Short-lived, signed member pass token shown as the member's QR code.
 *
 * Format: "GP1.<base64url(member_id.gym_id.exp)>.<base64url(hmac)>"
 * The token lives 60 seconds, so a screenshot cannot be reused later.
 */
class MemberPassToken
{
    public const PREFIX = 'GP1.';
    public const TTL_SECONDS = 60;

    /** @return array{token: string, expires_at: int} */
    public static function issue(Member $member, int $ttl = self::TTL_SECONDS): array
    {
        $exp = time() + $ttl;
        $payload = $member->id . '.' . $member->gym_id . '.' . $exp;

        return [
            'token' => self::PREFIX . self::b64($payload) . '.' . self::b64(self::sign($payload)),
            'expires_at' => $exp,
        ];
    }

    public static function looksLikeToken(string $value): bool
    {
        return str_starts_with($value, self::PREFIX);
    }

    /**
     * @return array{ok: bool, member_id?: int, gym_id?: int, error?: string}
     *         error: 'invalid' (tampered / malformed) or 'expired'
     */
    public static function verify(string $token): array
    {
        if (!self::looksLikeToken($token)) {
            return ['ok' => false, 'error' => 'invalid'];
        }

        $parts = explode('.', substr($token, strlen(self::PREFIX)));
        if (count($parts) !== 2) {
            return ['ok' => false, 'error' => 'invalid'];
        }

        $payload = self::unb64($parts[0]);
        $signature = self::unb64($parts[1]);
        if ($payload === null || $signature === null || !hash_equals(self::sign($payload), $signature)) {
            return ['ok' => false, 'error' => 'invalid'];
        }

        $fields = explode('.', $payload);
        if (count($fields) !== 3 || !ctype_digit($fields[0]) || !ctype_digit($fields[1]) || !ctype_digit($fields[2])) {
            return ['ok' => false, 'error' => 'invalid'];
        }

        if ((int) $fields[2] < time()) {
            return ['ok' => false, 'error' => 'expired'];
        }

        return ['ok' => true, 'member_id' => (int) $fields[0], 'gym_id' => (int) $fields[1]];
    }

    private static function sign(string $payload): string
    {
        return hash_hmac('sha256', 'member-pass|' . $payload, (string) config('app.key'), true);
    }

    private static function b64(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    private static function unb64(string $value): ?string
    {
        $decoded = base64_decode(strtr($value, '-_', '+/'), true);

        return $decoded === false ? null : $decoded;
    }
}
