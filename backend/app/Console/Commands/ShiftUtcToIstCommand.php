<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ShiftUtcToIstCommand extends Command
{
    protected $signature = 'app:shift-utc-to-ist {--apply : Apply +05:30 shift to datetime columns (default is dry-run)}';

    protected $description = 'Shift legacy UTC datetime columns forward by +05:30 (Asia/Kolkata). Dry run by default.';

    /**
     * Explicit datetime columns only. Date-only columns (start_date, end_date, payment_date, due_date, etc.)
     * are deliberately excluded so membership/invoice boundaries do not drift.
     *
     * @var array<string, list<string>>
     */
    private const TABLE_DATETIME_COLUMNS = [
        'gyms' => ['trial_ends_at', 'subscription_expires_at', 'created_at', 'updated_at', 'deleted_at'],
        'users' => ['email_verified_at', 'created_at', 'updated_at', 'deleted_at'],
        'saas_orders' => ['created_at', 'updated_at'],
        'saas_payments' => ['period_start', 'period_end', 'created_at', 'updated_at'],
        'members' => ['created_at', 'updated_at', 'deleted_at'],
        'member_memberships' => ['cancelled_at', 'created_at', 'updated_at'],
        'member_membership_freezes' => ['created_at', 'updated_at'],
        'payments' => ['created_at', 'updated_at'],
        'invoices' => ['online_order_created_at', 'created_at', 'updated_at'],
        'payment_allocations' => ['allocated_at', 'created_at', 'updated_at'],
        'attendance_logs' => ['check_in_at', 'check_out_at', 'created_at', 'updated_at'],
        'visitor_passes' => ['check_in_at', 'expires_at', 'created_at', 'updated_at'],
        'gym_qr_codes' => ['last_scanned_at', 'deactivated_at', 'created_at', 'updated_at'],
        'audit_logs' => ['created_at', 'updated_at'],
        'daily_cash_closings' => ['closed_at', 'created_at', 'updated_at'],
        'leads' => ['converted_at', 'created_at', 'updated_at', 'deleted_at'],
        'lead_followups' => ['created_at', 'updated_at'],
        'action_items' => ['resolved_at', 'created_at', 'updated_at'],
        'whatsapp_logs' => ['sent_at', 'delivered_at', 'read_at', 'created_at', 'updated_at'],
        'support_tickets' => ['resolved_at', 'created_at', 'updated_at'],
        'pos_orders' => ['created_at', 'updated_at'],
        'member_workout_sessions' => ['completed_at', 'created_at', 'updated_at'],
        'member_meal_logs' => ['completed_at', 'created_at', 'updated_at'],
        'member_progress_logs' => ['created_at', 'updated_at'],
    ];

    public function handle(): int
    {
        $apply = (bool) $this->option('apply');
        $cutoff = now()->format('Y-m-d H:i:s');

        $this->info($apply
            ? "Applying +05:30 IST shift to legacy datetime columns..."
            : "DRY RUN (no rows modified). Pass --apply after taking a database backup to shift datetime columns by +05:30.");

        $totalRows = 0;

        foreach (self::TABLE_DATETIME_COLUMNS as $table => $columns) {
            if (!Schema::hasTable($table)) {
                continue;
            }

            $existingCols = array_values(array_filter(
                $columns,
                fn (string $col) => Schema::hasColumn($table, $col)
            ));

            if ($existingCols === []) {
                continue;
            }

            $rowCount = (int) DB::table($table)->where(function ($q) use ($existingCols) {
                foreach ($existingCols as $i => $col) {
                    if ($i === 0) {
                        $q->whereNotNull($col);
                    } else {
                        $q->orWhereNotNull($col);
                    }
                }
            })->count();

            $totalRows += $rowCount;

            if ($apply && $rowCount > 0) {
                DB::transaction(function () use ($table, $existingCols, $cutoff) {
                    $driver = DB::getDriverName();
                    if (in_array($driver, ['mysql', 'mariadb'], true)) {
                        $sets = [];
                        $bindings = [];
                        foreach ($existingCols as $col) {
                            $sets[] = "`{$col}` = CASE WHEN `{$col}` IS NOT NULL THEN DATE_ADD(`{$col}`, INTERVAL 330 MINUTE) ELSE NULL END";
                        }
                        DB::update("UPDATE `{$table}` SET " . implode(', ', $sets), $bindings);
                    } elseif ($driver === 'sqlite') {
                        $sets = [];
                        foreach ($existingCols as $col) {
                            $sets[] = "\"{$col}\" = CASE WHEN \"{$col}\" IS NOT NULL THEN datetime(\"{$col}\", '+330 minutes') ELSE NULL END";
                        }
                        DB::update("UPDATE \"{$table}\" SET " . implode(', ', $sets));
                    } else {
                        DB::table($table)->orderBy('id')->chunkById(500, function ($rows) use ($table, $existingCols) {
                            foreach ($rows as $row) {
                                $updates = [];
                                foreach ($existingCols as $col) {
                                    if (!empty($row->{$col})) {
                                        $updates[$col] = Carbon::parse($row->{$col}, 'UTC')
                                            ->addMinutes(330)
                                            ->format('Y-m-d H:i:s');
                                    }
                                }
                                if ($updates !== []) {
                                    DB::table($table)->where('id', $row->id)->update($updates);
                                }
                            }
                        });
                    }
                });
            }

            $colList = implode(', ', $existingCols);
            $verb = $apply ? 'shifted' : 'would shift';
            $this->line(sprintf('  %-28s %5d rows (%s) [%s]', $table, $rowCount, $verb, $colList));
        }

        $this->info(sprintf('Summary: %d total candidate rows across %d tables (%s at %s IST).',
            $totalRows,
            count(self::TABLE_DATETIME_COLUMNS),
            $apply ? 'applied' : 'dry-run',
            $cutoff
        ));

        return self::SUCCESS;
    }
}
