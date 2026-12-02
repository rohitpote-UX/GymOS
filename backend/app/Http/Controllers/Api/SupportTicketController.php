<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionItem;
use App\Models\AuditLog;
use App\Models\Member;
use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use App\Models\User;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SupportTicketController extends Controller
{
    public function index(Request $request)
    {
        $gymId = CurrentGym::require();
        $user = $request->user();
        $scope = $request->query('scope', 'gym_member'); // gym_member or saas_platform

        if ($scope === 'saas_platform' && !$this->canAccessSaasScope($user)) {
            return $this->forbidden('Only gym owners and branch managers can view platform support tickets.');
        }

        if ($user->role === User::ROLE_MEMBER && $scope !== 'gym_member') {
            return $this->forbidden('Members can only view gym support tickets.');
        }

        $member = $user->role === User::ROLE_MEMBER ? $this->resolveMemberForUser($user) : null;

        $applyScope = function ($q) use ($gymId, $scope, $user, $member) {
            $q->where('gym_id', $gymId)->where('scope', $scope);

            if ($user->role === User::ROLE_MEMBER) {
                $q->where(function ($mq) use ($user, $member) {
                    $mq->where('created_by_user_id', $user->id);
                    if ($member) {
                        $mq->orWhere('member_id', $member->id);
                    }
                });
            }
        };

        $query = SupportTicket::with([
            'member:id,first_name,last_name,phone,member_code',
            'assignee:id,name',
            'creator:id,name',
            'branch:id,name',
        ]);
        $applyScope($query);

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->query('priority'));
        }

        if ($request->filled('category')) {
            $query->where('category', $request->query('category'));
        }

        $tickets = $query->latest('id')->paginate(25);

        $countsBase = fn () => tap(SupportTicket::query(), $applyScope);
        $counts = [
            'open' => $countsBase()->where('status', 'open')->count(),
            'in_progress' => $countsBase()->where('status', 'in_progress')->count(),
            'resolved' => $countsBase()->where('status', 'resolved')->count(),
        ];

        return response()->json([
            'scope' => $scope,
            'counts' => $counts,
            'tickets' => $tickets,
        ]);
    }

    public function store(Request $request)
    {
        $gymId = CurrentGym::require();
        $user = $request->user();

        $validated = $request->validate([
            'scope' => 'required|in:gym_member,saas_platform',
            'category' => 'required|string|max:60',
            'priority' => 'required|in:low,medium,high,urgent',
            'subject' => 'required|string|max:200',
            'description' => 'required|string',
            'member_id' => ['nullable', Rule::exists('members', 'id')->where('gym_id', $gymId)],
            'branch_id' => ['nullable', Rule::exists('branches', 'id')->where('gym_id', $gymId)],
            'assigned_to_user_id' => ['nullable', Rule::exists('users', 'id')->where('gym_id', $gymId)],
        ]);

        if ($validated['scope'] === 'saas_platform' && !$this->canAccessSaasScope($user)) {
            return $this->forbidden('Only gym owners and branch managers can open platform support tickets.');
        }

        $memberId = $validated['member_id'] ?? null;
        $assigneeId = $validated['assigned_to_user_id'] ?? null;

        if ($user->role === User::ROLE_MEMBER) {
            $ownMember = $this->resolveMemberForUser($user);
            if ($request->filled('member_id') && (int) $request->input('member_id') !== ($ownMember?->id ?? -1)) {
                return $this->forbidden('You cannot open a ticket for another member.');
            }
            if ($request->filled('assigned_to_user_id')) {
                return $this->forbidden('Members cannot assign support tickets.');
            }
            $memberId = $ownMember?->id;
            $assigneeId = null;
        }

        $count = SupportTicket::where('gym_id', $gymId)->count();
        $prefix = $validated['scope'] === 'saas_platform' ? 'SAAS-TKT-' : 'TKT-';
        $ticketNumber = $prefix . date('Y') . '-' . str_pad((string) ($count + 1), 5, '0', STR_PAD_LEFT);

        $ticket = SupportTicket::create([
            'gym_id' => $gymId,
            'branch_id' => $validated['branch_id'] ?? CurrentBranch::id(),
            'ticket_number' => $ticketNumber,
            'scope' => $validated['scope'],
            'member_id' => $memberId,
            'category' => $validated['category'],
            'priority' => $validated['priority'],
            'subject' => $validated['subject'],
            'description' => $validated['description'],
            'status' => 'open',
            'assigned_to_user_id' => $assigneeId,
            'created_by_user_id' => $user->id,
        ]);

        // Add initial message
        SupportTicketMessage::create([
            'support_ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'member_id' => $memberId,
            'message' => $validated['description'],
        ]);

        // Log into Action Center if gym_member scope
        if ($validated['scope'] === 'gym_member') {
            ActionItem::create([
                'gym_id' => $gymId,
                'branch_id' => $ticket->branch_id,
                'type' => 'unresolved_ticket',
                'severity' => in_array($ticket->priority, ['high', 'urgent']) ? 'critical' : 'warning',
                'title' => "Support Ticket: {$ticket->subject}",
                'description' => "Ticket #{$ticket->ticket_number} logged under {$ticket->category}.",
                'reference_type' => 'support_ticket',
                'reference_id' => $ticket->id,
                'status' => 'pending',
                'due_date' => now()->addDay()->toDateString(),
            ]);
        }

        AuditLog::record('support_ticket.created', [
            'ticket_id' => $ticket->id,
            'ticket_number' => $ticketNumber,
            'scope' => $ticket->scope,
            'priority' => $ticket->priority,
        ]);

        return response()->json([
            'message' => 'Support ticket created successfully',
            'ticket' => $ticket->load(['member', 'assignee', 'creator']),
        ], 201);
    }

    public function show(Request $request, $id)
    {
        $user = $request->user();
        $isMember = $user->role === User::ROLE_MEMBER;

        $ticket = SupportTicket::where('gym_id', CurrentGym::require())
            ->with([
                'member',
                'branch:id,name',
                'assignee:id,name',
                'creator:id,name',
                'messages' => function ($q) use ($isMember) {
                    if ($isMember) {
                        $q->where('is_internal_note', false);
                    }
                    $q->with(['user:id,name,role', 'member:id,first_name,last_name']);
                },
            ])
            ->findOrFail($id);

        $this->authorizeTicketAccess($user, $ticket);

        return response()->json([
            'ticket' => $ticket,
        ]);
    }

    public function addMessage(Request $request, $id)
    {
        $user = $request->user();
        $ticket = SupportTicket::where('gym_id', CurrentGym::require())->findOrFail($id);

        $this->authorizeTicketAccess($user, $ticket);

        $validated = $request->validate([
            'message' => 'required|string',
            'is_internal_note' => 'nullable|boolean',
            'attachment_url' => 'nullable|string|max:255',
        ]);

        $isInternalNote = (bool) ($validated['is_internal_note'] ?? false);
        $memberId = null;

        if ($user->role === User::ROLE_MEMBER) {
            if ($isInternalNote) {
                return $this->forbidden('Members cannot create internal notes.');
            }
            $isInternalNote = false;
            $memberId = $this->resolveMemberForUser($user)?->id;
        }

        $message = SupportTicketMessage::create([
            'support_ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'member_id' => $memberId,
            'is_internal_note' => $isInternalNote,
            'message' => $validated['message'],
            'attachment_url' => $validated['attachment_url'] ?? null,
        ]);

        return response()->json([
            'message' => 'Message added to ticket thread',
            'ticket_message' => $message->load('user:id,name,role'),
        ], 201);
    }

    public function updateStatus(Request $request, $id)
    {
        $gymId = CurrentGym::require();
        $user = $request->user();

        if (!$user->hasPermission('support.manage')) {
            return $this->forbidden('You do not have permission to update support tickets.');
        }

        $ticket = SupportTicket::where('gym_id', $gymId)->findOrFail($id);

        if ($ticket->scope === 'saas_platform' && !$this->canAccessSaasScope($user)) {
            return $this->forbidden('Only gym owners and branch managers can manage platform support tickets.');
        }

        $validated = $request->validate([
            'status' => 'sometimes|required|in:open,in_progress,resolved,closed',
            'priority' => 'sometimes|required|in:low,medium,high,urgent',
            'assigned_to_user_id' => ['nullable', Rule::exists('users', 'id')->where('gym_id', $gymId)],
            'resolution_notes' => 'nullable|string',
        ]);

        if (isset($validated['status']) && in_array($validated['status'], ['resolved', 'closed'])) {
            $validated['resolved_at'] = now();
        }

        $ticket->update($validated);

        AuditLog::record('support_ticket.updated', [
            'ticket_id' => $ticket->id,
            'status' => $ticket->status,
        ]);

        return response()->json([
            'message' => 'Ticket updated successfully',
            'ticket' => $ticket->fresh(['member', 'assignee', 'messages']),
        ]);
    }

    private function canAccessSaasScope(User $user): bool
    {
        return in_array($user->role, [
            User::ROLE_GYM_OWNER,
            User::ROLE_BRANCH_MANAGER,
            User::ROLE_SUPER_ADMIN,
        ], true);
    }

    private function resolveMemberForUser(User $user): ?Member
    {
        $phone = trim((string) $user->phone);
        $email = trim((string) $user->email);

        if ($phone !== '') {
            $matches = Member::where('gym_id', $user->gym_id)->where('phone', $phone)->get();
            if ($matches->count() === 1) {
                return $matches->first();
            }
            if ($matches->count() > 1) {
                return null;
            }
        }

        if ($email !== '') {
            $matches = Member::where('gym_id', $user->gym_id)->where('email', $email)->get();
            if ($matches->count() === 1) {
                return $matches->first();
            }
        }

        return null;
    }

    private function authorizeTicketAccess(User $user, SupportTicket $ticket): void
    {
        if ($ticket->scope === 'saas_platform' && !$this->canAccessSaasScope($user)) {
            abort(response()->json([
                'code' => 'forbidden',
                'message' => 'Only gym owners and branch managers can access platform support tickets.',
            ], 403));
        }

        if ($user->role === User::ROLE_MEMBER) {
            if ($ticket->scope !== 'gym_member') {
                abort(404);
            }

            $member = $this->resolveMemberForUser($user);
            $ownsByCreator = (int) $ticket->created_by_user_id === (int) $user->id;
            $ownsByMember = $member && (int) $ticket->member_id === (int) $member->id;

            if (!$ownsByCreator && !$ownsByMember) {
                abort(404);
            }
        }
    }

    private function forbidden(string $message)
    {
        return response()->json([
            'code' => 'forbidden',
            'message' => $message,
        ], 403);
    }
}
