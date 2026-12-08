<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Expense;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ExpenseController extends Controller
{
    public function index(Request $request)
    {
        $includeDrafts = $request->boolean('drafts');
        $query = Expense::with(['branch:id,name,code', 'recorder:id,name'])
            ->where('is_draft', $includeDrafts);

        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('payment_mode')) {
            $query->where('payment_mode', $request->input('payment_mode'));
        }

        if ($request->filled('from')) {
            $query->whereOnDate('expense_date', '>=', $request->input('from'));
        }

        if ($request->filled('to')) {
            $query->whereOnDate('expense_date', '<=', $request->input('to'));
        }

        $expenses = $query->latest('expense_date')->latest('id')->paginate($request->input('per_page', 25));

        // Category summary breakdown (never counts drafts)
        $summaryBase = Expense::where('is_draft', false)
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->input('category')))
            ->when($request->filled('payment_mode'), fn ($q) => $q->where('payment_mode', $request->input('payment_mode')))
            ->when($request->filled('from'), fn ($q) => $q->whereOnDate('expense_date', '>=', $request->input('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereOnDate('expense_date', '<=', $request->input('to')));

        $categorySummary = (clone $summaryBase)
            ->selectRaw('category, sum(amount) as total')
            ->groupBy('category')
            ->pluck('total', 'category');

        $totalAmount = (clone $summaryBase)->sum('amount');

        $draftsCount = Expense::where('is_draft', true)
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->count();

        return response()->json([
            'expenses' => $expenses,
            'drafts_count' => $draftsCount,
            'summary' => [
                'total_amount' => (float) $totalAmount,
                'by_category' => $categorySummary,
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'category' => ['required', 'in:rent,salaries,electricity,maintenance,marketing,cleaning,equipment,other'],
            'title' => ['required', 'string', 'max:150'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_mode' => ['required', 'in:cash,upi,bank_transfer,card,cheque'],
            'expense_date' => ['nullable', 'date'],
            'vendor_name' => ['nullable', 'string', 'max:120'],
            'bill_number' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string'],
            'branch_id' => ['nullable', 'exists:branches,id'],
            'repeat_monthly' => ['nullable', 'boolean'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $gymId = CurrentGym::require();
        $branchId = $validated['branch_id'] ?? CurrentBranch::id();
        if (!$branchId) {
            return response()->json(['message' => 'Branch context is required for expense entry.'], 422);
        }

        $receiptUrl = null;
        if ($request->hasFile('receipt')) {
            $path = $request->file('receipt')->store("expenses/{$gymId}", 'public');
            $receiptUrl = Storage::disk('public')->url($path);
        }

        $expense = new Expense([
            'gym_id' => $gymId,
            'branch_id' => $branchId,
            'category' => $validated['category'],
            'title' => $validated['title'],
            'amount' => $validated['amount'],
            'payment_mode' => $validated['payment_mode'],
            'expense_date' => $validated['expense_date'] ?? now()->toDateString(),
            'vendor_name' => $validated['vendor_name'] ?? null,
            'bill_number' => $validated['bill_number'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'receipt_url' => $receiptUrl,
            'recorded_by_user_id' => $request->user()->id,
        ]);
        $expense->forceFill([
            'repeat_monthly' => (bool) ($validated['repeat_monthly'] ?? false),
            'is_draft' => false,
        ]);
        $expense->save();

        AuditLog::record('expense.created', [
            'expense_id' => $expense->id,
            'category' => $expense->category,
            'amount' => $expense->amount,
        ], $branchId);

        return response()->json($expense->load(['branch', 'recorder']), 201);
    }

    public function show(int $id)
    {
        $expense = Expense::with(['branch', 'recorder'])->findOrFail($id);

        return response()->json($expense);
    }

    public function confirmDraft(Request $request, int $id)
    {
        $expense = Expense::findOrFail($id);
        if (!$expense->is_draft) {
            return response()->json($expense->load(['branch', 'recorder']));
        }

        $validated = $request->validate([
            'amount' => ['nullable', 'numeric', 'min:0.01'],
            'payment_mode' => ['nullable', 'in:cash,upi,bank_transfer,card,cheque'],
            'expense_date' => ['nullable', 'date'],
        ]);

        $expense->forceFill([
            'is_draft' => false,
            'amount' => $validated['amount'] ?? $expense->amount,
            'payment_mode' => $validated['payment_mode'] ?? $expense->payment_mode,
            'expense_date' => $validated['expense_date'] ?? now('Asia/Kolkata')->toDateString(),
            'recorded_by_user_id' => $request->user()?->id ?? $expense->recorded_by_user_id,
        ])->save();

        AuditLog::record('expense.draft_confirmed', [
            'expense_id' => $expense->id,
            'amount' => $expense->amount,
        ], $expense->branch_id);

        return response()->json($expense->load(['branch', 'recorder']));
    }

    public function destroy(int $id)
    {
        $expense = Expense::findOrFail($id);
        $expense->delete();

        AuditLog::record('expense.deleted', [
            'expense_id' => $expense->id,
            'amount' => $expense->amount,
        ], $expense->branch_id);

        return response()->json(['message' => 'Expense deleted successfully.']);
    }
}
