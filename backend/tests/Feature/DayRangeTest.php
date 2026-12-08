<?php

namespace Tests\Feature;

use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * whereOnDate() must return exactly what whereDate() returns, while compiling to a
 * plain range the database can use an index for.
 */
class DayRangeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Schema::create('day_range_probe', function (Blueprint $t) {
            $t->id();
            $t->dateTime('at')->nullable();
            $t->date('on')->nullable();
        });
        $rows = [
            // datetime values around midnight, and date values stored both ways
            ['at' => '2026-12-07 23:59:59', 'on' => '2026-12-07'],
            ['at' => '2026-12-08 00:00:00', 'on' => '2026-12-08 00:00:00'],
            ['at' => '2026-12-08 13:30:00', 'on' => '2026-12-08'],
            ['at' => '2026-12-08 23:59:59', 'on' => '2026-12-08'],
            ['at' => '2026-12-09 00:00:00', 'on' => '2026-12-09 00:00:00'],
            ['at' => null, 'on' => null],
        ];
        DB::table('day_range_probe')->insert($rows);
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('day_range_probe');
        parent::tearDown();
    }

    public function test_same_rows_as_where_date_for_every_operator_and_value_type(): void
    {
        $values = ['2026-12-08', Carbon::parse('2026-12-08 17:45:00')];
        foreach (['at', 'on'] as $column) {
            foreach (['=', '<', '<=', '>', '>=', '!='] as $op) {
                foreach ($values as $value) {
                    $expected = DB::table('day_range_probe')->whereDate($column, $op, $value)->orderBy('id')->pluck('id')->all();
                    $actual = DB::table('day_range_probe')->whereOnDate($column, $op, $value)->orderBy('id')->pluck('id')->all();
                    $this->assertSame($expected, $actual, "{$column} {$op} " . (is_string($value) ? $value : 'Carbon'));
                }
            }
        }
    }

    public function test_two_argument_form_and_or_form(): void
    {
        $this->assertSame([2, 3, 4], DB::table('day_range_probe')->whereOnDate('at', '2026-12-08')->orderBy('id')->pluck('id')->all());

        $ids = DB::table('day_range_probe')
            ->where('id', 1)
            ->orWhereOnDate('at', '2026-12-09')
            ->orderBy('id')->pluck('id')->all();
        $this->assertSame([1, 5], $ids);
    }

    public function test_a_datetime_string_means_that_whole_day(): void
    {
        // whereDate() on SQLite never matches a full datetime string; whereOnDate() uses its day.
        $this->assertSame([2, 3, 4], DB::table('day_range_probe')->whereOnDate('at', '2026-12-08 17:45:00')->orderBy('id')->pluck('id')->all());
    }

    public function test_compiles_to_a_range_without_date_function(): void
    {
        $sql = DB::table('day_range_probe')->whereOnDate('at', '2026-12-08')->toSql();
        $this->assertStringNotContainsStringIgnoringCase('date(', $sql);
        $this->assertStringContainsString('>=', $sql);
        $this->assertStringContainsString('<', $sql);
    }

    public function test_a_value_that_is_not_a_date_behaves_like_where_date_instead_of_failing(): void
    {
        foreach (['abc', '2026-13-45x'] as $bad) {
            $expected = DB::table('day_range_probe')->whereDate('on', '>=', $bad)->orderBy('id')->pluck('id')->all();
            $actual = DB::table('day_range_probe')->whereOnDate('on', '>=', $bad)->orderBy('id')->pluck('id')->all();
            $this->assertSame($expected, $actual, $bad);
        }
    }

    public function test_works_through_eloquent_builders(): void
    {
        $count = \App\Models\AttendanceLog::query()->withoutGlobalScopes()->whereOnDate('check_in_at', '2026-12-08')->count();
        $this->assertSame(0, $count);
    }
}
