<?php

namespace App\Models;

use App\Models\Concerns\BelongsToGym;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceLog extends Model
{
    use HasFactory, BelongsToGym;

    public const SCOPE_EXCLUDE_STAFF = 'exclude_staff';

    /**
     * Staff punches live in the same table but must never count as member visits.
     * Staff queries use withoutGlobalScope(AttendanceLog::SCOPE_EXCLUDE_STAFF)->where('person_type', 'staff').
     */
    protected static function booted(): void
    {
        static::addGlobalScope(self::SCOPE_EXCLUDE_STAFF, function (\Illuminate\Database\Eloquent\Builder $q) {
            $q->where(function ($w) use ($q) {
                $w->whereNull($q->qualifyColumn('person_type'))->orWhere($q->qualifyColumn('person_type'), '!=', 'staff');
            });
        });
    }

    protected $fillable = [
        'gym_id',
        'branch_id',
        'member_id',
        'user_id',
        'gym_qr_code_id',
        'client_uuid',
        'check_in_at',
        'check_out_at',
        'method',
        'latitude',
        'longitude',
        'verified_by_user_id',
        'person_type',
        'visitor_pass_id',
        'qr_reference',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function visitorPass(): BelongsTo
    {
        return $this->belongsTo(VisitorPass::class, 'visitor_pass_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function gymQrCode(): BelongsTo
    {
        return $this->belongsTo(GymQrCode::class, 'gym_qr_code_id');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by_user_id');
    }
}
