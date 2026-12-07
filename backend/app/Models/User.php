<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public const ROLE_SUPER_ADMIN = 'super_admin';
    public const ROLE_GYM_OWNER = 'gym_owner';
    public const ROLE_BRANCH_MANAGER = 'branch_manager';
    public const ROLE_TRAINER = 'trainer';
    public const ROLE_FRONT_DESK = 'front_desk';
    public const ROLE_ACCOUNTANT = 'accountant';
    public const ROLE_INVENTORY_MANAGER = 'inventory_manager';
    public const ROLE_MEMBER = 'member';

    protected $fillable = [
        'gym_id',
        'primary_branch_id',
        'member_id',
        'name',
        'email',
        'phone',
        'password',
        'pin_hash',
        'must_set_pin',
        'role',
        'language',
        'permissions',
        'is_active',
        'avatar_url',
        'photo_data',
        'base_salary',
        'commission_percent',
        'pt_session_rate',
        'specialization',
        'bio',
        'emergency_contact_phone',
        'joined_date',
    ];

    protected $hidden = [
        'password',
        'pin_hash',
        'remember_token',
        'photo_data',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'must_set_pin' => 'boolean',
            'is_active' => 'boolean',
            'permissions' => 'array',
            'base_salary' => 'decimal:2',
            'commission_percent' => 'decimal:2',
            'pt_session_rate' => 'decimal:2',
            'joined_date' => 'date',
        ];
    }

    public function gym(): BelongsTo
    {
        return $this->belongsTo(Gym::class)->withTrashed();
    }

    public function primaryBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'primary_branch_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function branches(): BelongsToMany
    {
        return $this->belongsToMany(Branch::class, 'branch_user')->withTimestamps();
    }

    public function assignedMembers(): HasMany
    {
        return $this->hasMany(Member::class, 'assigned_trainer_id');
    }

    public function ptSessions(): HasMany
    {
        return $this->hasMany(PtSession::class, 'trainer_id');
    }

    public function leaves(): HasMany
    {
        return $this->hasMany(StaffLeave::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === self::ROLE_SUPER_ADMIN;
    }

    public function isOwner(): bool
    {
        return $this->role === self::ROLE_GYM_OWNER;
    }

    public function isTrainer(): bool
    {
        return $this->role === self::ROLE_TRAINER;
    }

    public function hasRole(string|array $roles): bool
    {
        if (is_array($roles)) {
            return in_array($this->role, $roles, true);
        }

        return $this->role === $roles;
    }

    /**
     * Role default permissions matrix.
     */
    public static function defaultPermissions(string $role): array
    {
        return match ($role) {
            self::ROLE_SUPER_ADMIN => ['*'],
            self::ROLE_GYM_OWNER => [
                'branches.manage', 'branches.view',
                'staff.manage', 'staff.view',
                'members.manage', 'members.view',
                'plans.manage', 'plans.view',
                'payments.record', 'payments.view',
                'attendance.record', 'attendance.view',
                'expenses.manage', 'expenses.view',
                'leads.manage', 'leads.view',
                'trainers.manage', 'trainers.view',
                'workouts.manage', 'diet.manage',
                'cash.manage', 'cash.view',
                'reports.financial', 'reports.attendance',
                'settings.edit', 'branding.edit', 'billing.manage'
            ],
            self::ROLE_BRANCH_MANAGER => [
                'branches.view',
                'staff.view',
                'members.manage', 'members.view', 'members.freeze',
                'plans.view',
                'payments.record', 'payments.view', 'payments.refund',
                'attendance.record', 'attendance.view', 'attendance.manage',
                'expenses.manage', 'expenses.view',
                'leads.manage', 'leads.view',
                'trainers.view', 'trainers.manage',
                'workouts.manage', 'diet.manage',
                'cash.manage', 'cash.view',
                'reports.attendance', 'reports.financial',
                'inventory.view', 'inventory.manage',
                'products.view', 'products.manage',
                'suppliers.view', 'suppliers.manage',
                'pos.view', 'pos.sell', 'pos.refund',
                'profitability.view', 'dashboard.owner',
                'actions.manage', 'support.manage',
                'whatsapp.view', 'whatsapp.send', 'whatsapp.manage',
                'ai.view',
            ],
            self::ROLE_FRONT_DESK, 'receptionist' => [
                'branches.view',
                'members.manage', 'members.view', 'members.freeze',
                'plans.view',
                'payments.record', 'payments.view',
                'attendance.record', 'attendance.view',
                'leads.manage', 'leads.view',
                'cash.manage',
                'products.view',
                'pos.view', 'pos.sell',
                'actions.manage', 'support.manage',
                'whatsapp.view', 'whatsapp.send',
            ],
            self::ROLE_TRAINER => [
                'branches.view',
                'members.view',
                'plans.view',
                'attendance.record', 'attendance.view',
                'trainers.view', 'workouts.manage', 'diet.manage',
                'actions.manage', 'support.manage',
            ],
            self::ROLE_ACCOUNTANT => [
                'branches.view',
                'members.view',
                'plans.view',
                'payments.record', 'payments.view',
                'expenses.manage', 'expenses.view',
                'cash.manage', 'cash.view',
                'suppliers.view', 'suppliers.manage',
                'reports.financial', 'profitability.view',
                'products.view', 'inventory.view',
                'pos.view', 'pos.sell',
                'actions.manage', 'support.manage',
            ],
            self::ROLE_INVENTORY_MANAGER => [
                'branches.view',
                'members.view',
                'inventory.manage', 'inventory.view',
                'products.manage', 'products.view',
                'suppliers.manage', 'suppliers.view',
                'pos.view', 'pos.sell', 'profitability.view',
                'actions.manage', 'support.manage',
            ],
            self::ROLE_MEMBER => [
                'portal.view'
            ],
            default => [],
        };
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->isSuperAdmin() || $this->isOwner()) {
            return true;
        }

        $custom = $this->permissions;
        if (is_array($custom)) {
            if (in_array('*', $custom, true) || in_array($permission, $custom, true)) {
                return true;
            }
        }

        $defaults = self::defaultPermissions($this->role);
        return in_array('*', $defaults, true) || in_array($permission, $defaults, true);
    }
}
