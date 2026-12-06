<?php

namespace App\Http\Resources;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Compact member payload for list endpoints (~350B per row, never includes raw photo_data).
 */
class MemberListResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $today = now();
        $current = $this->resource->relationLoaded('currentMembership') ? $this->currentMembership : null;
        $next = $this->resource->relationLoaded('nextMembership') ? $this->nextMembership : null;
        $displayMembership = $current ?? $next;

        if ($this->status === 'inactive') {
            $status = 'inactive';
        } elseif ($current) {
            $status = $current->status === 'frozen' ? 'frozen' : 'active';
        } elseif ($next) {
            $status = $next->status === 'frozen' ? 'frozen' : 'active';
        } elseif ($this->status === 'frozen') {
            $status = 'frozen';
        } elseif (!empty($this->_last_plan_end_date)) {
            $status = 'expired';
        } else {
            $status = (string) $this->status;
        }

        $planName = $displayMembership?->plan?->name ?? ($this->_last_plan_name ?? null);
        $planStart = $displayMembership?->start_date?->toDateString() ?? ($this->_last_plan_start_date ?? null);
        $planEnd = $displayMembership?->end_date?->toDateString() ?? ($this->_last_plan_end_date ?? null);

        $daysLeft = 0;
        if ($displayMembership && in_array($displayMembership->status, ['active', 'frozen'], true)) {
            $daysLeft = $displayMembership->daysLeft($today);
        }

        $validToday = (bool) ($current && $current->isValidOn($today));
        $due = round((float) ($this->outstanding_balance ?? 0), 2);

        $photoUrl = !empty($this->photo_path)
            ? Storage::disk('public')->url($this->photo_path)
            : null;

        $lastVisit = !empty($this->_last_visit)
            ? Carbon::parse($this->_last_visit)->toIso8601String()
            : null;

        $branchName = $this->_branch_name
            ?? ($this->resource->relationLoaded('primaryBranch') ? $this->primaryBranch?->name : null);
        $trainerName = $this->_trainer_name
            ?? ($this->resource->relationLoaded('trainer') ? $this->trainer?->name : null);

        return [
            'id' => (int) $this->id,
            'member_code' => (string) $this->member_code,
            'name' => trim($this->first_name . ' ' . ($this->last_name ?? '')),
            'first_name' => (string) $this->first_name,
            'last_name' => $this->last_name,
            'phone' => (string) $this->phone,
            'photo_url' => $photoUrl,
            'status' => $status,
            'joined_date' => $this->joined_date?->toDateString(),
            'plan_name' => $planName,
            'plan_start_date' => $planStart,
            'plan_end_date' => $planEnd,
            'days_left' => $daysLeft,
            'valid_today' => $validToday,
            'due' => $due,
            'outstanding_balance' => $due,
            'last_visit' => $lastVisit,
            'trainer_name' => $trainerName,
            'branch_name' => $branchName,
        ];
    }
}
