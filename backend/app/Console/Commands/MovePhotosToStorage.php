<?php

namespace App\Console\Commands;

use App\Models\Gym;
use App\Models\Member;
use App\Support\CurrentGym;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class MovePhotosToStorage extends Command
{
    protected $signature = 'members:move-photos-to-storage {--apply : Write decoded images to public disk and save photo_path}';

    protected $description = 'Migrate legacy base64 members.photo_data blobs to public storage without deleting photo_data.';

    public function handle(): int
    {
        $apply = (bool) $this->option('apply');
        $modeLabel = $apply ? 'APPLY' : 'DRY RUN';
        $this->info("members:move-photos-to-storage [{$modeLabel}]");

        $totalMoved = 0;
        $totalSkipped = 0;
        $totalFailed = 0;

        $gyms = Gym::withoutGlobalScopes()->orderBy('id')->get();

        foreach ($gyms as $gym) {
            CurrentGym::run($gym, function () use ($gym, $apply, &$totalMoved, &$totalSkipped, &$totalFailed) {
                $moved = 0;
                $skipped = 0;
                $failed = 0;

                Member::where('gym_id', $gym->id)
                    ->whereNotNull('photo_data')
                    ->where('photo_data', '!=', '')
                    ->whereNull('photo_path')
                    ->orderBy('id')
                    ->chunkById(50, function ($members) use ($gym, $apply, &$moved, &$skipped, &$failed) {
                        foreach ($members as $member) {
                            $decoded = self::decodeBase64Image((string) $member->photo_data);
                            if ($decoded === null) {
                                $failed++;
                                $this->warn("  [skip/invalid] Member #{$member->id} (gym #{$gym->id}): unreadable image data");
                                continue;
                            }

                            [$bytes, $ext] = $decoded;
                            [$outBytes, $outExt] = self::optimizeImageBytes($bytes, $ext);

                            $hash = substr(sha1($outBytes), 0, 12);
                            $path = "members/{$gym->id}/{$member->id}-{$hash}.{$outExt}";

                            if ($apply) {
                                Storage::disk('public')->put($path, $outBytes);
                                $member->photo_path = $path;
                                $member->save();
                            }

                            $moved++;
                        }
                    });

                $totalMoved += $moved;
                $totalSkipped += $skipped;
                $totalFailed += $failed;

                $verb = $apply ? 'moved' : 'would_move';
                $this->line("Gym #{$gym->id} ({$gym->slug}): {$verb}={$moved}, skipped={$skipped}, failed={$failed}");
            });
        }

        $verb = $apply ? 'Moved' : 'Would move';
        $this->info("Summary [{$modeLabel}]: {$verb} {$totalMoved} photo(s), skipped {$totalSkipped}, failed {$totalFailed}.");

        return self::SUCCESS;
    }

    /**
     * Decode data URI or raw base64 into [binary, extension], rejecting oversized or invalid payloads.
     *
     * @return array{0: string, 1: string}|null
     */
    public static function decodeBase64Image(string $raw): ?array
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return null;
        }

        $ext = null;
        $base64 = $trimmed;

        if (preg_match('/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/s', $trimmed, $matches)) {
            $mimeSubtype = strtolower($matches[1]);
            $ext = match ($mimeSubtype) {
                'jpeg', 'jpg' => 'jpg',
                'png' => 'png',
                'webp' => 'webp',
                default => null,
            };
            if ($ext === null) {
                return null;
            }
            $base64 = $matches[2];
        }

        $bytes = base64_decode(str_replace(["\r", "\n", ' '], '', $base64), true);
        if ($bytes === false || strlen($bytes) < 12 || strlen($bytes) > 5 * 1024 * 1024) {
            return null;
        }

        if ($ext === null) {
            $ext = self::sniffExtension($bytes);
            if ($ext === null) {
                return null;
            }
        }

        return [$bytes, $ext];
    }

    public static function sniffExtension(string $bytes): ?string
    {
        if (str_starts_with($bytes, "\xFF\xD8\xFF")) {
            return 'jpg';
        }
        if (str_starts_with($bytes, "\x89PNG\r\n\x1a\n")) {
            return 'png';
        }
        if (strlen($bytes) >= 12 && substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP') {
            return 'webp';
        }

        return null;
    }

    /**
     * Resize to max 512px WebP when GD with imagewebp is available; otherwise pass bytes through.
     *
     * @return array{0: string, 1: string}
     */
    public static function optimizeImageBytes(string $bytes, string $fallbackExt): array
    {
        if (!function_exists('imagecreatefromstring') || !function_exists('imagewebp')) {
            return [$bytes, $fallbackExt];
        }

        $src = @imagecreatefromstring($bytes);
        if ($src === false) {
            return [$bytes, $fallbackExt];
        }

        $width = imagesx($src);
        $height = imagesy($src);
        if ($width <= 0 || $height <= 0) {
            imagedestroy($src);
            return [$bytes, $fallbackExt];
        }

        $maxDim = 512;
        if ($width > $maxDim || $height > $maxDim) {
            $scale = min($maxDim / $width, $maxDim / $height);
            $newW = max(1, (int) round($width * $scale));
            $newH = max(1, (int) round($height * $scale));
            $dst = imagecreatetruecolor($newW, $newH);
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $newW, $newH, $width, $height);
            imagedestroy($src);
            $target = $dst;
        } else {
            imagealphablending($src, false);
            imagesavealpha($src, true);
            $target = $src;
        }

        ob_start();
        $ok = imagewebp($target, null, 80);
        $webpBytes = ob_get_clean();
        imagedestroy($target);

        if ($ok && is_string($webpBytes) && $webpBytes !== '') {
            return [$webpBytes, 'webp'];
        }

        return [$bytes, $fallbackExt];
    }
}
