<?php

namespace App\Console\Commands;

use App\Console\Commands\Concerns\RunsPerGym;
use App\Models\Gym;
use App\Models\Member;
use App\Models\MemberMembership;
use Illuminate\Console\Command;

class ExpireMembershipsCommand extends Command
{
    use RunsPerGym;

    protected $signature = 'gym:expire-memberships';

    protected $description = 'Expire past-due memberships and sync member statuses per gym.';

    public function handle(): int
    {
        $now = now();
        $today = $now->toDateString();

        $this->runForEachActiveGym('gym:expire-memberships', function (Gym $gym) use ($now, $today) {
            $expired = MemberMembership::where('gym_id', $gym->id)
                ->where('status', 'active')
                ->whereOnDate('end_date', '<', $today)
                ->get();

            $touchedMemberIds = [];
            foreach ($expired as $mm) {
                $mm->update(['status' => 'expired']);
                $touchedMemberIds[$mm->member_id] = true;
            }

            // Also sync any non-inactive member whose status may be stale or whose renewal starts today
            $members = Member::where('gym_id', $gym->id)
                ->where('status', '!=', 'inactive')
                ->get();

            $synced = 0;
            foreach ($members as $member) {
                $before = $member->status;
                $member->syncStatusFromMemberships($now);
                if ($member->status !== $before || isset($touchedMemberIds[$member->id])) {
                    $synced++;
                }
            }

            return count($expired) . " expired, {$synced} members synced";
        });

        return self::SUCCESS;
    }
}
