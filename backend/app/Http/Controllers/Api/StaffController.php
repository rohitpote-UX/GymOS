<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\User;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class StaffController extends Controller
{
    private const ASSIGNABLE_ROLES = [
        'branch_manager',
        'trainer',
        'front_desk',
        'accountant',
        'inventory_manager',
    ];

    private const BLOCKED_PERMISSIONS = [
        '*',
        'staff.manage',
        'branches.manage',
        'billing.manage',
        'settings.edit',
        'branding.edit',
    ];

    private const ASSIGNABLE_PERMISSIONS = [
        'branches.view',
        'staff.view',
        'members.view', 'members.manage', 'members.freeze',
        'plans.view', 'plans.manage',
        'payments.view', 'payments.record', 'payments.refund',
        'attendance.view', 'attendance.record', 'attendance.manage',
        'expenses.view', 'expenses.manage',
        'leads.view', 'leads.manage',
        'trainers.view', 'trainers.manage',
        'workouts.manage', 'diet.manage',
        'cash.view', 'cash.manage',
        'reports.attendance', 'reports.financial',
        'inventory.view', 'inventory.manage',
        'products.view', 'products.manage',
        'suppliers.view', 'suppliers.manage',
        'pos.view', 'pos.sell', 'pos.refund',
        'profitability.view', 'dashboard.owner',
        'actions.manage', 'support.manage',
        'whatsapp.view', 'whatsapp.send', 'whatsapp.manage',
        'ai.view',
    ];

    public function index(Request $request)
    {
        $actor = $request->user();
        $canViewStaff = $actor->hasPermission('staff.view');
        $canManageStaff = $actor->hasPermission('staff.manage');

        $query = User::where('gym_id', CurrentGym::id())
            ->whereNotIn('role', [User::ROLE_SUPER_ADMIN, User::ROLE_MEMBER]);

        if ($canViewStaff) {
            $query->with(['primaryBranch:id,name,code', 'branches:id,name,code']);
        } else {
            // Minimal payload for dropdowns (e.g. Leads assignee picker)
            $query->select(['id', 'name', 'role', 'primary_branch_id']);
        }

        if ($request->filled('role')) {
            $query->where('role', $request->input('role'));
        }

        if ($request->filled('branch_id')) {
            $branchId = (int) $request->input('branch_id');
            $query->where(function ($q) use ($branchId) {
                $q->where('primary_branch_id', $branchId)
                  ->orWhereHas('branches', fn ($sq) => $sq->where('branches.id', $branchId));
            });
        }

        $staff = $query->orderBy('name')->get();

        if ($canViewStaff) {
            $staff->each->makeVisible('photo_data');
        }

        if ($canViewStaff && !$canManageStaff) {
            $staff->each->makeHidden(['base_salary', 'commission_percent', 'pt_session_rate', 'permissions']);
        }

        return response()->json($staff);
    }

    public function store(Request $request)
    {
        $branchRule = Rule::exists('branches', 'id')->where('gym_id', CurrentGym::id());

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:20'],
            'password' => ['required', Password::min(6)],
            'role' => ['required', Rule::in(self::ASSIGNABLE_ROLES)],
            'primary_branch_id' => ['required', $branchRule],
            'branch_ids' => ['nullable', 'array'],
            'branch_ids.*' => [$branchRule],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
            'photo_data' => ['nullable', 'string', 'max:400000', 'regex:#^data:image/(jpeg|png|webp);base64,#'],
        ]);

        if (isset($validated['permissions'])) {
            $this->validateCustomPermissions($validated['permissions']);
        }

        return DB::transaction(function () use ($validated) {
            $gymId = CurrentGym::require();

            Branch::findOrFail($validated['primary_branch_id']);

            $user = User::create([
                'gym_id' => $gymId,
                'primary_branch_id' => $validated['primary_branch_id'],
                'name' => $validated['name'],
                'email' => strtolower(trim($validated['email'])),
                'phone' => preg_replace('/\D/', '', $validated['phone']),
                'password' => $validated['password'],
                'role' => $validated['role'],
                'permissions' => $validated['permissions'] ?? null,
                'is_active' => true,
                'photo_data' => $validated['photo_data'] ?? null,
            ]);

            $branchIds = array_unique(array_merge(
                [$validated['primary_branch_id']],
                $validated['branch_ids'] ?? []
            ));

            $syncData = [];
            foreach ($branchIds as $bId) {
                $syncData[$bId] = ['gym_id' => $gymId];
            }
            $user->branches()->sync($syncData);

            AuditLog::record('staff.created', [
                'staff_id' => $user->id,
                'name' => $user->name,
                'role' => $user->role,
            ], $user->primary_branch_id);

            return response()->json($user->load(['primaryBranch', 'branches']), 201);
        });
    }

    public function show(int $id)
    {
        $user = User::where('gym_id', CurrentGym::id())
            ->where('role', '!=', User::ROLE_SUPER_ADMIN)
            ->with(['primaryBranch', 'branches'])
            ->findOrFail($id);

        return response()->json($user);
    }

    public function update(Request $request, int $id)
    {
        $user = User::where('gym_id', CurrentGym::id())
            ->where('role', '!=', User::ROLE_SUPER_ADMIN)
            ->findOrFail($id);

        $actor = $request->user();

        // Nobody may change their own role, active status, or permissions
        if ($actor->id === $user->id && $request->hasAny(['role', 'is_active', 'permissions'])) {
            abort(response()->json([
                'code' => 'forbidden',
                'message' => 'You cannot change your own role, active status, or permissions.',
            ], 403));
        }

        // Nobody else may modify the gym owner's role, active status, password, or phone here
        if ($user->isOwner() && $actor->id !== $user->id && $request->hasAny(['role', 'is_active', 'password', 'phone'])) {
            abort(response()->json([
                'code' => 'forbidden',
                'message' => 'Only the gym owner can modify owner account credentials or status.',
            ], 403));
        }

        $branchRule = Rule::exists('branches', 'id')->where('gym_id', CurrentGym::id());

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'string', 'max:20'],
            'role' => ['sometimes', Rule::in(self::ASSIGNABLE_ROLES)],
            'primary_branch_id' => ['sometimes', $branchRule],
            'branch_ids' => ['nullable', 'array'],
            'branch_ids.*' => [$branchRule],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
            'is_active' => ['sometimes', 'boolean'],
            'photo_data' => ['nullable', 'string', 'max:400000', 'regex:#^data:image/(jpeg|png|webp);base64,#'],
            'password' => ['nullable', Password::min(6)],
        ]);

        if (isset($validated['permissions'])) {
            $this->validateCustomPermissions($validated['permissions']);
        }

        return DB::transaction(function () use ($user, $validated) {
            $gymId = CurrentGym::require();

            $passwordChanged = !empty($validated['password']);
            if (!$passwordChanged) {
                unset($validated['password']);
            }

            $deactivated = array_key_exists('is_active', $validated) && !$validated['is_active'];

            if (isset($validated['phone'])) {
                $validated['phone'] = preg_replace('/\D/', '', $validated['phone']);
            }

            $user->update($validated);

            if ($passwordChanged || $deactivated) {
                $user->tokens()->delete();
            }

            if (isset($validated['branch_ids'])) {
                $branchIds = array_unique(array_merge(
                    [$user->primary_branch_id],
                    $validated['branch_ids']
                ));
                $syncData = [];
                foreach ($branchIds as $bId) {
                    $syncData[$bId] = ['gym_id' => $gymId];
                }
                $user->branches()->sync($syncData);
            }

            AuditLog::record('staff.updated', [
                'staff_id' => $user->id,
                'name' => $user->name,
            ], $user->primary_branch_id);

            return response()->json($user->fresh(['primaryBranch', 'branches']));
        });
    }

    public function destroy(int $id)
    {
        $user = User::where('gym_id', CurrentGym::id())
            ->where('role', '!=', User::ROLE_SUPER_ADMIN)
            ->findOrFail($id);

        if ($user->isOwner()) {
            return response()->json(['message' => 'Cannot remove the primary gym owner account.'], 422);
        }

        $user->tokens()->delete();
        $user->delete();

        AuditLog::record('staff.deleted', ['staff_id' => $user->id, 'name' => $user->name]);

        return response()->json(['message' => 'Staff member removed successfully.']);
    }

    private function validateCustomPermissions(array $permissions): void
    {
        foreach ($permissions as $perm) {
            if (in_array($perm, self::BLOCKED_PERMISSIONS, true) || !in_array($perm, self::ASSIGNABLE_PERMISSIONS, true)) {
                throw ValidationException::withMessages([
                    'permissions' => ["Invalid or restricted permission key: {$perm}."],
                ]);
            }
        }
    }
}
